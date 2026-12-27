import { Router } from 'express';
import type { SystemStatus } from '@civicpulse/shared';
import { env, isSupabaseAuthConfigured, isTwilioConfigured } from '../config/env.js';
import { getRepository } from '../db/index.js';
import { getActiveAiProviderLabel } from '../services/ai/provider.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res, next) => {
  try {
    const repo = await getRepository();
    const org = await repo.getDefaultOrganization();
    const status: SystemStatus = {
      databaseMode: repo.mode,
      authMode: isSupabaseAuthConfigured ? 'supabase' : 'local_demo_jwt',
      twilioConfigured: isTwilioConfigured,
      twilioSignatureValidation: env.TWILIO_VALIDATE_SIGNATURE,
      aiProviderMode: env.AI_PROVIDER,
      activeAiProvider: getActiveAiProviderLabel(),
      demoModeEnabled: env.ENABLE_DEMO_MODE,
      supportedLanguages: org.supportedLanguages,
      version: '1.0.0',
    };
    res.json({ ok: true, timestamp: new Date().toISOString(), status });
  } catch (err) {
    next(err);
  }
});
