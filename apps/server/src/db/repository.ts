import type {
  Assignment,
  AuditLogEntry,
  CallSession,
  Citizen,
  City,
  Complaint,
  ComplaintCategory,
  ComplaintDetail,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintStatusHistoryEntry,
  ConversationMessage,
  Department,
  DepartmentWithStats,
  IssueCluster,
  Organization,
  PaginatedResult,
  SupportedLanguage,
  User,
} from '@civicpulse/shared';
import type {
  ComplaintFilterInput,
  CreateComplaintRecord,
  CreateUserRecord,
  StoredUser,
} from './types.js';

export interface CivicPulseRepository {
  readonly mode: 'postgresql' | 'local_demo_json';

  init(): Promise<void>;
  close(): Promise<void>;

  // Organizations & Cities
  getDefaultOrganization(): Promise<Organization>;
  getOrganizationById(id: string): Promise<Organization | null>;
  updateOrganization(
    id: string,
    patch: Partial<Pick<Organization, 'name' | 'countryCode' | 'defaultLanguage' | 'supportedLanguages' | 'emergencyNumber' | 'timezone'>>
  ): Promise<Organization>;
  listCities(organizationId: string): Promise<City[]>;
  getCityById(organizationId: string, cityId: string): Promise<City | null>;
  createCity(input: Omit<City, 'id' | 'createdAt' | 'updatedAt'>): Promise<City>;

  // Users
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: string): Promise<User | null>;
  findUserByAuthUid(authUid: string): Promise<User | null>;
  createUser(input: CreateUserRecord): Promise<User>;

  // Departments
  listDepartments(organizationId: string): Promise<DepartmentWithStats[]>;
  getDepartmentById(organizationId: string, id: string): Promise<Department | null>;
  getDepartmentByCode(organizationId: string, code: string): Promise<Department | null>;
  findDepartmentByCategory(organizationId: string, category: ComplaintCategory): Promise<Department | null>;
  createDepartment(input: Omit<Department, 'id' | 'createdAt' | 'updatedAt'>): Promise<Department>;
  updateDepartment(
    organizationId: string,
    id: string,
    patch: Partial<Pick<Department, 'code' | 'name' | 'description' | 'categories' | 'cityId' | 'contactEmail' | 'slaHours' | 'isActive'>>
  ): Promise<Department | null>;

  // Citizens
  listCitizens(organizationId: string): Promise<Citizen[]>;
  upsertCitizen(input: {
    organizationId: string;
    phoneHash: string | null;
    phoneMasked: string;
    displayName?: string | null;
    preferredLanguage: SupportedLanguage;
    isDemo?: boolean;
  }): Promise<Citizen>;
  incrementCitizenComplaints(citizenId: string): Promise<void>;

  // Complaints
  listComplaints(filter: ComplaintFilterInput): Promise<PaginatedResult<Complaint>>;
  listAllComplaints(organizationId: string): Promise<Complaint[]>;
  getComplaintById(organizationId: string, id: string): Promise<Complaint | null>;
  getComplaintByTicketId(organizationId: string, ticketId: string): Promise<Complaint | null>;
  getComplaintDetail(organizationId: string, idOrTicket: string): Promise<ComplaintDetail | null>;
  createComplaint(input: CreateComplaintRecord): Promise<Complaint>;
  updateComplaint(
    organizationId: string,
    id: string,
    patch: Partial<
      Pick<
        Complaint,
        | 'title'
        | 'description'
        | 'category'
        | 'priority'
        | 'status'
        | 'departmentId'
        | 'clusterId'
        | 'locationText'
        | 'landmark'
        | 'latitude'
        | 'longitude'
        | 'aiSummary'
        | 'duplicateOfId'
        | 'possibleDuplicateIds'
      >
    >
  ): Promise<Complaint | null>;
  deleteComplaint(organizationId: string, id: string): Promise<boolean>;

  // History & Assignments
  addStatusHistory(input: Omit<ComplaintStatusHistoryEntry, 'id' | 'createdAt'>): Promise<ComplaintStatusHistoryEntry>;
  addAssignment(input: Omit<Assignment, 'id' | 'createdAt'>): Promise<Assignment>;

  // Clusters
  listClusters(organizationId: string): Promise<IssueCluster[]>;
  upsertCluster(input: {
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
  }): Promise<IssueCluster>;
  replaceClusters(organizationId: string, clusters: Omit<IssueCluster, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<IssueCluster[]>;

  // Call Sessions & Messages
  createCallSession(input: Omit<CallSession, 'id' | 'startedAt' | 'endedAt' | 'toolCallsCount' | 'durationSeconds'>): Promise<CallSession>;
  getCallSessionById(id: string): Promise<CallSession | null>;
  getCallSessionByExternalSid(sid: string): Promise<CallSession | null>;
  updateCallSession(
    id: string,
    patch: Partial<Pick<CallSession, 'status' | 'summary' | 'linkedComplaintId' | 'toolCallsCount' | 'durationSeconds' | 'endedAt' | 'language'>>
  ): Promise<CallSession | null>;
  listCallSessions(organizationId: string, limit?: number): Promise<CallSession[]>;
  addConversationMessage(input: Omit<ConversationMessage, 'id' | 'createdAt'>): Promise<ConversationMessage>;
  listConversationMessages(sessionId: string): Promise<ConversationMessage[]>;

  // Audit Logs
  addAuditLog(input: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<AuditLogEntry>;
  listAuditLogs(organizationId: string, entityType?: string, entityId?: string, limit?: number): Promise<AuditLogEntry[]>;

  // Utility
  isDemoOnlyDataset(organizationId: string): Promise<boolean>;
}
