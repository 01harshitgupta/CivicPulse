import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintSource,
  ComplaintStatus,
  SupportedLanguage,
  UserRole,
} from './constants.js';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  countryCode: string;
  defaultLanguage: SupportedLanguage;
  supportedLanguages: SupportedLanguage[];
  emergencyNumber: string;
  timezone: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface City {
  id: string;
  organizationId: string;
  name: string;
  stateRegion: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  defaultZoom: number;
  isActive: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  organizationId: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  id: string;
  organizationId: string;
  cityId: string | null;
  code: string;
  name: string;
  description: string;
  categories: ComplaintCategory[];
  contactEmail: string | null;
  slaHours: number;
  isActive: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentWithStats extends Department {
  assignedCount: number;
  openCount: number;
  resolvedCount: number;
}

export interface Citizen {
  id: string;
  organizationId: string;
  displayName: string | null;
  phoneMasked: string;
  preferredLanguage: SupportedLanguage;
  totalComplaints: number;
  lastContactAt: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Complaint {
  id: string;
  ticketId: string;
  organizationId: string;
  cityId: string | null;
  citizenId: string | null;
  departmentId: string | null;
  assignedOfficerId: string | null;
  incidentGroupId: string | null;
  clusterId: string | null;
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  locationText: string;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  source: ComplaintSource;
  language: SupportedLanguage;
  citizenContactRef: string | null;
  aiSummary: string;
  aiConfidence: number;
  aiUrgencyReason: string;
  aiRecommendedDepartmentId: string | null;
  duplicateOfId: string | null;
  possibleDuplicateIds: string[];
  isEmergencyFlagged: boolean;
  resolutionNotes: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  reopenedAt: string | null;
  trackingToken: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintDetail extends Complaint {
  cityName: string | null;
  departmentName: string | null;
  departmentCode: string | null;
  assignedOfficerName: string | null;
  incidentGroup: IncidentGroup | null;
  citizen: Citizen | null;
  statusHistory: ComplaintStatusHistoryEntry[];
  assignments: Assignment[];
  relatedComplaints: Pick<Complaint, 'id' | 'ticketId' | 'title' | 'category' | 'status' | 'priority' | 'locationText' | 'createdAt'>[];
  auditLogs: AuditLogEntry[];
  callSession: CallSession | null;
}

export interface Assignment {
  id: string;
  organizationId: string;
  complaintId: string;
  departmentId: string;
  previousDepartmentId: string | null;
  assignedOfficerId: string | null;
  previousOfficerId: string | null;
  assignedByUserId: string | null;
  assignedBySource: 'admin' | 'ai_tool' | 'system';
  reason: string | null;
  notes: string | null;
  createdAt: string;
  departmentName?: string | null;
  previousDepartmentName?: string | null;
  assignedOfficerName?: string | null;
  previousOfficerName?: string | null;
}

export interface IncidentGroup {
  id: string;
  organizationId: string;
  primaryComplaintId: string | null;
  title: string;
  category: ComplaintCategory;
  locationText: string;
  latitude: number | null;
  longitude: number | null;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  reportCount: number;
  firstReportedAt: string;
  lastReportedAt: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  complaints?: Pick<Complaint, 'id' | 'ticketId' | 'title' | 'category' | 'status' | 'priority' | 'locationText' | 'createdAt'>[];
}

export interface DuplicateSuggestion {
  id: string;
  organizationId: string;
  primaryComplaintId: string;
  candidateComplaintId: string;
  similarityScore: number;
  distanceMeters: number | null;
  reason: string;
  decision: 'pending' | 'approved' | 'rejected';
  decidedByUserId: string | null;
  decidedAt: string | null;
  createdAt: string;
  primaryComplaint?: Pick<Complaint, 'id' | 'ticketId' | 'title' | 'category' | 'status' | 'priority' | 'locationText' | 'createdAt'>;
  candidateComplaint?: Pick<Complaint, 'id' | 'ticketId' | 'title' | 'category' | 'status' | 'priority' | 'locationText' | 'createdAt'>;
}

export interface PublicTrackingView {
  ticketId: string;
  title: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  locationArea: string;
  departmentName: string | null;
  submittedAt: string;
  lastUpdatedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
  resolutionNotes: string | null;
  timeline: Array<{
    status: ComplaintStatus;
    label: string;
    reason: string | null;
    timestamp: string;
  }>;
  isDemo: boolean;
}

export interface ComplaintStatusHistoryEntry {
  id: string;
  organizationId: string;
  complaintId: string;
  fromStatus: ComplaintStatus | null;
  toStatus: ComplaintStatus;
  changedByUserId: string | null;
  changedByLabel: string;
  note: string | null;
  createdAt: string;
}

export interface CallSession {
  id: string;
  organizationId: string;
  citizenId: string | null;
  externalCallSid: string | null;
  channel: 'twilio_voice' | 'web_simulator';
  language: SupportedLanguage;
  status: 'active' | 'completed' | 'escalated_emergency' | 'failed';
  callerMasked: string | null;
  summary: string | null;
  linkedComplaintId: string | null;
  toolCallsCount: number;
  durationSeconds: number;
  isDemo: boolean;
  startedAt: string;
  endedAt: string | null;
}

export interface ConversationMessage {
  id: string;
  sessionId: string;
  role: 'caller' | 'assistant' | 'tool';
  content: string;
  toolName: string | null;
  toolPayload: Record<string, unknown> | null;
  createdAt: string;
}

export interface IssueCluster {
  id: string;
  organizationId: string;
  cityId: string | null;
  label: string;
  category: ComplaintCategory;
  centerLatitude: number | null;
  centerLongitude: number | null;
  radiusMeters: number;
  complaintCount: number;
  severity: ComplaintPriority;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  organizationId: string;
  actorUserId: string | null;
  actorLabel: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface AiAnalysisResult {
  category: ComplaintCategory;
  categoryConfidence: number;
  priority: ComplaintPriority;
  urgencyReason: string;
  isEmergency: boolean;
  emergencyGuidance: string | null;
  extractedLocation: string | null;
  extractedLandmark: string | null;
  summary: string;
  title: string;
  recommendedDepartmentCode: string;
  recommendedDepartmentId: string | null;
  recommendedDepartmentName: string | null;
  possibleDuplicates: Array<{
    id: string;
    ticketId: string;
    title: string;
    locationText: string;
    category: ComplaintCategory;
    status: ComplaintStatus;
    similarityScore: number;
    distanceMeters: number | null;
    reason: string;
  }>;
  providerUsed: 'gemini' | 'ollama' | 'deterministic';
}

export interface VoiceToolTrace {
  id: string;
  toolName: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  durationMs: number;
  timestamp: string;
}

export interface VoiceStateSnapshot {
  intent: 'unknown' | 'report_issue' | 'check_status' | 'emergency' | 'greeting';
  category: ComplaintCategory | null;
  locationText: string | null;
  landmark: string | null;
  description: string | null;
  priority: ComplaintPriority | null;
  awaitingConfirmation: boolean;
  ticketId: string | null;
  language: SupportedLanguage;
  turnCount: number;
}

export interface AnalyticsOverview {
  totalComplaints: number;
  openComplaints: number;
  pendingComplaints: number;
  inProgressComplaints: number;
  resolvedComplaints: number;
  closedComplaints: number;
  reopenedComplaints: number;
  rejectedComplaints: number;
  urgentComplaints: number;
  emergencyFlagged: number;
  duplicateComplaintCount: number;
  avgResolutionHours: number | null;
  totalCalls: number;
  activeDepartments: number;
  resolutionRate: number;
  isDemoData: boolean;
  dataModeLabel: string;
  recentComplaints: Complaint[];
}

export interface DepartmentAnalyticsStat {
  departmentId: string;
  code: string;
  name: string;
  slaHours: number;
  totalAssigned: number;
  openCount: number;
  resolvedCount: number;
  overdueCount: number;
  avgResolutionHours: number | null;
  resolutionRate: number;
  sampleSizeWarning: boolean;
}

export interface CategoryStat {
  category: ComplaintCategory;
  label: string;
  color: string;
  count: number;
  openCount: number;
  resolvedCount: number;
  percentage: number;
}

export interface TrendPoint {
  date: string;
  reported: number;
  inProgress: number;
  resolved: number;
}

export interface HotspotPoint {
  cityId: string | null;
  cityName: string;
  areaLabel: string;
  category: ComplaintCategory;
  latitude: number | null;
  longitude: number | null;
  count: number;
  urgentCount: number;
  isDemo: boolean;
}

export interface SystemStatus {
  databaseMode: 'postgresql' | 'local_demo_json';
  authMode: 'supabase' | 'local_demo_jwt';
  twilioConfigured: boolean;
  twilioSignatureValidation: boolean;
  aiProviderMode: 'deterministic' | 'gemini' | 'ollama' | 'auto';
  activeAiProvider: 'deterministic' | 'gemini' | 'ollama';
  demoModeEnabled: boolean;
  supportedLanguages: SupportedLanguage[];
  version: string;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
