import { Router } from 'express';
import {
  canTransitionStatus,
  complaintQuerySchema,
  createComplaintSchema,
  maskPhoneNumber,
  sanitizeText,
  updateComplaintSchema,
} from '@civicpulse/shared';
import { getRepository } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/error.js';
import { analyzeComplaintIntelligence } from '../services/ai/service.js';
import { hashPhone } from '../utils/crypto.js';

export const complaintsRouter = Router();

complaintsRouter.use(requireAuth);

complaintsRouter.get('/', async (req, res, next) => {
  try {
    const query = complaintQuerySchema.parse(req.query);
    const repo = await getRepository();
    const result = await repo.listComplaints({
      ...query,
      organizationId: req.user!.organizationId,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

complaintsRouter.post('/', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const input = createComplaintSchema.parse(req.body);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const org = await repo.getOrganizationById(orgId);

    // Run AI intelligence analysis (uses LLM if configured, else deterministic rules)
    const analysis = await analyzeComplaintIntelligence(repo, orgId, {
      text: `${input.title ?? ''} ${input.description}`.trim(),
      locationText: input.locationText,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      language: input.language,
    });

    const category = input.category ?? analysis.category;
    const priority = input.priority ?? analysis.priority;
    const departmentId = input.departmentId ?? analysis.recommendedDepartmentId ?? null;

    let citizenId: string | null = null;
    let maskedContact: string | null = input.citizenContactRef ?? null;
    if (input.citizenPhone || input.citizenName) {
      const masked = input.citizenPhone ? maskPhoneNumber(input.citizenPhone) : 'Web Submitter';
      maskedContact = masked;
      const citizen = await repo.upsertCitizen({
        organizationId: orgId,
        phoneHash: input.citizenPhone ? hashPhone(input.citizenPhone) : null,
        phoneMasked: masked,
        displayName: input.citizenName ?? null,
        preferredLanguage: input.language,
        isDemo: input.isDemo ?? false,
      });
      citizenId = citizen.id;
      await repo.incrementCitizenComplaints(citizen.id);
    }

    const complaint = await repo.createComplaint({
      organizationId: orgId,
      cityId: input.cityId ?? null,
      citizenId,
      departmentId,
      clusterId: null,
      title: sanitizeText(input.title || analysis.title),
      description: sanitizeText(input.description),
      category,
      priority,
      status: departmentId ? 'assigned' : 'reported',
      locationText: sanitizeText(input.locationText),
      landmark: input.landmark ? sanitizeText(input.landmark) : analysis.extractedLandmark,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      source: input.source,
      language: input.language,
      citizenContactRef: maskedContact,
      aiSummary: analysis.summary,
      aiConfidence: analysis.categoryConfidence,
      aiUrgencyReason: analysis.urgencyReason,
      aiRecommendedDepartmentId: analysis.recommendedDepartmentId,
      duplicateOfId: null,
      possibleDuplicateIds: analysis.possibleDuplicates.map((d) => d.id),
      isEmergencyFlagged: analysis.isEmergency,
      isDemo: input.isDemo ?? false,
      cityCodeForTicket: org?.countryCode ?? 'IN',
    });

    await repo.addStatusHistory({
      organizationId: orgId,
      complaintId: complaint.id,
      fromStatus: null,
      toStatus: complaint.status,
      changedByUserId: req.user!.id,
      changedByLabel: req.user!.fullName,
      note: 'Complaint created via CivicPulse console.',
    });

    if (departmentId) {
      await repo.addAssignment({
        organizationId: orgId,
        complaintId: complaint.id,
        departmentId,
        assignedByUserId: req.user!.id,
        assignedBySource: input.departmentId ? 'admin' : 'ai_tool',
        notes: input.departmentId
          ? 'Assigned manually during intake.'
          : 'Recommended and assigned by CivicPulse AI classification.',
      });
    }

    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'COMPLAINT_CREATED',
      entityType: 'complaint',
      entityId: complaint.id,
      details: {
        ticketId: complaint.ticketId,
        category: complaint.category,
        priority: complaint.priority,
        aiProvider: analysis.providerUsed,
      },
    });

    res.status(201).json({ complaint, analysis });
  } catch (err) {
    next(err);
  }
});

complaintsRouter.get('/:id', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const detail = await repo.getComplaintDetail(req.user!.organizationId, String(req.params.id));
    if (!detail) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }
    res.json(detail);
  } catch (err) {
    next(err);
  }
});

complaintsRouter.patch('/:id', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const input = updateComplaintSchema.parse(req.body);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const existing = await repo.getComplaintById(orgId, String(req.params.id));
    if (!existing) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }

    if (input.status && !canTransitionStatus(existing.status, input.status)) {
      throw new AppError(
        409,
        `Invalid status transition from "${existing.status}" to "${input.status}"`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const { note, ...patch } = input;
    const updated = await repo.updateComplaint(orgId, existing.id, patch);
    if (!updated) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }

    if (input.status && input.status !== existing.status) {
      await repo.addStatusHistory({
        organizationId: orgId,
        complaintId: existing.id,
        fromStatus: existing.status,
        toStatus: input.status,
        changedByUserId: req.user!.id,
        changedByLabel: req.user!.fullName,
        note: note || `Status updated to ${input.status.replace('_', ' ')}.`,
      });
    }

    if (input.departmentId !== undefined && input.departmentId !== existing.departmentId && input.departmentId) {
      await repo.addAssignment({
        organizationId: orgId,
        complaintId: existing.id,
        departmentId: input.departmentId,
        assignedByUserId: req.user!.id,
        assignedBySource: 'admin',
        notes: note || 'Department updated by administrator.',
      });
    }

    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'COMPLAINT_UPDATED',
      entityType: 'complaint',
      entityId: existing.id,
      details: {
        ticketId: existing.ticketId,
        changes: patch,
        note: note ?? null,
      },
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

complaintsRouter.delete('/:id', requireRole('super_admin', 'org_admin'), async (req, res, next) => {
  try {
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const existing = await repo.getComplaintById(orgId, String(req.params.id));
    if (!existing) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }

    const deleted = await repo.deleteComplaint(orgId, existing.id);
    if (!deleted) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }

    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'COMPLAINT_DELETED',
      entityType: 'complaint',
      entityId: existing.id,
      details: { ticketId: existing.ticketId },
    });

    res.json({ ok: true, id: existing.id });
  } catch (err) {
    next(err);
  }
});
