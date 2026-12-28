import {
  COMPLAINT_CATEGORIES,
  llmComplaintExtractionSchema,
  normalizeComplaintCategory,
  normalizeComplaintPriority,
  normalizeDepartmentCode,
  sanitizeText,
  type ComplaintCategory,
  type ComplaintPriority,
  type SupportedLanguage,
} from '@civicpulse/shared';
import { env, isGeminiConfigured } from '../../config/env.js';

export type AiProviderName = 'gemini' | 'ollama' | 'deterministic';

export interface LlmClassificationSuggestion {
  category: ComplaintCategory;
  description?: string;
  summary?: string;
  extractedLocation?: string | null;
  extractedLandmark?: string | null;
  priority?: ComplaintPriority;
  departmentCode?: string | null;
  intent?: 'report_issue' | 'check_status' | 'emergency' | 'greeting' | 'unknown';
  ticketId?: string | null;
  isEmergency?: boolean;
  provider: 'gemini' | 'ollama';
  model: string;
}

export interface ProviderCallOptions {
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface OllamaAvailabilityResult {
  reachable: boolean;
  modelAvailable: boolean;
  baseUrl: string;
  model: string;
  installedModels: string[];
  error?: string;
}

function logAiEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  details: Record<string, unknown>
): void {
  // Keep test output clean unless debugging; always emit structured logs in dev/prod
  if (env.NODE_ENV === 'test' && !process.env.DEBUG_AI_LOGS) return;
  const payload = JSON.stringify({
    level,
    module: 'ai-provider',
    event,
    ...details,
    timestamp: new Date().toISOString(),
  });
  if (level === 'error') console.error(payload);
  else if (level === 'warn') console.warn(payload);
  else console.log(payload);
}

const VALID_CATEGORY_LIST = COMPLAINT_CATEGORIES.join(' | ');

function buildSystemPrompt(): string {
  return [
    'Extract civic complaint JSON ONLY (no markdown, no status field, no GPS).',
    `category: ${VALID_CATEGORY_LIST}`,
    'urgency: low | medium | high | critical',
    'departmentCode: PUBLIC_WORKS | WASTE_MGMT | WATER_SUPPLY | ELECTRICITY | DRAINAGE | TRANSPORT | null',
    'intent: report_issue | check_status | emergency | greeting | unknown',
    'Rules:',
    '- road_damage -> PUBLIC_WORKS (pothole, broken road, गड्ढा, सड़क)',
    '- garbage -> WASTE_MGMT (trash, waste, smell, कचरा, कूड़ा)',
    '- water_supply -> WATER_SUPPLY (water leak, no water, dirty water, पानी, नल)',
    '- streetlight -> ELECTRICITY (broken streetlight, power outage, transformer, बिजली, लाइट)',
    '- drainage -> DRAINAGE (drain, sewer, open manhole, नाली, सीवर)',
    '- flooding -> DRAINAGE (waterlogging, flood, बाढ़, जलभराव)',
    '- infrastructure -> PUBLIC_WORKS or TRANSPORT (footpath, bus stop, traffic signal, फुटपाथ, बस स्टॉप)',
    '- isEmergency=true ONLY for fire, gas leak, live wire shock, collapse, drowning, assault, robbery, severe accident.',
    'Keys: category, description, summary, location, landmark, urgency, departmentCode, intent, ticketId, isEmergency',
  ].join('\n');
}

function buildUserPrompt(text: string, language: SupportedLanguage, locationHint?: string): string {
  const parts = [
    `Language hint: ${language} (supports English, Hindi Devanagari, and Hinglish).`,
    locationHint ? `Provided location context: "${locationHint.slice(0, 200)}"` : null,
    `Citizen message: """${text.slice(0, 1200)}"""`,
    'Return only the JSON object.',
  ].filter(Boolean);
  return parts.join('\n');
}

/**
 * Strips Markdown code fences and isolates the first balanced JSON object inside raw LLM output.
 */
export function extractJsonCandidate(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;

  // 1. Prefer content inside ```json ... ``` or ``` ... ``` fences if present
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const target = (fenced?.[1] ?? raw).trim();

  // 2. Find first balanced { ... } object respecting quoted strings and escapes
  const start = target.indexOf('{');
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < target.length; i++) {
    const ch = target[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          return target.slice(start, i + 1);
        }
      }
    }
  }

  return null;
}

/**
 * Safely parses raw LLM output (handling Markdown fences and malformed JSON),
 * normalizes category/urgency/department aliases to exact DB enums,
 * and strictly validates with @civicpulse/shared llmComplaintExtractionSchema.
 */
export function parseAndValidateLlmJson(
  raw: string,
  provider: 'gemini' | 'ollama',
  model: string
): LlmClassificationSuggestion | null {
  const candidate = extractJsonCandidate(raw);
  if (!candidate) {
    logAiEvent('warn', 'llm_json_missing', { provider, model, preview: raw.slice(0, 160) });
    return null;
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(candidate);
  } catch (err) {
    logAiEvent('warn', 'llm_json_malformed', {
      provider,
      model,
      error: err instanceof Error ? err.message : 'JSON.parse failed',
      preview: candidate.slice(0, 160),
    });
    return null;
  }

  if (!parsedRaw || typeof parsedRaw !== 'object' || Array.isArray(parsedRaw)) {
    logAiEvent('warn', 'llm_json_not_object', { provider, model });
    return null;
  }

  const obj = parsedRaw as Record<string, unknown>;

  // Normalize category strictly to exact PostgreSQL enum (reject unknown categories)
  const normalizedCategory = normalizeComplaintCategory(obj.category);
  if (!normalizedCategory) {
    logAiEvent('warn', 'llm_invalid_category', {
      provider,
      model,
      rawCategory: obj.category,
    });
    return null;
  }

  // Normalize optional urgency/priority & department fields
  const rawUrgency = obj.urgency ?? obj.priority;
  const normalizedUrgency = normalizeComplaintPriority(rawUrgency) ?? undefined;
  const rawDept = obj.departmentCode ?? obj.department;
  const normalizedDept = normalizeDepartmentCode(rawDept);

  const rawLocation = obj.location ?? obj.extractedLocation ?? obj.locationText;
  const cleanLocation =
    typeof rawLocation === 'string' && sanitizeText(rawLocation).length >= 2 && !/^null$/i.test(rawLocation.trim())
      ? sanitizeText(rawLocation).slice(0, 300)
      : null;

  const rawLandmark = obj.landmark ?? obj.extractedLandmark;
  const cleanLandmark =
    typeof rawLandmark === 'string' && sanitizeText(rawLandmark).length >= 2 && !/^null$/i.test(rawLandmark.trim())
      ? sanitizeText(rawLandmark).slice(0, 200)
      : null;

  const cleanDescription =
    typeof obj.description === 'string' && sanitizeText(obj.description).length >= 3
      ? sanitizeText(obj.description).slice(0, 1500)
      : undefined;

  const cleanSummary =
    typeof obj.summary === 'string' && sanitizeText(obj.summary).length >= 5
      ? sanitizeText(obj.summary).slice(0, 400)
      : undefined;

  const cleanTicketId =
    typeof obj.ticketId === 'string' && sanitizeText(obj.ticketId).length >= 3 && !/^null$/i.test(obj.ticketId.trim())
      ? sanitizeText(obj.ticketId).slice(0, 40)
      : null;

  const rawIntent = typeof obj.intent === 'string' ? obj.intent.trim().toLowerCase() : undefined;
  const allowedIntents = ['report_issue', 'check_status', 'emergency', 'greeting', 'unknown'] as const;
  const cleanIntent = allowedIntents.find((i) => i === rawIntent);

  // Validate with shared Zod schema. Notice: 'status' is intentionally excluded & stripped.
  const validated = llmComplaintExtractionSchema.safeParse({
    category: normalizedCategory,
    description: cleanDescription,
    summary: cleanSummary,
    location: cleanLocation,
    landmark: cleanLandmark,
    urgency: normalizedUrgency,
    departmentCode: normalizedDept,
    intent: cleanIntent,
    ticketId: cleanTicketId,
    isEmergency: typeof obj.isEmergency === 'boolean' ? obj.isEmergency : undefined,
  });

  if (!validated.success) {
    logAiEvent('warn', 'llm_zod_validation_failed', {
      provider,
      model,
      issues: validated.error.flatten().fieldErrors,
    });
    return null;
  }

  return {
    category: validated.data.category,
    description: validated.data.description,
    summary: validated.data.summary,
    extractedLocation: validated.data.location ?? null,
    extractedLandmark: validated.data.landmark ?? null,
    priority: validated.data.urgency,
    departmentCode: validated.data.departmentCode ?? null,
    intent: validated.data.intent,
    ticketId: validated.data.ticketId ?? null,
    isEmergency: validated.data.isEmergency,
    provider,
    model,
  };
}

export async function callGeminiClassifier(
  text: string,
  language: SupportedLanguage,
  locationHint?: string,
  options?: ProviderCallOptions
): Promise<LlmClassificationSuggestion | null> {
  if (!isGeminiConfigured) return null;
  const fetchFn = options?.fetchImpl ?? fetch;
  const model = options?.model ?? env.GEMINI_MODEL;
  const timeoutMs = options?.timeoutMs ?? 6000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
        contents: [{ parts: [{ text: buildUserPrompt(text, language, locationHint) }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 320,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      logAiEvent('warn', 'gemini_http_error', { status: res.status, model });
      return null;
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawText !== 'string') {
      logAiEvent('warn', 'gemini_empty_response', { model });
      return null;
    }
    return parseAndValidateLlmJson(rawText, 'gemini', model);
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    logAiEvent('warn', isTimeout ? 'gemini_timeout' : 'gemini_request_failed', {
      model,
      timeoutMs,
      error: err instanceof Error ? err.message : 'Unknown error',
    });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function callOllamaClassifier(
  text: string,
  language: SupportedLanguage,
  locationHint?: string,
  options?: ProviderCallOptions
): Promise<LlmClassificationSuggestion | null> {
  const fetchFn = options?.fetchImpl ?? fetch;
  const baseUrl = (options?.baseUrl ?? env.OLLAMA_BASE_URL).replace(/\/$/, '');
  const model = options?.model ?? env.OLLAMA_MODEL;
  const timeoutMs = options?.timeoutMs ?? env.OLLAMA_TIMEOUT_MS;
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchFn(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        format: 'json',
        keep_alive: '10m',
        options: {
          temperature: 0.1,
          num_predict: 220,
        },
        messages: [
          { role: 'system', content: buildSystemPrompt() },
          { role: 'user', content: buildUserPrompt(text, language, locationHint) },
        ],
      }),
    });

    if (!res.ok) {
      logAiEvent('warn', 'ollama_http_error', {
        baseUrl,
        model,
        status: res.status,
        latencyMs: Date.now() - startedAt,
      });
      return null;
    }

    const data = (await res.json()) as {
      message?: { content?: string };
      response?: string;
    };
    const rawText = data?.message?.content ?? data?.response;
    if (typeof rawText !== 'string' || !rawText.trim()) {
      logAiEvent('warn', 'ollama_empty_response', {
        baseUrl,
        model,
        latencyMs: Date.now() - startedAt,
      });
      return null;
    }

    const result = parseAndValidateLlmJson(rawText, 'ollama', model);
    if (result) {
      logAiEvent('info', 'ollama_extraction_ok', {
        model,
        category: result.category,
        priority: result.priority ?? null,
        departmentCode: result.departmentCode ?? null,
        hasLocation: Boolean(result.extractedLocation),
        latencyMs: Date.now() - startedAt,
      });
    }
    return result;
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    logAiEvent('warn', isTimeout ? 'ollama_timeout' : 'ollama_unreachable', {
      baseUrl,
      model,
      timeoutMs,
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : 'Unknown error',
    });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkOllamaAvailability(
  options?: ProviderCallOptions
): Promise<OllamaAvailabilityResult> {
  const fetchFn = options?.fetchImpl ?? fetch;
  const baseUrl = (options?.baseUrl ?? env.OLLAMA_BASE_URL).replace(/\/$/, '');
  const model = options?.model ?? env.OLLAMA_MODEL;
  const timeoutMs = options?.timeoutMs ?? 2000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchFn(`${baseUrl}/api/tags`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        reachable: false,
        modelAvailable: false,
        baseUrl,
        model,
        installedModels: [],
        error: `HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as { models?: Array<{ name?: string; model?: string }> };
    const installedModels = (data.models ?? [])
      .map((m) => m.name || m.model || '')
      .filter(Boolean);
    const modelAvailable = installedModels.some(
      (name) => name === model || name.startsWith(`${model}:`)
    );
    return { reachable: true, modelAvailable, baseUrl, model, installedModels };
  } catch (err) {
    return {
      reachable: false,
      modelAvailable: false,
      baseUrl,
      model,
      installedModels: [],
      error: err instanceof Error ? err.message : 'Unreachable',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function extractWithAiProviders(
  text: string,
  language: SupportedLanguage,
  options?: {
    providerMode?: 'deterministic' | 'gemini' | 'ollama' | 'auto';
    locationHint?: string;
    ollamaOptions?: ProviderCallOptions;
    geminiOptions?: ProviderCallOptions;
  }
): Promise<LlmClassificationSuggestion | null> {
  const mode = options?.providerMode ?? env.AI_PROVIDER;

  if (mode === 'deterministic') {
    return null;
  }

  if (mode === 'gemini') {
    const gemini = await callGeminiClassifier(text, language, options?.locationHint, options?.geminiOptions);
    if (gemini) return gemini;
    logAiEvent('info', 'ai_fallback_deterministic', { requestedMode: mode, reason: 'gemini_unavailable' });
    return null;
  }

  if (mode === 'ollama') {
    const ollama = await callOllamaClassifier(text, language, options?.locationHint, options?.ollamaOptions);
    if (ollama) return ollama;
    logAiEvent('info', 'ai_fallback_deterministic', { requestedMode: mode, reason: 'ollama_unavailable' });
    return null;
  }

  // mode === 'auto': Gemini (if configured) -> Ollama (if reachable) -> deterministic
  if (isGeminiConfigured) {
    const gemini = await callGeminiClassifier(text, language, options?.locationHint, options?.geminiOptions);
    if (gemini) return gemini;
    logAiEvent('info', 'ai_fallback_next', { from: 'gemini', to: 'ollama' });
  }

  const ollama = await callOllamaClassifier(text, language, options?.locationHint, options?.ollamaOptions);
  if (ollama) return ollama;

  logAiEvent('info', 'ai_fallback_deterministic', { requestedMode: 'auto', reason: 'no_llm_available' });
  return null;
}

export function getActiveAiProviderLabel(): AiProviderName {
  if (env.AI_PROVIDER === 'deterministic') return 'deterministic';
  if (env.AI_PROVIDER === 'gemini') return isGeminiConfigured ? 'gemini' : 'deterministic';
  if (env.AI_PROVIDER === 'ollama') return 'ollama';
  return isGeminiConfigured ? 'gemini' : 'ollama';
}

export interface OllamaToolCallDecision {
  toolName: string;
  arguments: Record<string, unknown>;
  provider: 'ollama';
  model: string;
  latencyMs: number;
}

const OLLAMA_APPROVED_TOOL_DEFS = [
  {
    type: 'function',
    function: {
      name: 'create_complaint',
      description: 'Register a confirmed citizen civic infrastructure complaint in the CivicPulse backend. Never sets complaint status to resolved or rejected.',
      parameters: {
        type: 'object',
        properties: {
          description: { type: 'string', description: 'Factual complaint description.' },
          category: { type: 'string', enum: [...COMPLAINT_CATEGORIES] },
          locationText: { type: 'string', description: 'Street, area, or landmark reported by citizen.' },
          landmark: { type: 'string', description: 'Optional nearby landmark.' },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          language: { type: 'string', enum: ['en', 'hi'] },
        },
        required: ['description', 'category', 'locationText'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_complaint',
      description: 'Look up an existing complaint status by its CivicPulse ticket ID.',
      parameters: {
        type: 'object',
        properties: { ticketId: { type: 'string' } },
        required: ['ticketId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_similar_complaints',
      description: 'Search existing complaints for possible duplicates near a location.',
      parameters: {
        type: 'object',
        properties: {
          description: { type: 'string' },
          category: { type: 'string', enum: [...COMPLAINT_CATEGORIES] },
          locationText: { type: 'string' },
        },
        required: ['description'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_department',
      description: 'Look up the active municipal department responsible for a complaint category.',
      parameters: {
        type: 'object',
        properties: {
          category: { type: 'string', enum: [...COMPLAINT_CATEGORIES] },
        },
      },
    },
  },
];

/**
 * Calls Ollama's native tool-calling API (/api/chat with `tools`) to verify whether the local LLM
 * requests an approved backend tool. Returns raw toolName + arguments so the caller MUST validate
 * authorization and Zod schemas through executeVoiceTool() before touching any data.
 */
export async function requestOllamaToolCall(
  text: string,
  language: SupportedLanguage,
  options?: ProviderCallOptions
): Promise<OllamaToolCallDecision | null> {
  const fetchFn = options?.fetchImpl ?? fetch;
  const baseUrl = (options?.baseUrl ?? env.OLLAMA_BASE_URL).replace(/\/$/, '');
  const model = options?.model ?? env.OLLAMA_MODEL;
  const timeoutMs = options?.timeoutMs ?? env.OLLAMA_TIMEOUT_MS;
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchFn(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        keep_alive: '10m',
        tools: OLLAMA_APPROVED_TOOL_DEFS,
        options: { temperature: 0.0 },
        messages: [
          {
            role: 'system',
            content:
              'You are CivicPulse backend tool router. Select exactly one approved tool for the user request. Never resolve complaints and never invent ticket IDs or GPS coordinates.',
          },
          {
            role: 'user',
            content: `Language: ${language}. Citizen message: "${text.slice(0, 1200)}"`,
          },
        ],
      }),
    });

    if (!res.ok) {
      logAiEvent('warn', 'ollama_tool_http_error', { model, status: res.status, latencyMs: Date.now() - startedAt });
      return null;
    }

    const data = (await res.json()) as {
      message?: {
        tool_calls?: Array<{
          function?: { name?: string; arguments?: Record<string, unknown> | string };
        }>;
      };
    };

    const call = data?.message?.tool_calls?.[0]?.function;
    if (!call?.name) return null;

    let args: Record<string, unknown> = {};
    if (typeof call.arguments === 'string') {
      try {
        args = JSON.parse(call.arguments) as Record<string, unknown>;
      } catch {
        return null;
      }
    } else if (call.arguments && typeof call.arguments === 'object') {
      args = call.arguments;
    }

    // Normalize category if provided, without weakening downstream Zod validation
    if (typeof args.category === 'string') {
      const normalized = normalizeComplaintCategory(args.category);
      if (normalized) args.category = normalized;
    }
    if (typeof args.priority === 'string') {
      const normalizedP = normalizeComplaintPriority(args.priority);
      if (normalizedP) args.priority = normalizedP;
    }

    const latencyMs = Date.now() - startedAt;
    logAiEvent('info', 'ollama_tool_call_requested', { model, toolName: call.name, latencyMs });
    return { toolName: call.name, arguments: args, provider: 'ollama', model, latencyMs };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    logAiEvent('warn', isTimeout ? 'ollama_tool_timeout' : 'ollama_tool_error', {
      model,
      timeoutMs,
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : 'Unknown error',
    });
    return null;
  } finally {
    clearTimeout(timer);
  }
}
