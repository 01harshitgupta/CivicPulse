import type {
  Assignment,
  AuditLogEntry,
  CallSession,
  Citizen,
  City,
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintSource,
  ComplaintStatus,
  ComplaintStatusHistoryEntry,
  ConversationMessage,
  Department,
  DuplicateSuggestion,
  IncidentGroup,
  IssueCluster,
  Organization,
  SupportedLanguage,
  User,
  UserRole,
} from '@civicpulse/shared';

export interface StoredUser extends User {
  passwordHash: string | null;
  authUid?: string | null;
}

export interface StoredCitizen extends Citizen {
  phoneHash: string | null;
}

export interface LocalDatabaseSnapshot {
  version: number;
  ticketSequence: number;
  organizations: Organization[];
  cities: City[];
  users: StoredUser[];
  departments: Department[];
  citizens: StoredCitizen[];
  issueClusters: IssueCluster[];
  incidentGroups: IncidentGroup[];
  duplicateSuggestions: DuplicateSuggestion[];
  complaints: Complaint[];
  assignments: Assignment[];
  callSessions: CallSession[];
  conversationMessages: ConversationMessage[];
  statusHistory: ComplaintStatusHistoryEntry[];
  auditLogs: AuditLogEntry[];
}

export interface ComplaintFilterInput {
  organizationId: string;
  search?: string;
  category?: ComplaintCategory;
  status?: ComplaintStatus;
  priority?: ComplaintPriority;
  departmentId?: string;
  assignedOfficerId?: string;
  cityId?: string;
  source?: ComplaintSource;
  from?: string;
  to?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'priority' | 'status' | 'ticketId';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface CreateComplaintRecord {
  organizationId: string;
  cityId: string | null;
  citizenId: string | null;
  departmentId: string | null;
  assignedOfficerId?: string | null;
  incidentGroupId?: string | null;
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
  resolutionNotes?: string | null;
  resolvedAt?: string | null;
  closedAt?: string | null;
  reopenedAt?: string | null;
  trackingToken?: string | null;
  isDemo: boolean;
  cityCodeForTicket?: string;
}

export interface CreateUserRecord {
  organizationId: string;
  email: string;
  fullName: string;
  passwordHash: string | null;
  role: UserRole;
  authUid?: string | null;
}
