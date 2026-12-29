import {
  CATEGORY_META,
  haversineDistanceMeters,
  jaccardSimilarity,
  tokenizeForSimilarity,
  type Complaint,
  type DuplicateSuggestion,
  type IncidentGroup,
} from '@civicpulse/shared';
import type { CivicPulseRepository } from '../../db/repository.js';

export interface DuplicatePairCandidate {
  primaryComplaintId: string;
  candidateComplaintId: string;
  similarityScore: number;
  distanceMeters: number | null;
  reason: string;
}

/**
 * Multi-factor deterministic similarity scan across org complaints.
 * Runs BEFORE any LLM calls so we avoid unnecessary Ollama inference costs/latency.
 * Never merges or deletes complaints — only suggests pairs for administrator approval.
 */
export function detectDuplicatePairs(complaints: Complaint[]): DuplicatePairCandidate[] {
  const active = complaints
    .filter((c) => c.status !== 'rejected')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const pairs: DuplicatePairCandidate[] = [];

  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    const tokensA = tokenizeForSimilarity(`${a.title} ${a.aiSummary} ${a.description} ${a.locationText} ${a.landmark ?? ''}`);
    const locTokensA = tokenizeForSimilarity(`${a.locationText} ${a.landmark ?? ''}`);
    const timeA = new Date(a.createdAt).getTime();

    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      if (a.incidentGroupId && a.incidentGroupId === b.incidentGroupId) continue;

      const tokensB = tokenizeForSimilarity(`${b.title} ${b.aiSummary} ${b.description} ${b.locationText} ${b.landmark ?? ''}`);
      const locTokensB = tokenizeForSimilarity(`${b.locationText} ${b.landmark ?? ''}`);
      const timeB = new Date(b.createdAt).getTime();

      const textSim = jaccardSimilarity(tokensA, tokensB);
      const locSim = locTokensA.size > 0 && locTokensB.size > 0 ? jaccardSimilarity(locTokensA, locTokensB) : 0;

      let distanceMeters: number | null = null;
      let geoBoost = 0;
      if (a.latitude != null && a.longitude != null && b.latitude != null && b.longitude != null) {
        distanceMeters = haversineDistanceMeters(a.latitude, a.longitude, b.latitude, b.longitude);
        if (distanceMeters <= 300) geoBoost = 0.4;
        else if (distanceMeters <= 1000) geoBoost = 0.2;
        else if (distanceMeters <= 2000) geoBoost = 0.08;
      }

      const catBoost = a.category === b.category ? 0.25 : 0;
      const hoursApart = Math.abs(timeB - timeA) / 3_600_000;
      const timeBoost = hoursApart <= 48 ? 0.1 : hoursApart <= 168 ? 0.05 : 0;

      const score = Math.min(0.99, Number((textSim * 0.4 + locSim * 0.3 + catBoost + geoBoost + timeBoost).toFixed(2)));
      const passesThreshold =
        score >= 0.38 &&
        (a.category === b.category || locSim >= 0.35 || (distanceMeters !== null && distanceMeters <= 500));

      if (passesThreshold) {
        const reasons: string[] = [];
        if (a.category === b.category) reasons.push(`same category (${CATEGORY_META[a.category].label})`);
        if (locSim >= 0.3) reasons.push('matching location terms');
        if (distanceMeters !== null && distanceMeters <= 1000) reasons.push(`${distanceMeters}m apart`);
        if (textSim >= 0.2) reasons.push('similar description/summary');
        if (hoursApart <= 48) reasons.push('reported within 48h');
        else if (hoursApart <= 168) reasons.push('reported within 7 days');

        pairs.push({
          primaryComplaintId: a.id,
          candidateComplaintId: b.id,
          similarityScore: score,
          distanceMeters,
          reason: reasons.join(', ') || 'overlapping civic issue report',
        });
      }
    }
  }

  return pairs.sort((x, y) => y.similarityScore - x.similarityScore);
}

export async function runDuplicateScan(
  repo: CivicPulseRepository,
  organizationId: string
): Promise<{ scannedCount: number; suggestionsFound: number; suggestions: DuplicateSuggestion[] }> {
  const complaints = await repo.listAllComplaints(organizationId);
  const pairs = detectDuplicatePairs(complaints);

  for (const pair of pairs) {
    await repo.upsertDuplicateSuggestion({
      organizationId,
      primaryComplaintId: pair.primaryComplaintId,
      candidateComplaintId: pair.candidateComplaintId,
      similarityScore: pair.similarityScore,
      distanceMeters: pair.distanceMeters,
      reason: pair.reason,
      decision: 'pending',
    });
  }

  const suggestions = await repo.listDuplicateSuggestions(organizationId);
  return {
    scannedCount: complaints.length,
    suggestionsFound: pairs.length,
    suggestions,
  };
}

function deriveGroupStatus(members: Complaint[]): IncidentGroup['status'] {
  if (members.length === 0) return 'closed';
  if (members.every((m) => m.status === 'closed' || m.status === 'rejected')) return 'closed';
  if (members.every((m) => m.status === 'resolved' || m.status === 'closed' || m.status === 'rejected')) return 'resolved';
  if (members.some((m) => m.status === 'in_progress' || m.status === 'assigned')) return 'in_progress';
  return 'open';
}

export async function approveDuplicateGrouping(
  repo: CivicPulseRepository,
  organizationId: string,
  actorUserId: string,
  actorLabel: string,
  input: {
    suggestionId?: string;
    primaryComplaintId: string;
    candidateComplaintId: string;
    title?: string;
  }
): Promise<IncidentGroup> {
  const [primary, candidate] = await Promise.all([
    repo.getComplaintById(organizationId, input.primaryComplaintId),
    repo.getComplaintById(organizationId, input.candidateComplaintId),
  ]);
  if (!primary || !candidate) {
    throw new Error('One or both complaints could not be found.');
  }
  if (primary.id === candidate.id) {
    throw new Error('Cannot group a complaint with itself.');
  }

  const existingGroupId = primary.incidentGroupId || candidate.incidentGroupId;
  let group: IncidentGroup | null = null;

  if (existingGroupId) {
    group = await repo.getIncidentGroupById(organizationId, existingGroupId);
  }

  if (!group) {
    const first = new Date(primary.createdAt) <= new Date(candidate.createdAt) ? primary : candidate;
    const last = first.id === primary.id ? candidate : primary;
    group = await repo.createIncidentGroup({
      organizationId,
      primaryComplaintId: first.id,
      title: input.title || `${CATEGORY_META[first.category].label} — ${first.locationText.split(',')[0].trim()}`,
      category: first.category,
      locationText: first.locationText,
      latitude: first.latitude ?? last.latitude ?? null,
      longitude: first.longitude ?? last.longitude ?? null,
      status: deriveGroupStatus([primary, candidate]),
      reportCount: 2,
      firstReportedAt: first.createdAt,
      lastReportedAt: last.createdAt,
      isDemo: primary.isDemo && candidate.isDemo,
    });
  }

  // Link both complaints to the group without deleting or overwriting either ticket ID
  await Promise.all([
    repo.updateComplaint(organizationId, primary.id, { incidentGroupId: group.id }),
    repo.updateComplaint(organizationId, candidate.id, { incidentGroupId: group.id }),
  ]);

  // Recalculate group stats from all members
  const allComplaints = await repo.listAllComplaints(organizationId);
  const members = allComplaints
    .filter((c) => c.incidentGroupId === group!.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const updatedGroup = await repo.updateIncidentGroup(organizationId, group.id, {
    reportCount: members.length,
    firstReportedAt: members[0]?.createdAt ?? group.firstReportedAt,
    lastReportedAt: members[members.length - 1]?.createdAt ?? group.lastReportedAt,
    status: deriveGroupStatus(members),
    primaryComplaintId: members[0]?.id ?? group.primaryComplaintId,
  });

  if (input.suggestionId) {
    await repo.updateDuplicateSuggestionDecision(organizationId, input.suggestionId, 'approved', actorUserId);
  }

  await repo.addAuditLog({
    organizationId,
    actorUserId,
    actorLabel,
    action: 'INCIDENT_GROUP_APPROVED',
    entityType: 'incident_group',
    entityId: group.id,
    details: {
      primaryTicketId: primary.ticketId,
      candidateTicketId: candidate.ticketId,
      reportCount: members.length,
    },
  });

  return (await repo.getIncidentGroupById(organizationId, group.id)) ?? updatedGroup ?? group;
}

export async function removeComplaintFromIncidentGroup(
  repo: CivicPulseRepository,
  organizationId: string,
  actorUserId: string,
  actorLabel: string,
  groupId: string,
  complaintId: string
): Promise<IncidentGroup | null> {
  const group = await repo.getIncidentGroupById(organizationId, groupId);
  if (!group) return null;

  await repo.updateComplaint(organizationId, complaintId, { incidentGroupId: null });

  const allComplaints = await repo.listAllComplaints(organizationId);
  const remaining = allComplaints
    .filter((c) => c.incidentGroupId === groupId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const updated = await repo.updateIncidentGroup(organizationId, groupId, {
    reportCount: remaining.length,
    primaryComplaintId: remaining[0]?.id ?? null,
    firstReportedAt: remaining[0]?.createdAt ?? group.firstReportedAt,
    lastReportedAt: remaining[remaining.length - 1]?.createdAt ?? group.lastReportedAt,
    status: deriveGroupStatus(remaining),
  });

  await repo.addAuditLog({
    organizationId,
    actorUserId,
    actorLabel,
    action: 'INCIDENT_GROUP_MEMBER_REMOVED',
    entityType: 'incident_group',
    entityId: groupId,
    details: { removedComplaintId: complaintId, remainingCount: remaining.length },
  });

  return updated;
}
