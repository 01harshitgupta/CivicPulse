import {
  CATEGORY_META,
  REGIONAL_EMERGENCY_NUMBERS,
  STATUS_META,
  detectScriptLanguage,
  extractTicketIdFromText,
  type SupportedLanguage,
  type VoiceStateSnapshot,
  type VoiceToolTrace,
} from '@civicpulse/shared';
import type { CivicPulseRepository } from '../../db/repository.js';
import {
  classifyCategory,
  detectEmergency,
  extractLocationAndLandmark,
  scoreUrgency,
} from '../ai/deterministic.js';
import { extractWithAiProviders, type ProviderCallOptions } from '../ai/provider.js';
import { executeVoiceTool } from './tools.js';

export interface VoiceTurnResult {
  replyText: string;
  language: SupportedLanguage;
  state: VoiceStateSnapshot;
  toolTraces: VoiceToolTrace[];
  shouldEndCall: boolean;
  isEmergency: boolean;
  createdTicketId: string | null;
}

export class VoiceConversationAgent {
  private state: VoiceStateSnapshot;
  private repo: CivicPulseRepository;
  private organizationId: string;
  private sessionId: string;
  private channel: 'twilio_voice' | 'web_simulator';
  private callerMasked: string | null;
  private isDemo: boolean;
  private aiProviderMode?: 'deterministic' | 'gemini' | 'ollama' | 'auto';
  private ollamaOptions?: ProviderCallOptions;
  private toolCallsCount = 0;

  constructor(params: {
    repo: CivicPulseRepository;
    organizationId: string;
    sessionId: string;
    channel: 'twilio_voice' | 'web_simulator';
    language?: SupportedLanguage;
    callerMasked?: string | null;
    isDemo?: boolean;
    aiProviderMode?: 'deterministic' | 'gemini' | 'ollama' | 'auto';
    ollamaOptions?: ProviderCallOptions;
  }) {
    this.repo = params.repo;
    this.organizationId = params.organizationId;
    this.sessionId = params.sessionId;
    this.channel = params.channel;
    this.callerMasked = params.callerMasked ?? null;
    this.isDemo = params.isDemo ?? params.channel === 'web_simulator';
    this.aiProviderMode = params.aiProviderMode;
    this.ollamaOptions = params.ollamaOptions;
    this.state = {
      intent: 'unknown',
      category: null,
      locationText: null,
      landmark: null,
      description: null,
      priority: null,
      awaitingConfirmation: false,
      ticketId: null,
      language: params.language ?? 'en',
      turnCount: 0,
    };
  }

  getState(): VoiceStateSnapshot {
    return { ...this.state };
  }

  getGreeting(): string {
    if (this.state.language === 'hi') {
      return 'नमस्ते, CivicPulse में आपका स्वागत है। आप किसी नागरिक समस्या की शिकायत दर्ज कर सकते हैं या अपनी पुरानी शिकायत का स्टेटस जान सकते हैं। आज मैं आपकी क्या मदद करूँ?';
    }
    return 'Hello, welcome to CivicPulse. You can report a civic issue or check the status of an existing complaint. How can I help you today?';
  }

  async handleCallerUtterance(rawText: string): Promise<VoiceTurnResult> {
    const text = rawText.trim();
    const toolTraces: VoiceToolTrace[] = [];
    const org = await this.repo.getOrganizationById(this.organizationId);
    const countryCode = org?.countryCode ?? 'IN';
    const emergencyNum =
      org?.emergencyNumber ??
      REGIONAL_EMERGENCY_NUMBERS[countryCode]?.general ??
      '112';

    // Auto-adapt language if Devanagari or strong Hinglish is spoken
    const detectedLang = detectScriptLanguage(text);
    if (detectedLang === 'hi' && this.state.turnCount <= 1) {
      this.state.language = 'hi';
    }
    const lang = this.state.language;
    this.state.turnCount += 1;

    await this.repo.addConversationMessage({
      sessionId: this.sessionId,
      role: 'caller',
      content: text,
      toolName: null,
      toolPayload: null,
    });

    const source = this.channel === 'twilio_voice' ? 'voice_twilio' : 'voice_simulator';
    const toolCtx = {
      repo: this.repo,
      organizationId: this.organizationId,
      sessionId: this.sessionId,
      source: source as 'voice_twilio' | 'voice_simulator',
      isDemo: this.isDemo,
    };

    const reply = async (
      replyText: string,
      opts?: { shouldEndCall?: boolean; isEmergency?: boolean; createdTicketId?: string | null }
    ): Promise<VoiceTurnResult> => {
      await this.repo.addConversationMessage({
        sessionId: this.sessionId,
        role: 'assistant',
        content: replyText,
        toolName: null,
        toolPayload: null,
      });
      await this.repo.updateCallSession(this.sessionId, {
        language: this.state.language,
        toolCallsCount: this.toolCallsCount,
        ...(opts?.isEmergency
          ? { status: 'escalated_emergency', summary: `Emergency escalated: instructed caller to dial ${emergencyNum}.` }
          : {}),
      });
      return {
        replyText,
        language: this.state.language,
        state: this.getState(),
        toolTraces,
        shouldEndCall: opts?.shouldEndCall ?? false,
        isEmergency: opts?.isEmergency ?? false,
        createdTicketId: opts?.createdTicketId ?? null,
      };
    };

    // 1. SAFETY FIRST: Check for life-safety emergency on EVERY turn
    const emergency = detectEmergency(text, lang, countryCode, emergencyNum);
    if (emergency.isEmergency) {
      this.state.intent = 'emergency';
      this.state.awaitingConfirmation = false;
      return reply(emergency.guidance!, { isEmergency: true });
    }

    // 2. Check if caller is asking about a ticket status or provides a ticket ID
    const extractedTicket = extractTicketIdFromText(text);
    const asksStatus = /\b(status|track|update|ticket|check)\b|स्टेटस|जांच|ट्रैक|नंबर/i.test(text);
    if (extractedTicket || (asksStatus && this.state.intent !== 'report_issue' && !this.state.awaitingConfirmation)) {
      this.state.intent = 'check_status';
      if (!extractedTicket) {
        return reply(
          lang === 'hi'
            ? 'ज़रा अपना टिकट नंबर बताइए, जैसे C P dash I N dash 2 0 2 6 dash 0 0 0 0 1।'
            : 'Sure, please share your ticket ID, for example CP-IN-2026-00001.'
        );
      }

      const lookup = await executeVoiceTool(toolCtx, 'get_complaint', { ticketId: extractedTicket });
      toolTraces.push(lookup.trace);
      this.toolCallsCount += 1;

      if (!lookup.ok || !lookup.data.found) {
        return reply(
          lang === 'hi'
            ? `मुझे टिकट नंबर ${extractedTicket} नहीं मिला। कृपया नंबर दोबारा जांच कर बताइए।`
            : `I could not find ticket ${extractedTicket} in our records. Could you please double-check the ticket number?`
        );
      }

      const statusKey = lookup.data.status as keyof typeof STATUS_META;
      const statusLabel = STATUS_META[statusKey]?.label ?? String(lookup.data.status);
      const deptName = String(lookup.data.departmentName ?? 'Pending assignment');
      const loc = String(lookup.data.locationText ?? '');
      return reply(
        lang === 'hi'
          ? `टिकट ${extractedTicket} अभी "${statusLabel}" स्थिति में है। यह ${deptName} को सौंपा गया है (${loc})। मैं कोई पक्का समय नहीं बता सकता, लेकिन अपडेट इसी टिकट नंबर से मिल जाएगा। क्या मैं और कोई मदद करूँ?`
          : `Ticket ${extractedTicket} is currently "${statusLabel}" and assigned to ${deptName} for ${loc}. I cannot guarantee a resolution timeline, but you can check back anytime using this ticket ID. Is there anything else I can help with?`
      );
    }

    // 3. Handle confirmation turn before creating the complaint
    if (this.state.awaitingConfirmation) {
      const confirms = /\b(yes|yeah|yep|correct|confirm|sure|ok|okay|please|go ahead|submit|register)\b|हाँ|हां|जी|सही|ठीक|दर्ज|कर दो/i.test(text);
      const denies = /\b(no|nope|cancel|wrong|change|stop)\b|नहीं|गलत|बदलो|रद्द/i.test(text);

      if (confirms && !denies && this.state.category && this.state.locationText && this.state.description) {
        const created = await executeVoiceTool(toolCtx, 'create_complaint', {
          description: this.state.description,
          category: this.state.category,
          locationText: this.state.locationText,
          landmark: this.state.landmark,
          priority: this.state.priority ?? undefined,
          language: lang,
          callerMasked: this.callerMasked,
          sessionId: this.sessionId,
        });
        toolTraces.push(created.trace);
        this.toolCallsCount += 1;

        if (!created.ok) {
          this.state.awaitingConfirmation = false;
          return reply(
            lang === 'hi'
              ? 'माफ़ कीजिए, शिकायत दर्ज करने में तकनीकी दिक्कत आई। कृपया दोबारा कोशिश करें।'
              : 'Sorry, there was a problem saving your complaint. Please try again.'
          );
        }

        const ticketId = String(created.data.ticketId);
        const deptName = created.data.departmentName ? String(created.data.departmentName) : 'the review team';
        this.state.ticketId = ticketId;
        this.state.awaitingConfirmation = false;

        await this.repo.updateCallSession(this.sessionId, {
          status: 'completed',
          summary: `Registered ${ticketId} (${CATEGORY_META[this.state.category].label}) at ${this.state.locationText}, routed to ${deptName}.`,
          linkedComplaintId: String(created.data.id),
        });

        const spacedTicket = ticketId.split('').join(' ');
        return reply(
          lang === 'hi'
            ? `आपकी शिकायत दर्ज हो गई है। आपका टिकट नंबर है ${ticketId}। इसे ${deptName} को भेजा गया है। कृपया यह नंबर नोट कर लें। मैं समाधान की गारंटी नहीं दे सकता, पर आप इससे स्टेटस जांच सकते हैं। क्या आप कुछ और बताना चाहते हैं?`
            : `Your complaint has been registered. Your ticket ID is ${ticketId} (that is ${spacedTicket}), and it has been routed to ${deptName}. I cannot guarantee a specific resolution time, but you can track it with this ticket ID. Would you like to report anything else?`,
          { createdTicketId: ticketId }
        );
      }

      if (denies) {
        this.state.awaitingConfirmation = false;
        this.state.locationText = null;
        return reply(
          lang === 'hi'
            ? 'कोई बात नहीं। कृपया समस्या और सही लोकेशन दोबारा बताइए।'
            : 'No problem. Let us update it — could you tell me the correct location?'
        );
      }

      // If caller gave an extra detail during confirmation, append & re-confirm
      this.state.description = `${this.state.description}. ${text}`;
    }

    // 4. Report-an-issue conversational slot filling (ONE question at a time)
    this.state.intent = 'report_issue';

    const greetingOnly = /^(hi|hello|hey|namaste|namaskar|good morning|good evening|haan|yes)\.?$/i.test(text);
    if (!this.state.description && greetingOnly) {
      return reply(
        lang === 'hi'
          ? 'नमस्ते! आप किस नागरिक समस्या की शिकायत करना चाहते हैं?'
          : 'Hello! What civic issue would you like to report today?'
      );
    }

    // Run deterministic extractors first, then enrich via configured AI provider (Ollama / Gemini -> deterministic fallback).
    // LLM never gets direct DB access and never sets complaint status directly.
    const catResult = classifyCategory(text);
    const extractedLoc = extractLocationAndLandmark(text);

    const needsAiExtraction =
      !this.state.category ||
      !this.state.locationText ||
      !this.state.priority;

    const aiExtraction = needsAiExtraction
      ? await extractWithAiProviders(text, lang, {
          providerMode: this.aiProviderMode,
          locationHint: this.state.locationText ?? undefined,
          ollamaOptions: this.ollamaOptions,
        })
      : null;

    if (!this.state.category) {
      if (aiExtraction && aiExtraction.category !== 'other') {
        this.state.category = aiExtraction.category;
      } else if (catResult.category !== 'other') {
        this.state.category = catResult.category;
      }
    }

    if (!this.state.locationText) {
      if (extractedLoc.location) {
        this.state.locationText = extractedLoc.location;
      } else if (aiExtraction?.extractedLocation) {
        this.state.locationText = aiExtraction.extractedLocation;
      } else if (this.state.description && text.length >= 3 && text.length <= 160 && !asksStatus) {
        // We specifically asked for location on the previous turn!
        this.state.locationText = text;
      }
    }
    if (!this.state.landmark) {
      this.state.landmark = extractedLoc.landmark ?? aiExtraction?.extractedLandmark ?? null;
    }

    // Build description incrementally
    if (!this.state.description) {
      this.state.description = aiExtraction?.description && aiExtraction.description.length >= 5
        ? `${text}`
        : text;
    } else if (text !== this.state.locationText && !this.state.description.includes(text)) {
      this.state.description = `${this.state.description} ${text}`;
    }

    if (aiExtraction?.priority && !this.state.priority) {
      this.state.priority = aiExtraction.priority;
    }

    // Re-evaluate category if still missing
    if (!this.state.category) {
      const reclass = classifyCategory(this.state.description);
      if (reclass.category !== 'other') {
        this.state.category = reclass.category;
      }
    }

    // Ask ONE focused question if category is still unclear
    if (!this.state.category) {
      return reply(
        lang === 'hi'
          ? 'मैं समझना चाहता हूँ कि समस्या किस तरह की है — सड़क गड्ढा, कचरा, पानी, स्ट्रीट लाइट, नाली, या जलभराव?'
          : 'Could you clarify what type of issue this is, for example a pothole, garbage, water supply, streetlight, drainage, or flooding?'
      );
    }

    // Ask ONE focused question if location is missing
    if (!this.state.locationText) {
      const catLabel = lang === 'hi' ? CATEGORY_META[this.state.category].labelHi : CATEGORY_META[this.state.category].label;
      return reply(
        lang === 'hi'
          ? `समझ गया, यह ${catLabel} से जुड़ी समस्या है। यह किस सड़क, इलाके या नज़दीकी लैंडमार्क के पास है?`
          : `Got it, this is about ${catLabel.toLowerCase()}. Which street, area, or nearby landmark is this located at?`
      );
    }

    // Run real database tools before confirming: get_department + search_similar_complaints
    const urgency = scoreUrgency(this.state.description, this.state.category, false);
    const effectivePriority = this.state.priority ?? urgency.priority;
    this.state.priority = effectivePriority;

    const deptCode = aiExtraction?.departmentCode ?? undefined;
    const deptRes = await executeVoiceTool(
      toolCtx,
      'get_department',
      deptCode ? { code: deptCode } : { category: this.state.category }
    );
    toolTraces.push(deptRes.trace);
    this.toolCallsCount += 1;

    // Fallback to category lookup if LLM suggested an unknown/inactive department code
    let resolvedDeptRes = deptRes;
    if (!deptRes.ok && deptCode) {
      resolvedDeptRes = await executeVoiceTool(toolCtx, 'get_department', { category: this.state.category });
      toolTraces.push(resolvedDeptRes.trace);
      this.toolCallsCount += 1;
    }

    const simRes = await executeVoiceTool(toolCtx, 'search_similar_complaints', {
      description: this.state.description,
      category: this.state.category,
      locationText: this.state.locationText,
      limit: 3,
    });
    toolTraces.push(simRes.trace);
    this.toolCallsCount += 1;

    const matches = (simRes.data.matches as Array<{ ticketId: string; title: string }>) ?? [];
    const deptName = (resolvedDeptRes.data.department as { name?: string } | undefined)?.name ?? 'the configured department';
    const catLabel = lang === 'hi' ? CATEGORY_META[this.state.category].labelHi : CATEGORY_META[this.state.category].label;

    this.state.awaitingConfirmation = true;

    const dupNoteEn = matches.length > 0
      ? ` I also found a similar report (${matches[0].ticketId}).`
      : '';
    const dupNoteHi = matches.length > 0
      ? ` पास में एक मिलती-जुलती शिकायत (${matches[0].ticketId}) पहले से है।`
      : '';

    return reply(
      lang === 'hi'
        ? `मैं यह शिकायत दर्ज करने वाला हूँ: ${catLabel}, स्थान "${this.state.locationText}", प्राथमिकता ${effectivePriority}, विभाग ${deptName}।${dupNoteHi} क्या मैं इसे अभी दर्ज कर दूँ?`
        : `I am ready to log a ${effectivePriority}-priority ${catLabel.toLowerCase()} complaint at "${this.state.locationText}" for ${deptName}.${dupNoteEn} Should I submit this now?`
    );
  }
}
