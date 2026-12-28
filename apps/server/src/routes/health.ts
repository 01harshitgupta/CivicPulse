import { Router } from 'express';
import type { SystemStatus } from '@civicpulse/shared';
import { env, isSupabaseAuthConfigured, isTwilioConfigured } from '../config/env.js';
import { getRepository } from '../db/index.js';
import { checkOllamaAvailability, getActiveAiProviderLabel } from '../services/ai/provider.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res, next) => {
  try {
    const repo = await getRepository();
    const org = await repo.getDefaultOrganization();
    const shouldCheckOllama = env.AI_PROVIDER === 'ollama' || env.AI_PROVIDER === 'auto';
    const ollama = shouldCheckOllama ? await checkOllamaAvailability({ timeoutMs: 800 }) : null;
    const label = getActiveAiProviderLabel();
    const activeAiProvider =
      label === 'ollama' && ollama && !(ollama.reachable && ollama.modelAvailable)
        ? 'deterministic'
        : label;

    const status: SystemStatus = {
      databaseMode: repo.mode,
      authMode: isSupabaseAuthConfigured ? 'supabase' : 'local_demo_jwt',
      twilioConfigured: isTwilioConfigured,
      twilioSignatureValidation: env.TWILIO_VALIDATE_SIGNATURE,
      aiProviderMode: env.AI_PROVIDER,
      activeAiProvider,
      demoModeEnabled: env.ENABLE_DEMO_MODE,
      supportedLanguages: org.supportedLanguages,
      version: '1.0.0',
    };
    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      status,
      ...(ollama ? { ollama } : {}),
    });
  } catch (err) {
    next(err);
  }
});
