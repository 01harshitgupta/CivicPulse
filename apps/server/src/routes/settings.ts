import { Router } from 'express';
import { createCitySchema, updateOrganizationSettingsSchema } from '@civicpulse/shared';
import { env, isSupabaseAuthConfigured, isTwilioConfigured } from '../config/env.js';
import { getRepository } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { checkOllamaAvailability, getActiveAiProviderLabel } from '../services/ai/provider.js';

export const settingsRouter = Router();

settingsRouter.use(requireAuth);

settingsRouter.get('/', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const shouldCheckOllama = env.AI_PROVIDER === 'ollama' || env.AI_PROVIDER === 'auto';
    const [organization, cities, auditLogs, ollama] = await Promise.all([
      repo.getOrganizationById(orgId),
      repo.listCities(orgId),
      repo.listAuditLogs(orgId, undefined, undefined, 25),
      shouldCheckOllama ? checkOllamaAvailability({ timeoutMs: 800 }) : Promise.resolve(null),
    ]);

    const label = getActiveAiProviderLabel();
    const activeAiProvider =
      label === 'ollama' && ollama && !(ollama.reachable && ollama.modelAvailable)
        ? 'deterministic'
        : label;

    res.json({
      organization,
      cities,
      auditLogs,
      integrations: {
        databaseMode: repo.mode,
        authMode: isSupabaseAuthConfigured ? 'supabase' : 'local_demo_jwt',
        twilioConfigured: isTwilioConfigured,
        twilioSignatureValidation: env.TWILIO_VALIDATE_SIGNATURE,
        aiProviderMode: env.AI_PROVIDER,
        activeAiProvider,
        demoModeEnabled: env.ENABLE_DEMO_MODE,
        ...(ollama ? { ollama } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

settingsRouter.patch('/organization', requireRole('super_admin', 'org_admin'), async (req, res, next) => {
  try {
    const input = updateOrganizationSettingsSchema.parse(req.body);
    const repo = await getRepository();
    const updated = await repo.updateOrganization(req.user!.organizationId, input);

    await repo.addAuditLog({
      organizationId: req.user!.organizationId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'ORGANIZATION_SETTINGS_UPDATED',
      entityType: 'organization',
      entityId: updated.id,
      details: input as Record<string, unknown>,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

settingsRouter.post('/cities', requireRole('super_admin', 'org_admin'), async (req, res, next) => {
  try {
    const input = createCitySchema.parse(req.body);
    const repo = await getRepository();
    const city = await repo.createCity({
      organizationId: req.user!.organizationId,
      ...input,
      isActive: true,
      isDemo: false,
    });
    res.status(201).json(city);
  } catch (err) {
    next(err);
  }
});
