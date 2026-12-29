import { Router } from 'express';
import {
  approveDuplicateGroupSchema,
  rejectDuplicateSchema,
  removeFromGroupSchema,
} from '@civicpulse/shared';
import { getRepository } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/error.js';
import {
  approveDuplicateGrouping,
  removeComplaintFromIncidentGroup,
  runDuplicateScan,
} from '../services/incidents/service.js';

export const incidentsRouter = Router();

incidentsRouter.use(requireAuth);

incidentsRouter.get('/', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const decisionParam = typeof req.query.decision === 'string' ? req.query.decision : undefined;
    const decision =
      decisionParam === 'pending' || decisionParam === 'approved' || decisionParam === 'rejected'
        ? decisionParam
        : undefined;

    const [groups, suggestions] = await Promise.all([
      repo.listIncidentGroups(orgId),
      repo.listDuplicateSuggestions(orgId, decision),
    ]);

    res.json({ groups, suggestions });
  } catch (err) {
    next(err);
  }
});

incidentsRouter.post('/scan', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const repo = await getRepository();
    const result = await runDuplicateScan(repo, req.user!.organizationId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

incidentsRouter.post('/approve', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const input = approveDuplicateGroupSchema.parse(req.body);
    const repo = await getRepository();
    const group = await approveDuplicateGrouping(
      repo,
      req.user!.organizationId,
      req.user!.id,
      req.user!.fullName,
      input
    );
    res.status(201).json({ group });
  } catch (err) {
    if (err instanceof Error && (err.message.includes('not be found') || err.message.includes('itself'))) {
      next(new AppError(400, err.message, 'INVALID_GROUPING'));
      return;
    }
    next(err);
  }
});

incidentsRouter.post('/reject', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const input = rejectDuplicateSchema.parse(req.body);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const updated = await repo.updateDuplicateSuggestionDecision(orgId, input.suggestionId, 'rejected', req.user!.id);
    if (!updated) {
      throw new AppError(404, 'Duplicate suggestion not found', 'NOT_FOUND');
    }
    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'DUPLICATE_SUGGESTION_REJECTED',
      entityType: 'duplicate_suggestion',
      entityId: updated.id,
      details: {
        primaryComplaintId: updated.primaryComplaintId,
        candidateComplaintId: updated.candidateComplaintId,
      },
    });
    res.json({ suggestion: updated });
  } catch (err) {
    next(err);
  }
});

incidentsRouter.post('/:id/remove-complaint', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const input = removeFromGroupSchema.parse(req.body);
    const repo = await getRepository();
    const updated = await removeComplaintFromIncidentGroup(
      repo,
      req.user!.organizationId,
      req.user!.id,
      req.user!.fullName,
      String(req.params.id),
      input.complaintId
    );
    if (!updated) {
      throw new AppError(404, 'Incident group not found', 'NOT_FOUND');
    }
    res.json({ group: updated });
  } catch (err) {
    next(err);
  }
});
