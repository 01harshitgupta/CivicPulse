import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { STATUS_META, type PublicTrackingView } from '@civicpulse/shared';
import { env } from '../config/env.js';
import { getRepository } from '../db/index.js';
import { AppError } from '../middleware/error.js';

export const trackingRouter = Router();

// Strict rate limit for unauthenticated public ticket lookup to prevent enumeration
if (env.NODE_ENV !== 'test') {
  trackingRouter.use(
    rateLimit({
      windowMs: 60_000,
      max: 30,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many ticket lookups. Please wait a minute and try again.', code: 'RATE_LIMITED' },
    })
  );
}

/**
 * Strips any overly-specific leading house/flat identifiers from locationText while keeping
 * street/neighborhood context so citizens recognize their ticket without exposing PII.
 */
function sanitizePublicLocationArea(locationText: string): string {
  const cleaned = locationText
    .replace(/\b(?:flat|apt|apartment|house|door|plot|room)\s*(?:no\.?|#)?\s*[a-z0-9/-]+,?\s*/gi, '')
    .trim();
  return cleaned || locationText.split(',').slice(-2).join(',').trim() || 'Recorded city area';
}

/**
 * Public-safe citizen ticket lookup.
 * NEVER exposes phone numbers, citizen names, emails, user IDs, assigned officer IDs,
 * internal audit logs, or unrelated complaints.
 */
trackingRouter.get('/:ticketId', async (req, res, next) => {
  try {
    const rawTicket = String(req.params.ticketId || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,40}$/.test(rawTicket)) {
      throw new AppError(400, 'Please enter a valid ticket ID (for example: CP-IN-2026-00001).', 'INVALID_TICKET_ID');
    }

    const repo = await getRepository();
    const complaint = await repo.findComplaintByTicketIdGlobal(rawTicket);
    if (!complaint) {
      throw new AppError(404, 'No complaint found with that ticket ID.', 'TICKET_NOT_FOUND');
    }

    // Optional tracking token verification when supplied via direct link
    const tokenParam = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    if (tokenParam && complaint.trackingToken && tokenParam !== complaint.trackingToken) {
      throw new AppError(404, 'No complaint found with that ticket ID.', 'TICKET_NOT_FOUND');
    }

    const [dept, history] = await Promise.all([
      complaint.departmentId ? repo.getDepartmentById(complaint.organizationId, complaint.departmentId) : Promise.resolve(null),
      repo.listStatusHistory(complaint.id),
    ]);

    const view: PublicTrackingView = {
      ticketId: complaint.ticketId,
      title: complaint.title,
      category: complaint.category,
      priority: complaint.priority,
      status: complaint.status,
      locationArea: sanitizePublicLocationArea(complaint.locationText),
      departmentName: dept?.name ?? null,
      submittedAt: complaint.createdAt,
      lastUpdatedAt: complaint.updatedAt,
      resolvedAt: complaint.resolvedAt,
      closedAt: complaint.closedAt,
      resolutionNotes:
        complaint.status === 'resolved' || complaint.status === 'closed' || complaint.status === 'rejected'
          ? complaint.resolutionNotes
          : null,
      timeline: history.map((entry) => ({
        status: entry.toStatus,
        label: STATUS_META[entry.toStatus].label,
        reason: entry.note
          ? entry.note
              .replace(/\b\d{10,}\b/g, '[redacted]')
              .replace(/[\w.-]+@[\w.-]+\.\w+/g, '[redacted]')
          : null,
        timestamp: entry.createdAt,
      })),
      isDemo: complaint.isDemo,
    };

    res.json(view);
  } catch (err) {
    next(err);
  }
});
