import {
  CATEGORY_META,
  canTransitionStatus,
  isAiAllowedStatus,
  maskPhoneNumber,
  sanitizeText,
  voiceToolAssignDepartmentSchema,
  voiceToolCreateComplaintSchema,
  voiceToolGetComplaintSchema,
  voiceToolGetDepartmentSchema,
  voiceToolSearchSimilarSchema,
  voiceToolUpdateStatusSchema,
  type VoiceToolTrace,
} from '@civicpulse/shared';
import type { CivicPulseRepository } from '../../db/repository.js';
import { hashPhone, newId } from '../../utils/crypto.js';
import {
  findPossibleDuplicates,
  matchDepartmentForCategory,
  runDeterministicAnalysis,
} from '../ai/deterministic.js';

export const APPROVED_AI_TOOL_NAMES = [
  'create_complaint',
  'get_complaint',
  'search_similar_complaints',
  'get_department',
  'assign_department',
  'update_complaint_status',
] as const;

export type ApprovedAiToolName = (typeof APPROVED_AI_TOOL_NAMES)[number];

const APPROVED_TOOL_SET = new Set<string>(APPROVED_AI_TOOL_NAMES);

export interface VoiceToolContext {
  repo: CivicPulseRepository;
  organizationId: string;
  sessionId?: string;
  source: 'voice_twilio' | 'voice_simulator';
  isDemo: boolean;
}

export interface VoiceToolExecutionResult {
  ok: boolean;
  data: Record<string, unknown>;
  trace: VoiceToolTrace;
}

export async function executeVoiceTool(
  ctx: VoiceToolContext,
  toolName: string,
  rawArgs: Record<string, unknown>
): Promise<VoiceToolExecutionResult> {
  const started = Date.now();

  let result: Record<string, unknown> = {};
  let ok = true;

  try {
    if (!APPROVED_TOOL_SET.has(toolName)) {
      ok = false;
      result = { error: `Unauthorized tool execution blocked: "${toolName}" is not in the approved AI tool allowlist.` };
    } else switch (toolName as ApprovedAiToolName) {
      case 'get_department': {
        const args = voiceToolGetDepartmentSchema.parse(rawArgs);
        const depts = await ctx.repo.listDepartments(ctx.organizationId);
        let found = null;
        if (args.code) {
          found = depts.find((d) => d.code.toUpperCase() === args.code!.toUpperCase()) ?? null;
        } else if (args.category) {
          found = matchDepartmentForCategory(depts, args.category);
        } else {
          result = {
            departments: depts
              .filter((d) => d.isActive)
              .map((d) => ({ id: d.id, code: d.code, name: d.name, slaHours: d.slaHours, categories: d.categories })),
          };
          break;
        }
        if (!found) {
          ok = false;
          result = { error: 'No matching active department found' };
        } else {
          result = {
            department: {
              id: found.id,
              code: found.code,
              name: found.name,
              slaHours: found.slaHours,
              categories: found.categories,
            },
          };
        }
        break;
      }

      case 'search_similar_complaints': {
        const args = voiceToolSearchSimilarSchema.parse(rawArgs);
        const existing = await ctx.repo.listAllComplaints(ctx.organizationId);
        const inferredCat = args.category ?? runDeterministicAnalysis(args.description).category;
        const matches = findPossibleDuplicates(
          {
            description: args.description,
            category: inferredCat,
            locationText: args.locationText,
          },
          existing,
          args.limit
        );
        result = {
          matches,
          count: matches.length,
        };
        break;
      }

      case 'create_complaint': {
        const args = voiceToolCreateComplaintSchema.parse(rawArgs);
        const org = await ctx.repo.getOrganizationById(ctx.organizationId);
        const [depts, existing] = await Promise.all([
          ctx.repo.listDepartments(ctx.organizationId),
          ctx.repo.listAllComplaints(ctx.organizationId),
        ]);

        const analysis = runDeterministicAnalysis(args.description, {
          locationText: args.locationText,
          language: args.language,
          countryCode: org?.countryCode ?? 'IN',
          emergencyNumber: org?.emergencyNumber,
        });

        const category = args.category;
        const priority = args.priority ?? analysis.priority;
        const dept = matchDepartmentForCategory(depts, category, CATEGORY_META[category].defaultDepartmentCode);
        const duplicates = findPossibleDuplicates(
          { description: args.description, category, locationText: args.locationText },
          existing,
          3
        );

        let citizenId: string | null = null;
        if (args.callerMasked) {
          const citizen = await ctx.repo.upsertCitizen({
            organizationId: ctx.organizationId,
            phoneHash: hashPhone(args.callerMasked),
            phoneMasked: args.callerMasked.includes('•') ? args.callerMasked : maskPhoneNumber(args.callerMasked),
            preferredLanguage: args.language,
            isDemo: ctx.isDemo,
          });
          citizenId = citizen.id;
        }

        const complaint = await ctx.repo.createComplaint({
          organizationId: ctx.organizationId,
          cityId: null,
          citizenId,
          departmentId: dept?.id ?? null,
          clusterId: null,
          title: sanitizeText(analysis.title),
          description: sanitizeText(args.description),
          category,
          priority,
          status: dept ? 'assigned' : 'reported',
          locationText: sanitizeText(args.locationText),
          landmark: args.landmark ? sanitizeText(args.landmark) : analysis.extractedLandmark,
          latitude: null, // Never invent coordinates for real complaints
          longitude: null,
          source: ctx.source,
          language: args.language,
          citizenContactRef: args.callerMasked ?? 'Voice Caller',
          aiSummary: analysis.summary,
          aiConfidence: analysis.confidence,
          aiUrgencyReason: analysis.urgencyReason,
          aiRecommendedDepartmentId: dept?.id ?? null,
          duplicateOfId: null,
          possibleDuplicateIds: duplicates.map((d) => d.id),
          isEmergencyFlagged: analysis.isEmergency,
          isDemo: ctx.isDemo,
          cityCodeForTicket: org?.countryCode ?? 'IN',
        });

        if (citizenId) {
          await ctx.repo.incrementCitizenComplaints(citizenId);
        }

        await ctx.repo.addStatusHistory({
          organizationId: ctx.organizationId,
          complaintId: complaint.id,
          fromStatus: null,
          toStatus: complaint.status,
          changedByUserId: null,
          changedByLabel: ctx.source === 'voice_twilio' ? 'CivicPulse Voice AI (Twilio)' : 'CivicPulse Voice AI (Simulator)',
          note: dept
            ? `Created from voice conversation and routed to ${dept.name}.`
            : 'Created from voice conversation.',
        });

        if (dept) {
          await ctx.repo.addAssignment({
            organizationId: ctx.organizationId,
            complaintId: complaint.id,
            departmentId: dept.id,
            previousDepartmentId: null,
            assignedOfficerId: null,
            previousOfficerId: null,
            assignedByUserId: null,
            assignedBySource: 'ai_tool',
            reason: 'Auto-assigned via Voice AI get_department/create_complaint workflow.',
            notes: 'Auto-assigned via Voice AI get_department/create_complaint workflow.',
          });
        }

        await ctx.repo.addAuditLog({
          organizationId: ctx.organizationId,
          actorUserId: null,
          actorLabel: ctx.source === 'voice_twilio' ? 'Voice AI (Twilio)' : 'Voice AI (Simulator)',
          action: 'COMPLAINT_CREATED_VIA_VOICE',
          entityType: 'complaint',
          entityId: complaint.id,
          details: {
            ticketId: complaint.ticketId,
            category: complaint.category,
            priority: complaint.priority,
            departmentCode: dept?.code ?? null,
            possibleDuplicates: duplicates.length,
          },
        });

        if (ctx.sessionId) {
          await ctx.repo.updateCallSession(ctx.sessionId, { linkedComplaintId: complaint.id });
        }

        result = {
          id: complaint.id,
          ticketId: complaint.ticketId,
          category: complaint.category,
          priority: complaint.priority,
          status: complaint.status,
          departmentName: dept?.name ?? null,
          possibleDuplicatesCount: duplicates.length,
          note: 'Coordinates left null intentionally (never fabricated from speech without geocoding).',
        };
        break;
      }

      case 'get_complaint': {
        const args = voiceToolGetComplaintSchema.parse(rawArgs);
        const complaint = await ctx.repo.getComplaintByTicketId(ctx.organizationId, args.ticketId);
        if (!complaint) {
          ok = false;
          result = { found: false, ticketId: args.ticketId.toUpperCase(), message: 'Ticket ID not found in records.' };
        } else {
          const dept = complaint.departmentId
            ? await ctx.repo.getDepartmentById(ctx.organizationId, complaint.departmentId)
            : null;
          result = {
            found: true,
            ticketId: complaint.ticketId,
            category: complaint.category,
            priority: complaint.priority,
            status: complaint.status,
            locationText: complaint.locationText,
            departmentName: dept?.name ?? 'Pending assignment',
            updatedAt: complaint.updatedAt,
            aiSummary: complaint.aiSummary,
          };
        }
        break;
      }

      case 'assign_department': {
        const args = voiceToolAssignDepartmentSchema.parse(rawArgs);
        const complaint = await ctx.repo.getComplaintByTicketId(ctx.organizationId, args.ticketId);
        if (!complaint) {
          ok = false;
          result = { error: `Complaint ${args.ticketId} not found` };
          break;
        }
        const dept = await ctx.repo.getDepartmentById(ctx.organizationId, args.departmentId);
        if (!dept) {
          ok = false;
          result = { error: `Department ${args.departmentId} not found` };
          break;
        }
        await ctx.repo.updateComplaint(ctx.organizationId, complaint.id, {
          departmentId: dept.id,
          status: complaint.status === 'reported' ? 'assigned' : complaint.status,
        });
        await ctx.repo.addAssignment({
          organizationId: ctx.organizationId,
          complaintId: complaint.id,
          departmentId: dept.id,
          previousDepartmentId: complaint.departmentId,
          previousOfficerId: complaint.assignedOfficerId,
          assignedOfficerId: complaint.assignedOfficerId,
          assignedByUserId: null,
          assignedBySource: 'ai_tool',
          reason: args.notes ?? 'Assigned by Voice AI tool.',
          notes: args.notes ?? 'Assigned by Voice AI tool.',
        });
        result = { assigned: true, ticketId: complaint.ticketId, departmentName: dept.name };
        break;
      }

      case 'update_complaint_status': {
        const args = voiceToolUpdateStatusSchema.parse(rawArgs);
        if (!isAiAllowedStatus(args.status)) {
          ok = false;
          result = { error: 'AI agents are forbidden from marking complaints resolved, closed, reopened, or rejected.' };
          break;
        }
        const complaint = await ctx.repo.getComplaintByTicketId(ctx.organizationId, args.ticketId);
        if (!complaint) {
          ok = false;
          result = { error: `Complaint ${args.ticketId} not found` };
          break;
        }
        if (!canTransitionStatus(complaint.status, args.status)) {
          ok = false;
          result = { error: `Cannot transition from ${complaint.status} to ${args.status}.` };
          break;
        }
        await ctx.repo.updateComplaint(ctx.organizationId, complaint.id, { status: args.status });
        await ctx.repo.addStatusHistory({
          organizationId: ctx.organizationId,
          complaintId: complaint.id,
          fromStatus: complaint.status,
          toStatus: args.status,
          changedByUserId: null,
          changedByLabel: 'CivicPulse Voice AI',
          note: args.note ?? 'Status updated via Voice AI tool.',
        });
        result = { updated: true, ticketId: complaint.ticketId, status: args.status };
        break;
      }
    }
  } catch (err) {
    ok = false;
    result = { error: err instanceof Error ? err.message : 'Tool execution error' };
  }

  const trace: VoiceToolTrace = {
    id: newId(),
    toolName,
    args: rawArgs,
    result,
    durationMs: Date.now() - started,
    timestamp: new Date().toISOString(),
  };

  if (ctx.sessionId) {
    await ctx.repo.addConversationMessage({
      sessionId: ctx.sessionId,
      role: 'tool',
      content: `${toolName}(${JSON.stringify(rawArgs).slice(0, 140)}) -> ${ok ? 'ok' : 'error'}`,
      toolName,
      toolPayload: result,
    });
  }

  return { ok, data: result, trace };
}
