import type http from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { maskPhoneNumber, type SupportedLanguage } from '@civicpulse/shared';
import { getRepository } from '../../db/index.js';
import { VoiceConversationAgent } from './orchestrator.js';

interface TwilioConversationRelayMessage {
  type: 'setup' | 'prompt' | 'dtmf' | 'interrupt' | 'error';
  callSid?: string;
  from?: string;
  voicePrompt?: string;
  digit?: string;
  customParameters?: Record<string, string>;
}

interface SimulatorClientMessage {
  type: 'sim_init' | 'sim_message' | 'sim_end';
  language?: SupportedLanguage;
  text?: string;
  callerLabel?: string;
}

/**
 * Dual-protocol WebSocket server mounted at /ws/voice:
 * 1. Genuine Twilio ConversationRelay messages (setup / prompt / dtmf / interrupt)
 * 2. CivicPulse Browser Voice Simulator messages (sim_init / sim_message / sim_end)
 */
export function attachVoiceWebSocketServer(server: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws/voice' });

  wss.on('connection', (ws: WebSocket) => {
    let agent: VoiceConversationAgent | null = null;
    let sessionId: string | null = null;
    let startedAtMs = Date.now();
    let mode: 'unknown' | 'twilio' | 'simulator' = 'unknown';

    const ensureSession = async (opts: {
      channel: 'twilio_voice' | 'web_simulator';
      language: SupportedLanguage;
      externalCallSid?: string | null;
      callerRaw?: string | null;
    }) => {
      const repo = await getRepository();
      const org = await repo.getDefaultOrganization();
      const callerMasked = opts.callerRaw ? maskPhoneNumber(opts.callerRaw) : 'Web Simulator Caller';
      const session = await repo.createCallSession({
        organizationId: org.id,
        citizenId: null,
        externalCallSid: opts.externalCallSid ?? null,
        channel: opts.channel,
        language: opts.language,
        status: 'active',
        callerMasked,
        summary: null,
        linkedComplaintId: null,
        isDemo: opts.channel === 'web_simulator' || org.isDemo,
      });
      sessionId = session.id;
      startedAtMs = Date.now();
      agent = new VoiceConversationAgent({
        repo,
        organizationId: org.id,
        sessionId: session.id,
        channel: opts.channel,
        language: opts.language,
        callerMasked,
        isDemo: opts.channel === 'web_simulator',
      });
      await repo.addConversationMessage({
        sessionId: session.id,
        role: 'assistant',
        content: agent.getGreeting(),
        toolName: null,
        toolPayload: null,
      });
      return { session, agent };
    };

    ws.on('message', async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as TwilioConversationRelayMessage | SimulatorClientMessage;

        // ----- PROTOCOL A: Twilio ConversationRelay -----
        if (msg.type === 'setup') {
          mode = 'twilio';
          const lang: SupportedLanguage =
            msg.customParameters?.language === 'hi' ? 'hi' : 'en';
          const { agent: activeAgent } = await ensureSession({
            channel: 'twilio_voice',
            language: lang,
            externalCallSid: msg.callSid ?? null,
            callerRaw: msg.from ?? null,
          });
          ws.send(JSON.stringify({ type: 'text', token: activeAgent.getGreeting(), last: true }));
          return;
        }

        if (msg.type === 'prompt' && mode === 'twilio') {
          if (!agent || !msg.voicePrompt) return;
          const result = await agent.handleCallerUtterance(msg.voicePrompt);
          ws.send(JSON.stringify({ type: 'text', token: result.replyText, last: true }));
          if (result.shouldEndCall) {
            ws.send(JSON.stringify({ type: 'end' }));
          }
          return;
        }

        if (msg.type === 'dtmf' && mode === 'twilio') {
          if (!agent) return;
          const dtmfText = msg.digit === '2' ? 'नमस्ते' : msg.digit === '1' ? 'Hello' : `Pressed ${msg.digit}`;
          const result = await agent.handleCallerUtterance(dtmfText);
          ws.send(JSON.stringify({ type: 'text', token: result.replyText, last: true }));
          return;
        }

        if (msg.type === 'interrupt') {
          // Acknowledge barge-in cleanly
          return;
        }

        // ----- PROTOCOL B: CivicPulse Browser Voice Simulator -----
        if (msg.type === 'sim_init') {
          mode = 'simulator';
          const lang: SupportedLanguage = msg.language === 'hi' ? 'hi' : 'en';
          const { session, agent: activeAgent } = await ensureSession({
            channel: 'web_simulator',
            language: lang,
            callerRaw: msg.callerLabel ?? 'SIM-WEB',
          });
          ws.send(
            JSON.stringify({
              type: 'sim_ready',
              sessionId: session.id,
              mode: 'simulation',
              disclaimer: 'Local Voice Simulation Mode (not a live PSTN phone call).',
              greeting: activeAgent.getGreeting(),
              state: activeAgent.getState(),
            })
          );
          return;
        }

        if (msg.type === 'sim_message') {
          if (!agent) {
            const lang: SupportedLanguage = msg.language === 'hi' ? 'hi' : 'en';
            await ensureSession({ channel: 'web_simulator', language: lang });
          }
          if (!msg.text?.trim()) return;
          const result = await agent!.handleCallerUtterance(msg.text);
          for (const trace of result.toolTraces) {
            ws.send(JSON.stringify({ type: 'sim_tool_trace', trace }));
          }
          ws.send(
            JSON.stringify({
              type: 'sim_reply',
              replyText: result.replyText,
              language: result.language,
              state: result.state,
              isEmergency: result.isEmergency,
              createdTicketId: result.createdTicketId,
              toolTraces: result.toolTraces,
            })
          );
          return;
        }

        if (msg.type === 'sim_end') {
          if (sessionId) {
            const repo = await getRepository();
            const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
            const existing = await repo.getCallSessionById(sessionId);
            await repo.updateCallSession(sessionId, {
              status: existing?.status === 'escalated_emergency' ? 'escalated_emergency' : 'completed',
              durationSeconds,
              endedAt: new Date().toISOString(),
            });
          }
          ws.send(JSON.stringify({ type: 'sim_ended', sessionId }));
          return;
        }
      } catch (err) {
        ws.send(
          JSON.stringify({
            type: 'error',
            message: err instanceof Error ? err.message : 'Invalid voice message payload',
          })
        );
      }
    });

    ws.on('close', async () => {
      if (!sessionId) return;
      try {
        const repo = await getRepository();
        const existing = await repo.getCallSessionById(sessionId);
        if (existing && existing.status === 'active') {
          await repo.updateCallSession(sessionId, {
            status: 'completed',
            durationSeconds: Math.max(1, Math.round((Date.now() - startedAtMs) / 1000)),
            endedAt: new Date().toISOString(),
          });
        }
      } catch {
        // Ignore teardown errors
      }
    });
  });

  return wss;
}
