import { Router } from 'express';
import {
  canTransitionStatus,
  complaintAssignSchema,
  complaintQuerySchema,
  complaintReasonActionSchema,
  complaintResolveSchema,
  complaintStatusActionSchema,
  createComplaintSchema,
  maskPhoneNumber,
  sanitizeText,
  updateComplaintSchema,
  type ComplaintStatus,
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
        previousDepartmentId: null,
        assignedOfficerId: null,
        previousOfficerId: null,
        assignedByUserId: req.user!.id,
        assignedBySource: input.departmentId ? 'admin' : 'ai_tool',
        reason: input.departmentId
          ? 'Assigned manually during intake.'
          : 'Recommended and assigned by CivicPulse AI classification.',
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

function lifecycleTimestampPatch(toStatus: ComplaintStatus): {
  resolvedAt?: string | null;
  closedAt?: string | null;
  reopenedAt?: string | null;
} {
  const now = new Date().toISOString();
  if (toStatus === 'resolved') return { resolvedAt: now };
  if (toStatus === 'closed') return { closedAt: now };
  if (toStatus === 'reopened') return { reopenedAt: now };
  return {};
}

complaintsRouter.get('/meta/officers', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const users = await repo.listUsers(req.user!.organizationId);
    const hideEmail = req.user!.role === 'viewer';
    const officers = users
      .filter((u) => u.isActive && (u.role === 'super_admin' || u.role === 'org_admin' || u.role === 'operator'))
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        role: u.role,
        email: hideEmail ? undefined : u.email,
      }));
    res.json({ data: officers });
  } catch (err) {
    next(err);
  }
});

complaintsRouter.get('/:id/history', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const complaint = await repo.getComplaintById(orgId, String(req.params.id));
    if (!complaint) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }
    const [statusHistory, assignments, auditLogs] = await Promise.all([
      repo.listStatusHistory(complaint.id),
      repo.listAssignments(complaint.id),
      repo.listAuditLogs(orgId, 'complaint', complaint.id),
    ]);
    res.json({
      complaintId: complaint.id,
      ticketId: complaint.ticketId,
      statusHistory,
      assignments,
      auditLogs,
    });
  } catch (err) {
    next(err);
  }
});

complaintsRouter.patch('/:id/status', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const input = complaintStatusActionSchema.parse(req.body);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const existing = await repo.getComplaintById(orgId, String(req.params.id));
    if (!existing) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }
    if (input.status === existing.status) {
      res.json(existing);
      return;
    }
    if (!canTransitionStatus(existing.status, input.status)) {
      throw new AppError(
        409,
        `Invalid status transition from "${existing.status}" to "${input.status}"`,
        'INVALID_STATUS_TRANSITION'
      );
    }
    if ((input.status === 'rejected' || input.status === 'reopened') && !input.reason) {
      throw new AppError(400, `A reason is required to transition to "${input.status}".`, 'REASON_REQUIRED');
    }

    const updated = await repo.updateComplaint(orgId, existing.id, {
      status: input.status,
      ...lifecycleTimestampPatch(input.status),
    });
    if (!updated) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }

    await repo.addStatusHistory({
      organizationId: orgId,
      complaintId: existing.id,
      fromStatus: existing.status,
      toStatus: input.status,
      changedByUserId: req.user!.id,
      changedByLabel: req.user!.fullName,
      note: input.reason || `Status transitioned from ${existing.status.replace('_', ' ')} to ${input.status.replace('_', ' ')}.`,
    });

    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'COMPLAINT_STATUS_CHANGED',
      entityType: 'complaint',
      entityId: existing.id,
      details: {
        ticketId: existing.ticketId,
        fromStatus: existing.status,
        toStatus: input.status,
        reason: input.reason ?? null,
      },
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

complaintsRouter.post('/:id/assign', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const input = complaintAssignSchema.parse(req.body);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const existing = await repo.getComplaintById(orgId, String(req.params.id));
    if (!existing) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }

    const dept = await repo.getDepartmentById(orgId, input.departmentId);
    if (!dept) {
      throw new AppError(404, 'Department not found in your organization', 'DEPARTMENT_NOT_FOUND');
    }

    let officerName: string | null = null;
    if (input.assignedOfficerId) {
      const users = await repo.listUsers(orgId);
      const officer = users.find((u) => u.id === input.assignedOfficerId && u.isActive);
      if (!officer) {
        throw new AppError(404, 'Assigned officer not found in your organization', 'OFFICER_NOT_FOUND');
      }
      officerName = officer.fullName;
    }

    const shouldAdvanceToAssigned =
      existing.status === 'reported' || existing.status === 'under_review' || existing.status === 'reopened';
    const nextStatus: ComplaintStatus = shouldAdvanceToAssigned ? 'assigned' : existing.status;

    const updated = await repo.updateComplaint(orgId, existing.id, {
      departmentId: dept.id,
      assignedOfficerId: input.assignedOfficerId !== undefined ? input.assignedOfficerId : existing.assignedOfficerId,
      status: nextStatus,
    });
    if (!updated) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }

    const assignmentReason =
      input.reason ||
      (officerName ? `Assigned to ${dept.name} (officer: ${officerName}).` : `Assigned to ${dept.name}.`);

    await repo.addAssignment({
      organizationId: orgId,
      complaintId: existing.id,
      departmentId: dept.id,
      previousDepartmentId: existing.departmentId,
      assignedOfficerId: updated.assignedOfficerId,
      previousOfficerId: existing.assignedOfficerId,
      assignedByUserId: req.user!.id,
      assignedBySource: 'admin',
      reason: assignmentReason,
      notes: assignmentReason,
    });

    if (nextStatus !== existing.status) {
      await repo.addStatusHistory({
        organizationId: orgId,
        complaintId: existing.id,
        fromStatus: existing.status,
        toStatus: nextStatus,
        changedByUserId: req.user!.id,
        changedByLabel: req.user!.fullName,
        note: assignmentReason,
      });
    }

    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'COMPLAINT_ASSIGNED',
      entityType: 'complaint',
      entityId: existing.id,
      details: {
        ticketId: existing.ticketId,
        previousDepartmentId: existing.departmentId,
        departmentId: dept.id,
        previousOfficerId: existing.assignedOfficerId,
        assignedOfficerId: updated.assignedOfficerId,
        reason: assignmentReason,
      },
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

complaintsRouter.post('/:id/resolve', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const input = complaintResolveSchema.parse(req.body);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const existing = await repo.getComplaintById(orgId, String(req.params.id));
    if (!existing) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }
    if (!canTransitionStatus(existing.status, 'resolved')) {
      throw new AppError(
        409,
        `Cannot resolve complaint from status "${existing.status}". Move it to assigned or in progress first.`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const now = new Date().toISOString();
    const cleanNotes = sanitizeText(input.resolutionNotes);
    const updated = await repo.updateComplaint(orgId, existing.id, {
      status: 'resolved',
      resolutionNotes: cleanNotes,
      resolvedAt: now,
    });
    if (!updated) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }

    await repo.addStatusHistory({
      organizationId: orgId,
      complaintId: existing.id,
      fromStatus: existing.status,
      toStatus: 'resolved',
      changedByUserId: req.user!.id,
      changedByLabel: req.user!.fullName,
      note: input.reason || cleanNotes,
    });

    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'COMPLAINT_RESOLVED',
      entityType: 'complaint',
      entityId: existing.id,
      details: { ticketId: existing.ticketId, resolutionNotes: cleanNotes },
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

complaintsRouter.post('/:id/reopen', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const input = complaintReasonActionSchema.parse(req.body);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const existing = await repo.getComplaintById(orgId, String(req.params.id));
    if (!existing) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }
    if (!canTransitionStatus(existing.status, 'reopened')) {
      throw new AppError(
        409,
        `Cannot reopen complaint from status "${existing.status}". Only resolved, closed, or rejected complaints can be reopened.`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const now = new Date().toISOString();
    const cleanReason = sanitizeText(input.reason);
    const updated = await repo.updateComplaint(orgId, existing.id, {
      status: 'reopened',
      reopenedAt: now,
    });
    if (!updated) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }

    await repo.addStatusHistory({
      organizationId: orgId,
      complaintId: existing.id,
      fromStatus: existing.status,
      toStatus: 'reopened',
      changedByUserId: req.user!.id,
      changedByLabel: req.user!.fullName,
      note: cleanReason,
    });

    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'COMPLAINT_REOPENED',
      entityType: 'complaint',
      entityId: existing.id,
      details: { ticketId: existing.ticketId, reason: cleanReason },
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

complaintsRouter.post('/:id/reject', requireRole('super_admin', 'org_admin', 'operator'), async (req, res, next) => {
  try {
    const input = complaintReasonActionSchema.parse(req.body);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const existing = await repo.getComplaintById(orgId, String(req.params.id));
    if (!existing) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }
    if (!canTransitionStatus(existing.status, 'rejected')) {
      throw new AppError(
        409,
        `Cannot reject complaint from status "${existing.status}".`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const cleanReason = sanitizeText(input.reason);
    const updated = await repo.updateComplaint(orgId, existing.id, {
      status: 'rejected',
      resolutionNotes: cleanReason,
    });
    if (!updated) {
      throw new AppError(404, 'Complaint not found', 'NOT_FOUND');
    }

    await repo.addStatusHistory({
      organizationId: orgId,
      complaintId: existing.id,
      fromStatus: existing.status,
      toStatus: 'rejected',
      changedByUserId: req.user!.id,
      changedByLabel: req.user!.fullName,
      note: cleanReason,
    });

    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'COMPLAINT_REJECTED',
      entityType: 'complaint',
      entityId: existing.id,
      details: { ticketId: existing.ticketId, reason: cleanReason },
    });

    res.json(updated);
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

    const { note, ...rawPatch } = input;
    const patch = {
      ...rawPatch,
      ...(input.status && input.status !== existing.status ? lifecycleTimestampPatch(input.status) : {}),
    };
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

    const deptChanged = input.departmentId !== undefined && input.departmentId !== existing.departmentId && Boolean(input.departmentId);
    const officerChanged = input.assignedOfficerId !== undefined && input.assignedOfficerId !== existing.assignedOfficerId;
    if (deptChanged || (officerChanged && updated.departmentId)) {
      await repo.addAssignment({
        organizationId: orgId,
        complaintId: existing.id,
        departmentId: updated.departmentId!,
        previousDepartmentId: existing.departmentId,
        assignedOfficerId: updated.assignedOfficerId,
        previousOfficerId: existing.assignedOfficerId,
        assignedByUserId: req.user!.id,
        assignedBySource: 'admin',
        reason: note || (deptChanged ? 'Department updated by administrator.' : 'Assigned officer updated by administrator.'),
        notes: note || (deptChanged ? 'Department updated by administrator.' : 'Assigned officer updated by administrator.'),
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
