import { Router } from 'express';
import twilio from 'twilio';
import { maskPhoneNumber, voiceSimulateTurnSchema } from '@civicpulse/shared';
import { env, isTwilioConfigured } from '../config/env.js';
import { getRepository } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/error.js';
import { verifyTwilioSignature } from '../middleware/twilio-sig.js';
import { VoiceConversationAgent } from '../services/voice/orchestrator.js';

export const voiceRouter = Router();

// In-memory cache of active REST simulation agents (for optional REST fallback alongside WS)
const restSimAgents = new Map<string, VoiceConversationAgent>();

/**
 * Genuine Twilio Voice Webhook -> returns TwiML <Connect><ConversationRelay url="..."/>
 * Protected by X-Twilio-Signature verification whenever Twilio credentials are configured.
 */
voiceRouter.post('/incoming', verifyTwilioSignature, async (req, res, next) => {
  try {
    const repo = await getRepository();
    const org = await repo.getDefaultOrganization();
    const callSid = typeof req.body?.CallSid === 'string' ? req.body.CallSid : null;
    const from = typeof req.body?.From === 'string' ? req.body.From : null;

    const wsUrl =
      env.TWILIO_CONVERSATION_RELAY_WS_URL ||
      `${env.PUBLIC_BASE_URL.replace(/^http/, 'ws').replace(/\/$/, '')}/ws/voice`;

    if (callSid) {
      const existing = await repo.getCallSessionByExternalSid(callSid);
      if (!existing) {
        await repo.createCallSession({
          organizationId: org.id,
          citizenId: null,
          externalCallSid: callSid,
          channel: 'twilio_voice',
          language: org.defaultLanguage,
          status: 'active',
          callerMasked: maskPhoneNumber(from),
          summary: null,
          linkedComplaintId: null,
          isDemo: false,
        });
      }
    }

    const VoiceResponse = twilio.twiml.VoiceResponse;
    const response = new VoiceResponse();

    if (!isTwilioConfigured) {
      response.say(
        { voice: 'Polly.Aditi' },
        'Welcome to CivicPulse. Live Twilio credentials are not configured on this server. Please use the CivicPulse web voice simulator for demonstration.'
      );
      response.hangup();
      res.type('text/xml').send(response.toString());
      return;
    }

    const connect = response.connect();
    const relay = connect.conversationRelay({
      url: wsUrl,
      voice: env.TWILIO_TTS_VOICE,
      language: env.TWILIO_STT_LANGUAGE,
      welcomeGreeting:
        'Hello, welcome to CivicPulse. You can report a civic issue or check the status of a complaint.',
    });
    relay.parameter({ name: 'organizationId', value: org.id });
    relay.parameter({ name: 'language', value: org.defaultLanguage });

    res.type('text/xml').send(response.toString());
  } catch (err) {
    next(err);
  }
});

/**
 * Twilio Call Status Callback
 */
voiceRouter.post('/status', verifyTwilioSignature, async (req, res, next) => {
  try {
    const repo = await getRepository();
    const callSid = typeof req.body?.CallSid === 'string' ? req.body.CallSid : null;
    const callStatus = typeof req.body?.CallStatus === 'string' ? req.body.CallStatus : '';
    const duration = Number(req.body?.CallDuration) || 0;

    if (callSid) {
      const session = await repo.getCallSessionByExternalSid(callSid);
      if (session) {
        const mappedStatus =
          callStatus === 'failed' || callStatus === 'busy' || callStatus === 'no-answer'
            ? 'failed'
            : callStatus === 'completed'
              ? 'completed'
              : session.status;
        await repo.updateCallSession(session.id, {
          status: session.status === 'escalated_emergency' ? 'escalated_emergency' : mappedStatus,
          durationSeconds: duration || session.durationSeconds,
          endedAt: callStatus === 'completed' || callStatus === 'failed' ? new Date().toISOString() : session.endedAt,
        });
      }
    }

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * List recent call sessions (admin view)
 */
voiceRouter.get('/sessions', requireAuth, async (req, res, next) => {
  try {
    const repo = await getRepository();
    const sessions = await repo.listCallSessions(req.user!.organizationId, 50);
    res.json({ data: sessions, twilioConfigured: isTwilioConfigured });
  } catch (err) {
    next(err);
  }
});

voiceRouter.get('/sessions/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const repo = await getRepository();
    const session = await repo.getCallSessionById(String(req.params.id));
    if (!session || session.organizationId !== req.user!.organizationId) {
      throw new AppError(404, 'Call session not found', 'NOT_FOUND');
    }
    const messages = await repo.listConversationMessages(session.id);
    res.json({ session, messages });
  } catch (err) {
    next(err);
  }
});

/**
 * REST fallback for local Voice Simulator (clearly labelled simulation mode).
 * Primary interactive path uses bidirectional WebSocket /ws/voice.
 */
voiceRouter.post('/simulate', async (req, res, next) => {
  try {
    if (!env.ENABLE_DEMO_MODE) {
      throw new AppError(403, 'Voice simulation mode is disabled', 'DEMO_DISABLED');
    }
    const input = voiceSimulateTurnSchema.parse(req.body);
    const repo = await getRepository();
    const org = await repo.getDefaultOrganization();

    let sessionId = input.sessionId;
    let agent = sessionId ? restSimAgents.get(sessionId) : undefined;

    if (!agent) {
      const session = await repo.createCallSession({
        organizationId: org.id,
        citizenId: null,
        externalCallSid: null,
        channel: 'web_simulator',
        language: input.language,
        status: 'active',
        callerMasked: 'Web Simulator Caller',
        summary: null,
        linkedComplaintId: null,
        isDemo: true,
      });
      sessionId = session.id;
      agent = new VoiceConversationAgent({
        repo,
        organizationId: org.id,
        sessionId: session.id,
        channel: 'web_simulator',
        language: input.language,
        callerMasked: 'Web Simulator Caller',
        isDemo: true,
      });
      restSimAgents.set(session.id, agent);
    }

    const turn = await agent.handleCallerUtterance(input.text);
    res.json({
      sessionId,
      mode: 'simulation',
      disclaimer: 'Simulated voice turn — not a live Twilio PSTN phone call.',
      ...turn,
    });
  } catch (err) {
    next(err);
  }
});
