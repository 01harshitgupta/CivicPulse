import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PRIORITY_META,
  formatTicketId,
  type Assignment,
  type AuditLogEntry,
  type CallSession,
  type Citizen,
  type City,
  type Complaint,
  type ComplaintCategory,
  type ComplaintDetail,
  type ComplaintPriority,
  type ComplaintStatusHistoryEntry,
  type ConversationMessage,
  type Department,
  type DepartmentWithStats,
  type DuplicateSuggestion,
  type IncidentGroup,
  type IssueCluster,
  type Organization,
  type PaginatedResult,
  type SupportedLanguage,
  type User,
} from '@civicpulse/shared';
import { newId } from '../utils/crypto.js';
import type { CivicPulseRepository } from './repository.js';
import { buildDemoSeedSnapshot } from './seed-data.js';
import type {
  ComplaintFilterInput,
  CreateComplaintRecord,
  CreateUserRecord,
  LocalDatabaseSnapshot,
  StoredUser,
} from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_FILE = path.resolve(__dirname, '../../data/civicpulse.json');

function toPublicUser(u: StoredUser): User {
  const { passwordHash: _pw, authUid: _au, ...rest } = u;
  return rest;
}

function toPublicCitizen(c: LocalDatabaseSnapshot['citizens'][number]): Citizen {
  const { phoneHash: _ph, ...rest } = c;
  return rest;
}

export class LocalJsonRepository implements CivicPulseRepository {
  readonly mode = 'local_demo_json' as const;
  private filePath: string;
  private data!: LocalDatabaseSnapshot;
  private initialized = false;
  private persistEnabled: boolean;

  constructor(options?: { filePath?: string; persist?: boolean }) {
    this.filePath = options?.filePath || DEFAULT_DB_FILE;
    this.persistEnabled = options?.persist ?? true;
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    if (this.persistEnabled && fs.existsSync(this.filePath)) {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      this.data = JSON.parse(raw) as LocalDatabaseSnapshot;
      // Backward compatibility for pre-upgrade local snapshots
      this.data.incidentGroups ??= [];
      this.data.duplicateSuggestions ??= [];
      this.data.complaints = this.data.complaints.map((c) => ({
        ...c,
        assignedOfficerId: c.assignedOfficerId ?? null,
        incidentGroupId: c.incidentGroupId ?? null,
        resolutionNotes: c.resolutionNotes ?? null,
        resolvedAt: c.resolvedAt ?? null,
        closedAt: c.closedAt ?? null,
        reopenedAt: c.reopenedAt ?? null,
        trackingToken: c.trackingToken ?? newId().replace(/-/g, '').slice(0, 24),
      }));
      this.data.assignments = this.data.assignments.map((a) => ({
        ...a,
        previousDepartmentId: a.previousDepartmentId ?? null,
        assignedOfficerId: a.assignedOfficerId ?? null,
        previousOfficerId: a.previousOfficerId ?? null,
        reason: a.reason ?? a.notes ?? null,
      }));
    } else {
      this.data = buildDemoSeedSnapshot();
      this.save();
    }
    this.initialized = true;
  }

  async close(): Promise<void> {
    this.save();
  }

  resetToSeed(): void {
    this.data = buildDemoSeedSnapshot();
    this.save();
  }

  private save(): void {
    if (!this.persistEnabled) return;
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(tmp, this.filePath);
  }

  async getDefaultOrganization(): Promise<Organization> {
    return this.data.organizations[0];
  }

  async getOrganizationById(id: string): Promise<Organization | null> {
    return this.data.organizations.find((o) => o.id === id) ?? null;
  }

  async updateOrganization(
    id: string,
    patch: Partial<
      Pick<Organization, 'name' | 'countryCode' | 'defaultLanguage' | 'supportedLanguages' | 'emergencyNumber' | 'timezone'>
    >
  ): Promise<Organization> {
    const org = this.data.organizations.find((o) => o.id === id);
    if (!org) throw new Error('Organization not found');
    Object.assign(org, patch, { updatedAt: new Date().toISOString() });
    this.save();
    return { ...org };
  }

  async listCities(organizationId: string): Promise<City[]> {
    return this.data.cities.filter((c) => c.organizationId === organizationId);
  }

  async getCityById(organizationId: string, cityId: string): Promise<City | null> {
    return this.data.cities.find((c) => c.organizationId === organizationId && c.id === cityId) ?? null;
  }

  async createCity(input: Omit<City, 'id' | 'createdAt' | 'updatedAt'>): Promise<City> {
    const now = new Date().toISOString();
    const city: City = { ...input, id: newId(), createdAt: now, updatedAt: now };
    this.data.cities.push(city);
    this.save();
    return city;
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.trim().toLowerCase();
    return this.data.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  async findUserById(id: string): Promise<User | null> {
    const u = this.data.users.find((x) => x.id === id);
    return u ? toPublicUser(u) : null;
  }

  async findUserByAuthUid(authUid: string): Promise<User | null> {
    const u = this.data.users.find((x) => x.authUid === authUid);
    return u ? toPublicUser(u) : null;
  }

  async listUsers(organizationId: string): Promise<User[]> {
    return this.data.users
      .filter((u) => u.organizationId === organizationId && u.isActive)
      .map(toPublicUser);
  }

  async createUser(input: CreateUserRecord): Promise<User> {
    const exists = await this.findUserByEmail(input.email);
    if (exists) throw new Error('Email is already registered');
    const now = new Date().toISOString();
    const stored: StoredUser = {
      id: newId(),
      organizationId: input.organizationId,
      email: input.email.trim().toLowerCase(),
      fullName: input.fullName,
      passwordHash: input.passwordHash,
      authUid: input.authUid ?? null,
      role: input.role,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.data.users.push(stored);
    this.save();
    return toPublicUser(stored);
  }

  async listDepartments(organizationId: string): Promise<DepartmentWithStats[]> {
    const depts = this.data.departments.filter((d) => d.organizationId === organizationId);
    const complaints = this.data.complaints.filter((c) => c.organizationId === organizationId);
    return depts.map((dept) => {
      const assigned = complaints.filter((c) => c.departmentId === dept.id);
      const resolvedCount = assigned.filter((c) => c.status === 'resolved').length;
      const openCount = assigned.filter((c) => c.status !== 'resolved' && c.status !== 'rejected').length;
      return {
        ...dept,
        assignedCount: assigned.length,
        openCount,
        resolvedCount,
      };
    });
  }

  async getDepartmentById(organizationId: string, id: string): Promise<Department | null> {
    const found = this.data.departments.find((d) => d.organizationId === organizationId && d.id === id);
    return found ? { ...found, categories: [...found.categories] } : null;
  }

  async getDepartmentByCode(organizationId: string, code: string): Promise<Department | null> {
    const upper = code.trim().toUpperCase();
    const found = this.data.departments.find(
      (d) => d.organizationId === organizationId && d.code.toUpperCase() === upper
    );
    return found ? { ...found, categories: [...found.categories] } : null;
  }

  async findDepartmentByCategory(organizationId: string, category: ComplaintCategory): Promise<Department | null> {
    return (
      this.data.departments.find(
        (d) => d.organizationId === organizationId && d.isActive && d.categories.includes(category)
      ) ?? null
    );
  }

  async createDepartment(input: Omit<Department, 'id' | 'createdAt' | 'updatedAt'>): Promise<Department> {
    const existing = await this.getDepartmentByCode(input.organizationId, input.code);
    if (existing) throw new Error(`Department with code ${input.code} already exists`);
    const now = new Date().toISOString();
    const dept: Department = {
      ...input,
      code: input.code.toUpperCase(),
      id: newId(),
      createdAt: now,
      updatedAt: now,
    };
    this.data.departments.push(dept);
    this.save();
    return dept;
  }

  async updateDepartment(
    organizationId: string,
    id: string,
    patch: Partial<
      Pick<Department, 'code' | 'name' | 'description' | 'categories' | 'cityId' | 'contactEmail' | 'slaHours' | 'isActive'>
    >
  ): Promise<Department | null> {
    const dept = this.data.departments.find((d) => d.organizationId === organizationId && d.id === id);
    if (!dept) return null;
    Object.assign(dept, patch, { updatedAt: new Date().toISOString() });
    this.save();
    return { ...dept };
  }

  async listCitizens(organizationId: string): Promise<Citizen[]> {
    return this.data.citizens
      .filter((c) => c.organizationId === organizationId)
      .sort((a, b) => b.lastContactAt.localeCompare(a.lastContactAt))
      .map(toPublicCitizen);
  }

  async upsertCitizen(input: {
    organizationId: string;
    phoneHash: string | null;
    phoneMasked: string;
    displayName?: string | null;
    preferredLanguage: SupportedLanguage;
    isDemo?: boolean;
  }): Promise<Citizen> {
    const now = new Date().toISOString();
    if (input.phoneHash) {
      const existing = this.data.citizens.find(
        (c) => c.organizationId === input.organizationId && c.phoneHash === input.phoneHash
      );
      if (existing) {
        existing.lastContactAt = now;
        existing.updatedAt = now;
        existing.preferredLanguage = input.preferredLanguage;
        if (input.displayName) existing.displayName = input.displayName;
        this.save();
        return toPublicCitizen(existing);
      }
    }
    const created = {
      id: newId(),
      organizationId: input.organizationId,
      phoneHash: input.phoneHash,
      phoneMasked: input.phoneMasked,
      displayName: input.displayName ?? null,
      preferredLanguage: input.preferredLanguage,
      totalComplaints: 0,
      lastContactAt: now,
      isDemo: input.isDemo ?? false,
      createdAt: now,
      updatedAt: now,
    };
    this.data.citizens.push(created);
    this.save();
    return toPublicCitizen(created);
  }

  async incrementCitizenComplaints(citizenId: string): Promise<void> {
    const citizen = this.data.citizens.find((c) => c.id === citizenId);
    if (citizen) {
      citizen.totalComplaints += 1;
      citizen.lastContactAt = new Date().toISOString();
      citizen.updatedAt = citizen.lastContactAt;
      this.save();
    }
  }

  async listComplaints(filter: ComplaintFilterInput): Promise<PaginatedResult<Complaint>> {
    let items = this.data.complaints.filter((c) => c.organizationId === filter.organizationId);

    if (filter.search) {
      const q = filter.search.toLowerCase();
      items = items.filter(
        (c) =>
          c.ticketId.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.locationText.toLowerCase().includes(q) ||
          (c.landmark?.toLowerCase().includes(q) ?? false)
      );
    }
    if (filter.category) items = items.filter((c) => c.category === filter.category);
    if (filter.status) items = items.filter((c) => c.status === filter.status);
    if (filter.priority) items = items.filter((c) => c.priority === filter.priority);
    if (filter.departmentId) items = items.filter((c) => c.departmentId === filter.departmentId);
    if (filter.assignedOfficerId) items = items.filter((c) => c.assignedOfficerId === filter.assignedOfficerId);
    if (filter.cityId) items = items.filter((c) => c.cityId === filter.cityId);
    if (filter.source) items = items.filter((c) => c.source === filter.source);
    if (filter.from) {
      const fromMs = Date.parse(filter.from);
      if (!Number.isNaN(fromMs)) items = items.filter((c) => Date.parse(c.createdAt) >= fromMs);
    }
    if (filter.to) {
      const toMs = Date.parse(filter.to);
      if (!Number.isNaN(toMs)) items = items.filter((c) => Date.parse(c.createdAt) <= toMs + 86399999);
    }

    const sortBy = filter.sortBy ?? 'createdAt';
    const dir = filter.sortOrder === 'asc' ? 1 : -1;

    items.sort((a, b) => {
      if (sortBy === 'priority') {
        return (PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank) * dir;
      }
      return String(a[sortBy]).localeCompare(String(b[sortBy])) * dir;
    });

    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const offset = (page - 1) * pageSize;

    return {
      data: items.slice(offset, offset + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    };
  }

  async listAllComplaints(organizationId: string): Promise<Complaint[]> {
    return this.data.complaints
      .filter((c) => c.organizationId === organizationId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getComplaintById(organizationId: string, id: string): Promise<Complaint | null> {
    const found = this.data.complaints.find((c) => c.organizationId === organizationId && c.id === id);
    return found ? { ...found, possibleDuplicateIds: [...found.possibleDuplicateIds] } : null;
  }

  async getComplaintByTicketId(organizationId: string, ticketId: string): Promise<Complaint | null> {
    const upper = ticketId.trim().toUpperCase();
    const found = this.data.complaints.find(
      (c) => c.organizationId === organizationId && c.ticketId.toUpperCase() === upper
    );
    return found ? { ...found, possibleDuplicateIds: [...found.possibleDuplicateIds] } : null;
  }

  async getComplaintDetail(organizationId: string, idOrTicket: string): Promise<ComplaintDetail | null> {
    const complaint =
      (await this.getComplaintById(organizationId, idOrTicket)) ??
      (await this.getComplaintByTicketId(organizationId, idOrTicket));
    if (!complaint) return null;

    const city = complaint.cityId ? this.data.cities.find((c) => c.id === complaint.cityId) ?? null : null;
    const dept = complaint.departmentId
      ? this.data.departments.find((d) => d.id === complaint.departmentId) ?? null
      : null;
    const officer = complaint.assignedOfficerId
      ? this.data.users.find((u) => u.id === complaint.assignedOfficerId) ?? null
      : null;
    const incidentGroup = complaint.incidentGroupId
      ? this.data.incidentGroups.find((g) => g.id === complaint.incidentGroupId) ?? null
      : null;
    const citizenRaw = complaint.citizenId
      ? this.data.citizens.find((c) => c.id === complaint.citizenId) ?? null
      : null;
    const statusHistory = this.data.statusHistory
      .filter((h) => h.complaintId === complaint.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const deptNameMap = new Map(this.data.departments.map((d) => [d.id, d.name]));
    const userNameMap = new Map(this.data.users.map((u) => [u.id, u.fullName]));
    const assignments = this.data.assignments
      .filter((a) => a.complaintId === complaint.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((a) => ({
        ...a,
        departmentName: deptNameMap.get(a.departmentId) ?? null,
        previousDepartmentName: a.previousDepartmentId ? deptNameMap.get(a.previousDepartmentId) ?? null : null,
        assignedOfficerName: a.assignedOfficerId ? userNameMap.get(a.assignedOfficerId) ?? null : null,
        previousOfficerName: a.previousOfficerId ? userNameMap.get(a.previousOfficerId) ?? null : null,
      }));
    const relatedSet = new Set(complaint.possibleDuplicateIds);
    const relatedComplaints = this.data.complaints
      .filter(
        (c) =>
          c.organizationId === organizationId &&
          c.id !== complaint.id &&
          (relatedSet.has(c.id) ||
            (complaint.incidentGroupId && c.incidentGroupId === complaint.incidentGroupId) ||
            (complaint.clusterId && c.clusterId === complaint.clusterId))
      )
      .slice(0, 10)
      .map((c) => ({
        id: c.id,
        ticketId: c.ticketId,
        title: c.title,
        category: c.category,
        status: c.status,
        priority: c.priority,
        locationText: c.locationText,
        createdAt: c.createdAt,
      }));
    const auditLogs = this.data.auditLogs
      .filter((l) => l.organizationId === organizationId && l.entityId === complaint.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const callSession =
      this.data.callSessions.find((s) => s.linkedComplaintId === complaint.id) ?? null;

    return {
      ...complaint,
      cityName: city?.name ?? null,
      departmentName: dept?.name ?? null,
      departmentCode: dept?.code ?? null,
      assignedOfficerName: officer?.fullName ?? null,
      incidentGroup,
      citizen: citizenRaw ? toPublicCitizen(citizenRaw) : null,
      statusHistory,
      assignments,
      relatedComplaints,
      auditLogs,
      callSession,
    };
  }

  async createComplaint(input: CreateComplaintRecord): Promise<Complaint> {
    this.data.ticketSequence += 1;
    const now = new Date().toISOString();
    const { cityCodeForTicket, ...rest } = input;
    const org = this.data.organizations.find((o) => o.id === input.organizationId);
    const ticketId = formatTicketId(
      this.data.ticketSequence,
      new Date().getFullYear(),
      cityCodeForTicket || org?.countryCode || 'IN'
    );
    const complaint: Complaint = {
      ...rest,
      assignedOfficerId: rest.assignedOfficerId ?? null,
      incidentGroupId: rest.incidentGroupId ?? null,
      resolutionNotes: rest.resolutionNotes ?? null,
      resolvedAt: rest.resolvedAt ?? null,
      closedAt: rest.closedAt ?? null,
      reopenedAt: rest.reopenedAt ?? null,
      trackingToken: rest.trackingToken ?? newId().replace(/-/g, '').slice(0, 24),
      id: newId(),
      ticketId,
      createdAt: now,
      updatedAt: now,
    };
    this.data.complaints.push(complaint);
    this.save();
    return complaint;
  }

  async updateComplaint(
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
        | 'assignedOfficerId'
        | 'incidentGroupId'
        | 'clusterId'
        | 'locationText'
        | 'landmark'
        | 'latitude'
        | 'longitude'
        | 'aiSummary'
        | 'duplicateOfId'
        | 'possibleDuplicateIds'
        | 'resolutionNotes'
        | 'resolvedAt'
        | 'closedAt'
        | 'reopenedAt'
      >
    >
  ): Promise<Complaint | null> {
    const complaint = this.data.complaints.find((c) => c.organizationId === organizationId && c.id === id);
    if (!complaint) return null;
    Object.assign(complaint, patch, { updatedAt: new Date().toISOString() });
    this.save();
    return { ...complaint };
  }

  async findComplaintByTicketIdGlobal(ticketId: string): Promise<Complaint | null> {
    const upper = ticketId.trim().toUpperCase();
    const found = this.data.complaints.find((c) => c.ticketId.toUpperCase() === upper);
    return found ? { ...found, possibleDuplicateIds: [...found.possibleDuplicateIds] } : null;
  }

  async deleteComplaint(organizationId: string, id: string): Promise<boolean> {
    const idx = this.data.complaints.findIndex((c) => c.organizationId === organizationId && c.id === id);
    if (idx === -1) return false;
    this.data.complaints.splice(idx, 1);
    this.data.statusHistory = this.data.statusHistory.filter((h) => h.complaintId !== id);
    this.data.assignments = this.data.assignments.filter((a) => a.complaintId !== id);
    this.data.duplicateSuggestions = this.data.duplicateSuggestions.filter(
      (s) => s.primaryComplaintId !== id && s.candidateComplaintId !== id
    );
    this.save();
    return true;
  }

  async addStatusHistory(
    input: Omit<ComplaintStatusHistoryEntry, 'id' | 'createdAt'>
  ): Promise<ComplaintStatusHistoryEntry> {
    const entry: ComplaintStatusHistoryEntry = {
      ...input,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    this.data.statusHistory.push(entry);
    this.save();
    return entry;
  }

  async listStatusHistory(complaintId: string): Promise<ComplaintStatusHistoryEntry[]> {
    return this.data.statusHistory
      .filter((h) => h.complaintId === complaintId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async addAssignment(
    input: Omit<
      Assignment,
      'id' | 'createdAt' | 'departmentName' | 'previousDepartmentName' | 'assignedOfficerName' | 'previousOfficerName'
    >
  ): Promise<Assignment> {
    const entry: Assignment = {
      ...input,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    this.data.assignments.push(entry);
    this.save();
    return entry;
  }

  async listAssignments(complaintId: string): Promise<Assignment[]> {
    const deptNameMap = new Map(this.data.departments.map((d) => [d.id, d.name]));
    const userNameMap = new Map(this.data.users.map((u) => [u.id, u.fullName]));
    return this.data.assignments
      .filter((a) => a.complaintId === complaintId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((a) => ({
        ...a,
        departmentName: deptNameMap.get(a.departmentId) ?? null,
        previousDepartmentName: a.previousDepartmentId ? deptNameMap.get(a.previousDepartmentId) ?? null : null,
        assignedOfficerName: a.assignedOfficerId ? userNameMap.get(a.assignedOfficerId) ?? null : null,
        previousOfficerName: a.previousOfficerId ? userNameMap.get(a.previousOfficerId) ?? null : null,
      }));
  }

  async listIncidentGroups(organizationId: string): Promise<IncidentGroup[]> {
    return this.data.incidentGroups
      .filter((g) => g.organizationId === organizationId)
      .sort((a, b) => b.lastReportedAt.localeCompare(a.lastReportedAt))
      .map((g) => ({
        ...g,
        complaints: this.data.complaints
          .filter((c) => c.incidentGroupId === g.id)
          .map((c) => ({
            id: c.id,
            ticketId: c.ticketId,
            title: c.title,
            category: c.category,
            status: c.status,
            priority: c.priority,
            locationText: c.locationText,
            createdAt: c.createdAt,
          })),
      }));
  }

  async getIncidentGroupById(organizationId: string, id: string): Promise<IncidentGroup | null> {
    const g = this.data.incidentGroups.find((x) => x.organizationId === organizationId && x.id === id);
    if (!g) return null;
    return {
      ...g,
      complaints: this.data.complaints
        .filter((c) => c.incidentGroupId === g.id)
        .map((c) => ({
          id: c.id,
          ticketId: c.ticketId,
          title: c.title,
          category: c.category,
          status: c.status,
          priority: c.priority,
          locationText: c.locationText,
          createdAt: c.createdAt,
        })),
    };
  }

  async createIncidentGroup(
    input: Omit<IncidentGroup, 'id' | 'createdAt' | 'updatedAt' | 'complaints'>
  ): Promise<IncidentGroup> {
    const now = new Date().toISOString();
    const created: IncidentGroup = { ...input, id: newId(), createdAt: now, updatedAt: now };
    this.data.incidentGroups.push(created);
    this.save();
    return created;
  }

  async updateIncidentGroup(
    organizationId: string,
    id: string,
    patch: Partial<
      Pick<IncidentGroup, 'title' | 'status' | 'reportCount' | 'firstReportedAt' | 'lastReportedAt' | 'primaryComplaintId'>
    >
  ): Promise<IncidentGroup | null> {
    const g = this.data.incidentGroups.find((x) => x.organizationId === organizationId && x.id === id);
    if (!g) return null;
    Object.assign(g, patch, { updatedAt: new Date().toISOString() });
    this.save();
    return { ...g };
  }

  async listDuplicateSuggestions(
    organizationId: string,
    decision?: 'pending' | 'approved' | 'rejected'
  ): Promise<DuplicateSuggestion[]> {
    const cMap = new Map(this.data.complaints.map((c) => [c.id, c]));
    return this.data.duplicateSuggestions
      .filter((s) => s.organizationId === organizationId && (!decision || s.decision === decision))
      .sort((a, b) => b.similarityScore - a.similarityScore)
      .map((s) => {
        const p = cMap.get(s.primaryComplaintId);
        const c = cMap.get(s.candidateComplaintId);
        return {
          ...s,
          primaryComplaint: p
            ? { id: p.id, ticketId: p.ticketId, title: p.title, category: p.category, status: p.status, priority: p.priority, locationText: p.locationText, createdAt: p.createdAt }
            : undefined,
          candidateComplaint: c
            ? { id: c.id, ticketId: c.ticketId, title: c.title, category: c.category, status: c.status, priority: c.priority, locationText: c.locationText, createdAt: c.createdAt }
            : undefined,
        };
      });
  }

  async upsertDuplicateSuggestion(
    input: Omit<DuplicateSuggestion, 'id' | 'createdAt' | 'decidedAt' | 'decidedByUserId' | 'primaryComplaint' | 'candidateComplaint'>
  ): Promise<DuplicateSuggestion> {
    const existing = this.data.duplicateSuggestions.find(
      (s) =>
        s.organizationId === input.organizationId &&
        ((s.primaryComplaintId === input.primaryComplaintId && s.candidateComplaintId === input.candidateComplaintId) ||
          (s.primaryComplaintId === input.candidateComplaintId && s.candidateComplaintId === input.primaryComplaintId))
    );
    if (existing) {
      if (existing.decision === 'pending') {
        existing.similarityScore = input.similarityScore;
        existing.distanceMeters = input.distanceMeters;
        existing.reason = input.reason;
        this.save();
      }
      return { ...existing };
    }
    const created: DuplicateSuggestion = {
      ...input,
      id: newId(),
      decidedByUserId: null,
      decidedAt: null,
      createdAt: new Date().toISOString(),
    };
    this.data.duplicateSuggestions.push(created);
    this.save();
    return created;
  }

  async updateDuplicateSuggestionDecision(
    organizationId: string,
    id: string,
    decision: 'approved' | 'rejected',
    decidedByUserId: string
  ): Promise<DuplicateSuggestion | null> {
    const s = this.data.duplicateSuggestions.find((x) => x.organizationId === organizationId && x.id === id);
    if (!s) return null;
    s.decision = decision;
    s.decidedByUserId = decidedByUserId;
    s.decidedAt = new Date().toISOString();
    this.save();
    return { ...s };
  }

  async listClusters(organizationId: string): Promise<IssueCluster[]> {
    return this.data.issueClusters
      .filter((cl) => cl.organizationId === organizationId)
      .sort((a, b) => b.complaintCount - a.complaintCount);
  }

  async upsertCluster(input: {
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
  }): Promise<IssueCluster> {
    const now = new Date().toISOString();
    const existing = this.data.issueClusters.find(
      (c) =>
        c.organizationId === input.organizationId &&
        c.category === input.category &&
        c.label === input.label
    );
    if (existing) {
      Object.assign(existing, input, { updatedAt: now });
      this.save();
      return existing;
    }
    const created: IssueCluster = { ...input, id: newId(), createdAt: now, updatedAt: now };
    this.data.issueClusters.push(created);
    this.save();
    return created;
  }

  async replaceClusters(
    organizationId: string,
    clusters: Omit<IssueCluster, 'id' | 'createdAt' | 'updatedAt'>[]
  ): Promise<IssueCluster[]> {
    const now = new Date().toISOString();
    this.data.issueClusters = this.data.issueClusters.filter((c) => c.organizationId !== organizationId);
    const created = clusters.map((cl) => ({ ...cl, id: newId(), createdAt: now, updatedAt: now }));
    this.data.issueClusters.push(...created);
    this.save();
    return created;
  }

  async createCallSession(
    input: Omit<CallSession, 'id' | 'startedAt' | 'endedAt' | 'toolCallsCount' | 'durationSeconds'>
  ): Promise<CallSession> {
    const session: CallSession = {
      ...input,
      id: newId(),
      toolCallsCount: 0,
      durationSeconds: 0,
      startedAt: new Date().toISOString(),
      endedAt: null,
    };
    this.data.callSessions.push(session);
    this.save();
    return session;
  }

  async getCallSessionById(id: string): Promise<CallSession | null> {
    return this.data.callSessions.find((s) => s.id === id) ?? null;
  }

  async getCallSessionByExternalSid(sid: string): Promise<CallSession | null> {
    return this.data.callSessions.find((s) => s.externalCallSid === sid) ?? null;
  }

  async updateCallSession(
    id: string,
    patch: Partial<
      Pick<CallSession, 'status' | 'summary' | 'linkedComplaintId' | 'toolCallsCount' | 'durationSeconds' | 'endedAt' | 'language'>
    >
  ): Promise<CallSession | null> {
    const session = this.data.callSessions.find((s) => s.id === id);
    if (!session) return null;
    Object.assign(session, patch);
    this.save();
    return { ...session };
  }

  async listCallSessions(organizationId: string, limit = 30): Promise<CallSession[]> {
    return this.data.callSessions
      .filter((s) => s.organizationId === organizationId)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, limit);
  }

  async addConversationMessage(input: Omit<ConversationMessage, 'id' | 'createdAt'>): Promise<ConversationMessage> {
    const msg: ConversationMessage = {
      ...input,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    this.data.conversationMessages.push(msg);
    this.save();
    return msg;
  }

  async listConversationMessages(sessionId: string): Promise<ConversationMessage[]> {
    return this.data.conversationMessages
      .filter((m) => m.sessionId === sessionId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async addAuditLog(input: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<AuditLogEntry> {
    const entry: AuditLogEntry = {
      ...input,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    this.data.auditLogs.push(entry);
    this.save();
    return entry;
  }

  async listAuditLogs(
    organizationId: string,
    entityType?: string,
    entityId?: string,
    limit = 50
  ): Promise<AuditLogEntry[]> {
    return this.data.auditLogs
      .filter(
        (l) =>
          l.organizationId === organizationId &&
          (!entityType || l.entityType === entityType) &&
          (!entityId || l.entityId === entityId)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async isDemoOnlyDataset(organizationId: string): Promise<boolean> {
    const complaints = this.data.complaints.filter((c) => c.organizationId === organizationId);
    if (complaints.length === 0) return true;
    return complaints.every((c) => c.isDemo);
  }
}
