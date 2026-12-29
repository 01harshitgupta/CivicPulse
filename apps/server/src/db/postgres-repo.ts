import crypto from 'node:crypto';
import pg from 'pg';
import {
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
import type { CivicPulseRepository } from './repository.js';
import type {
  ComplaintFilterInput,
  CreateComplaintRecord,
  CreateUserRecord,
  StoredUser,
} from './types.js';

const { Pool } = pg;

function mapOrg(r: any): Organization {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    countryCode: String(r.country_code).trim(),
    defaultLanguage: r.default_language,
    supportedLanguages: r.supported_languages ?? ['en', 'hi'],
    emergencyNumber: r.emergency_number,
    timezone: r.timezone,
    isDemo: r.is_demo,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

function mapCity(r: any): City {
  return {
    id: r.id,
    organizationId: r.organization_id,
    name: r.name,
    stateRegion: r.state_region,
    countryCode: String(r.country_code).trim(),
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    defaultZoom: Number(r.default_zoom),
    isActive: r.is_active,
    isDemo: r.is_demo,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

function mapUser(r: any): User {
  return {
    id: r.id,
    organizationId: r.organization_id,
    email: r.email,
    fullName: r.full_name,
    role: r.role,
    isActive: r.is_active,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

function mapDepartment(r: any): Department {
  return {
    id: r.id,
    organizationId: r.organization_id,
    cityId: r.city_id,
    code: r.code,
    name: r.name,
    description: r.description ?? '',
    categories: r.categories ?? [],
    contactEmail: r.contact_email,
    slaHours: Number(r.sla_hours),
    isActive: r.is_active,
    isDemo: r.is_demo,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

function mapCitizen(r: any): Citizen {
  return {
    id: r.id,
    organizationId: r.organization_id,
    displayName: r.display_name,
    phoneMasked: r.phone_masked,
    preferredLanguage: r.preferred_language,
    totalComplaints: Number(r.total_complaints),
    lastContactAt: new Date(r.last_contact_at).toISOString(),
    isDemo: r.is_demo,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

function mapComplaint(r: any): Complaint {
  return {
    id: r.id,
    ticketId: r.ticket_id,
    organizationId: r.organization_id,
    cityId: r.city_id,
    citizenId: r.citizen_id,
    departmentId: r.department_id,
    assignedOfficerId: r.assigned_officer_id ?? null,
    incidentGroupId: r.incident_group_id ?? null,
    clusterId: r.cluster_id,
    title: r.title,
    description: r.description,
    category: r.category,
    priority: r.priority,
    status: r.status,
    locationText: r.location_text,
    landmark: r.landmark,
    latitude: r.latitude !== null ? Number(r.latitude) : null,
    longitude: r.longitude !== null ? Number(r.longitude) : null,
    source: r.source,
    language: r.language,
    citizenContactRef: r.citizen_contact_ref,
    aiSummary: r.ai_summary ?? '',
    aiConfidence: Number(r.ai_confidence ?? 0),
    aiUrgencyReason: r.ai_urgency_reason ?? '',
    aiRecommendedDepartmentId: r.ai_recommended_department_id,
    duplicateOfId: r.duplicate_of_id,
    possibleDuplicateIds: r.possible_duplicate_ids ?? [],
    isEmergencyFlagged: Boolean(r.is_emergency_flagged),
    resolutionNotes: r.resolution_notes ?? null,
    resolvedAt: r.resolved_at ? new Date(r.resolved_at).toISOString() : null,
    closedAt: r.closed_at ? new Date(r.closed_at).toISOString() : null,
    reopenedAt: r.reopened_at ? new Date(r.reopened_at).toISOString() : null,
    trackingToken: r.tracking_token ?? null,
    isDemo: Boolean(r.is_demo),
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

function mapIncidentGroup(r: any): IncidentGroup {
  return {
    id: r.id,
    organizationId: r.organization_id,
    primaryComplaintId: r.primary_complaint_id ?? null,
    title: r.title,
    category: r.category,
    locationText: r.location_text ?? '',
    latitude: r.latitude !== null && r.latitude !== undefined ? Number(r.latitude) : null,
    longitude: r.longitude !== null && r.longitude !== undefined ? Number(r.longitude) : null,
    status: r.status,
    reportCount: Number(r.report_count ?? 1),
    firstReportedAt: new Date(r.first_reported_at).toISOString(),
    lastReportedAt: new Date(r.last_reported_at).toISOString(),
    isDemo: Boolean(r.is_demo),
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

function mapCallSession(r: any): CallSession {
  return {
    id: r.id,
    organizationId: r.organization_id,
    citizenId: r.citizen_id,
    externalCallSid: r.external_call_sid,
    channel: r.channel,
    language: r.language,
    status: r.status,
    callerMasked: r.caller_masked,
    summary: r.summary,
    linkedComplaintId: r.linked_complaint_id,
    toolCallsCount: Number(r.tool_calls_count ?? 0),
    durationSeconds: Number(r.duration_seconds ?? 0),
    isDemo: Boolean(r.is_demo),
    startedAt: new Date(r.started_at).toISOString(),
    endedAt: r.ended_at ? new Date(r.ended_at).toISOString() : null,
  };
}

/**
 * Production PostgreSQL / Supabase repository implementing the exact same interface as LocalJsonRepository.
 * Uses parameterized queries exclusively to prevent SQL injection.
 */
export class PostgresRepository implements CivicPulseRepository {
  readonly mode = 'postgresql' as const;
  private pool: pg.Pool;

  constructor(config: string | { host: string; port: number; database: string; user: string; password: string }) {
    if (typeof config === 'string') {
      this.pool = new Pool({
        connectionString: config,
        ssl: config.includes('localhost') || config.includes('127.0.0.1')
          ? false
          : { rejectUnauthorized: false },
        max: 10,
      });
    } else {
      const isLocal = config.host === 'localhost' || config.host === '127.0.0.1';
      this.pool = new Pool({
        host: config.host,
        port: config.port,
        database: config.database,
        user: config.user,
        password: config.password,
        ssl: isLocal ? false : { rejectUnauthorized: false },
        max: 10,
      });
    }
  }

  async init(): Promise<void> {
    await this.pool.query('SELECT 1');
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async getDefaultOrganization(): Promise<Organization> {
    const res = await this.pool.query('SELECT * FROM organizations ORDER BY created_at ASC LIMIT 1');
    if (res.rowCount === 0) {
      throw new Error('No organization found in PostgreSQL database. Run supabase/seed.sql first.');
    }
    return mapOrg(res.rows[0]);
  }

  async getOrganizationById(id: string): Promise<Organization | null> {
    const res = await this.pool.query('SELECT * FROM organizations WHERE id = $1', [id]);
    return res.rowCount ? mapOrg(res.rows[0]) : null;
  }

  async updateOrganization(
    id: string,
    patch: Partial<
      Pick<Organization, 'name' | 'countryCode' | 'defaultLanguage' | 'supportedLanguages' | 'emergencyNumber' | 'timezone'>
    >
  ): Promise<Organization> {
    const map: Record<string, string> = {
      name: 'name',
      countryCode: 'country_code',
      defaultLanguage: 'default_language',
      supportedLanguages: 'supported_languages',
      emergencyNumber: 'emergency_number',
      timezone: 'timezone',
    };
    const sets: string[] = [];
    const vals: unknown[] = [];
    let i = 1;
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined && map[k]) {
        sets.push(`${map[k]} = $${i++}`);
        vals.push(v);
      }
    }
    if (sets.length === 0) {
      const existing = await this.getOrganizationById(id);
      if (!existing) throw new Error('Organization not found');
      return existing;
    }
    vals.push(id);
    const res = await this.pool.query(
      `UPDATE organizations SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
      vals
    );
    return mapOrg(res.rows[0]);
  }

  async listCities(organizationId: string): Promise<City[]> {
    const res = await this.pool.query(
      'SELECT * FROM cities WHERE organization_id = $1 ORDER BY name ASC',
      [organizationId]
    );
    return res.rows.map(mapCity);
  }

  async getCityById(organizationId: string, cityId: string): Promise<City | null> {
    const res = await this.pool.query(
      'SELECT * FROM cities WHERE organization_id = $1 AND id = $2',
      [organizationId, cityId]
    );
    return res.rowCount ? mapCity(res.rows[0]) : null;
  }

  async createCity(input: Omit<City, 'id' | 'createdAt' | 'updatedAt'>): Promise<City> {
    const res = await this.pool.query(
      `INSERT INTO cities (organization_id, name, state_region, country_code, latitude, longitude, default_zoom, is_active, is_demo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [
        input.organizationId,
        input.name,
        input.stateRegion,
        input.countryCode,
        input.latitude,
        input.longitude,
        input.defaultZoom,
        input.isActive,
        input.isDemo,
      ]
    );
    return mapCity(res.rows[0]);
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const res = await this.pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    if (!res.rowCount) return null;
    const r = res.rows[0];
    return { ...mapUser(r), passwordHash: r.password_hash, authUid: r.auth_uid };
  }

  async findUserById(id: string): Promise<User | null> {
    const res = await this.pool.query('SELECT * FROM users WHERE id = $1', [id]);
    return res.rowCount ? mapUser(res.rows[0]) : null;
  }

  async findUserByAuthUid(authUid: string): Promise<User | null> {
    const res = await this.pool.query('SELECT * FROM users WHERE auth_uid = $1', [authUid]);
    return res.rowCount ? mapUser(res.rows[0]) : null;
  }

  async listUsers(organizationId: string): Promise<User[]> {
    const res = await this.pool.query(
      'SELECT * FROM users WHERE organization_id = $1 AND is_active = TRUE ORDER BY full_name ASC',
      [organizationId]
    );
    return res.rows.map(mapUser);
  }

  async createUser(input: CreateUserRecord): Promise<User> {
    const res = await this.pool.query(
      `INSERT INTO users (organization_id, email, full_name, password_hash, auth_uid, role)
       VALUES ($1, LOWER($2), $3, $4, $5, $6) RETURNING *`,
      [input.organizationId, input.email, input.fullName, input.passwordHash, input.authUid ?? null, input.role]
    );
    return mapUser(res.rows[0]);
  }

  async listDepartments(organizationId: string): Promise<DepartmentWithStats[]> {
    const res = await this.pool.query(
      `SELECT d.*,
        COUNT(c.id)::int AS assigned_count,
        COUNT(c.id) FILTER (WHERE c.status NOT IN ('resolved','rejected'))::int AS open_count,
        COUNT(c.id) FILTER (WHERE c.status = 'resolved')::int AS resolved_count
       FROM departments d
       LEFT JOIN complaints c ON c.department_id = d.id
       WHERE d.organization_id = $1
       GROUP BY d.id
       ORDER BY d.name ASC`,
      [organizationId]
    );
    return res.rows.map((r) => ({
      ...mapDepartment(r),
      assignedCount: r.assigned_count ?? 0,
      openCount: r.open_count ?? 0,
      resolvedCount: r.resolved_count ?? 0,
    }));
  }

  async getDepartmentById(organizationId: string, id: string): Promise<Department | null> {
    const res = await this.pool.query(
      'SELECT * FROM departments WHERE organization_id = $1 AND id = $2',
      [organizationId, id]
    );
    return res.rowCount ? mapDepartment(res.rows[0]) : null;
  }

  async getDepartmentByCode(organizationId: string, code: string): Promise<Department | null> {
    const res = await this.pool.query(
      'SELECT * FROM departments WHERE organization_id = $1 AND UPPER(code) = UPPER($2)',
      [organizationId, code]
    );
    return res.rowCount ? mapDepartment(res.rows[0]) : null;
  }

  async findDepartmentByCategory(organizationId: string, category: ComplaintCategory): Promise<Department | null> {
    const res = await this.pool.query(
      'SELECT * FROM departments WHERE organization_id = $1 AND is_active = TRUE AND $2::complaint_category = ANY(categories) LIMIT 1',
      [organizationId, category]
    );
    return res.rowCount ? mapDepartment(res.rows[0]) : null;
  }

  async createDepartment(input: Omit<Department, 'id' | 'createdAt' | 'updatedAt'>): Promise<Department> {
    const res = await this.pool.query(
      `INSERT INTO departments (organization_id, city_id, code, name, description, categories, contact_email, sla_hours, is_active, is_demo)
       VALUES ($1,$2,UPPER($3),$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        input.organizationId,
        input.cityId,
        input.code,
        input.name,
        input.description,
        input.categories,
        input.contactEmail,
        input.slaHours,
        input.isActive,
        input.isDemo,
      ]
    );
    return mapDepartment(res.rows[0]);
  }

  async updateDepartment(
    organizationId: string,
    id: string,
    patch: Partial<
      Pick<Department, 'code' | 'name' | 'description' | 'categories' | 'cityId' | 'contactEmail' | 'slaHours' | 'isActive'>
    >
  ): Promise<Department | null> {
    const map: Record<string, string> = {
      code: 'code',
      name: 'name',
      description: 'description',
      categories: 'categories',
      cityId: 'city_id',
      contactEmail: 'contact_email',
      slaHours: 'sla_hours',
      isActive: 'is_active',
    };
    const sets: string[] = [];
    const vals: unknown[] = [];
    let i = 1;
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined && map[k]) {
        sets.push(`${map[k]} = $${i++}`);
        vals.push(k === 'code' ? String(v).toUpperCase() : v);
      }
    }
    if (sets.length === 0) return this.getDepartmentById(organizationId, id);
    vals.push(organizationId, id);
    const res = await this.pool.query(
      `UPDATE departments SET ${sets.join(', ')} WHERE organization_id = $${i} AND id = $${i + 1} RETURNING *`,
      vals
    );
    return res.rowCount ? mapDepartment(res.rows[0]) : null;
  }

  async listCitizens(organizationId: string): Promise<Citizen[]> {
    const res = await this.pool.query(
      'SELECT * FROM citizens WHERE organization_id = $1 ORDER BY last_contact_at DESC',
      [organizationId]
    );
    return res.rows.map(mapCitizen);
  }

  async upsertCitizen(input: {
    organizationId: string;
    phoneHash: string | null;
    phoneMasked: string;
    displayName?: string | null;
    preferredLanguage: SupportedLanguage;
    isDemo?: boolean;
  }): Promise<Citizen> {
    if (input.phoneHash) {
      const res = await this.pool.query(
        `INSERT INTO citizens (organization_id, phone_hash, phone_masked, display_name, preferred_language, is_demo)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (phone_hash) DO UPDATE SET
           last_contact_at = NOW(),
           preferred_language = EXCLUDED.preferred_language,
           display_name = COALESCE(EXCLUDED.display_name, citizens.display_name)
         RETURNING *`,
        [
          input.organizationId,
          input.phoneHash,
          input.phoneMasked,
          input.displayName ?? null,
          input.preferredLanguage,
          input.isDemo ?? false,
        ]
      );
      return mapCitizen(res.rows[0]);
    }
    const res = await this.pool.query(
      `INSERT INTO citizens (organization_id, phone_masked, display_name, preferred_language, is_demo)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [input.organizationId, input.phoneMasked, input.displayName ?? null, input.preferredLanguage, input.isDemo ?? false]
    );
    return mapCitizen(res.rows[0]);
  }

  async incrementCitizenComplaints(citizenId: string): Promise<void> {
    await this.pool.query(
      'UPDATE citizens SET total_complaints = total_complaints + 1, last_contact_at = NOW() WHERE id = $1',
      [citizenId]
    );
  }

  async listComplaints(filter: ComplaintFilterInput): Promise<PaginatedResult<Complaint>> {
    const conds: string[] = ['organization_id = $1'];
    const vals: unknown[] = [filter.organizationId];
    let i = 2;

    if (filter.search) {
      conds.push(
        `(ticket_id ILIKE $${i} OR title ILIKE $${i} OR description ILIKE $${i} OR location_text ILIKE $${i})`
      );
      vals.push(`%${filter.search}%`);
      i++;
    }
    if (filter.category) {
      conds.push(`category = $${i++}`);
      vals.push(filter.category);
    }
    if (filter.status) {
      conds.push(`status = $${i++}`);
      vals.push(filter.status);
    }
    if (filter.priority) {
      conds.push(`priority = $${i++}`);
      vals.push(filter.priority);
    }
    if (filter.departmentId) {
      conds.push(`department_id = $${i++}`);
      vals.push(filter.departmentId);
    }
    if (filter.assignedOfficerId) {
      conds.push(`assigned_officer_id = $${i++}`);
      vals.push(filter.assignedOfficerId);
    }
    if (filter.cityId) {
      conds.push(`city_id = $${i++}`);
      vals.push(filter.cityId);
    }
    if (filter.source) {
      conds.push(`source = $${i++}`);
      vals.push(filter.source);
    }
    if (filter.from) {
      conds.push(`created_at >= $${i++}::timestamptz`);
      vals.push(filter.from);
    }
    if (filter.to) {
      conds.push(`created_at <= ($${i++}::timestamptz + INTERVAL '1 day')`);
      vals.push(filter.to);
    }

    const sortColMap: Record<string, string> = {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      priority: `CASE priority WHEN 'critical' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END`,
      status: 'status',
      ticketId: 'ticket_id',
    };
    const sortExpr = sortColMap[filter.sortBy ?? 'createdAt'] ?? 'created_at';
    const sortDir = filter.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;
    const offset = (page - 1) * pageSize;

    const where = conds.join(' AND ');
    const countRes = await this.pool.query(`SELECT COUNT(*)::int AS cnt FROM complaints WHERE ${where}`, vals);
    const total = countRes.rows[0].cnt as number;

    const dataRes = await this.pool.query(
      `SELECT * FROM complaints WHERE ${where} ORDER BY ${sortExpr} ${sortDir} LIMIT $${i} OFFSET $${i + 1}`,
      [...vals, pageSize, offset]
    );

    return {
      data: dataRes.rows.map(mapComplaint),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async listAllComplaints(organizationId: string): Promise<Complaint[]> {
    const res = await this.pool.query(
      'SELECT * FROM complaints WHERE organization_id = $1 ORDER BY created_at DESC',
      [organizationId]
    );
    return res.rows.map(mapComplaint);
  }

  async getComplaintById(organizationId: string, id: string): Promise<Complaint | null> {
    const res = await this.pool.query(
      'SELECT * FROM complaints WHERE organization_id = $1 AND id::text = $2',
      [organizationId, id]
    );
    return res.rowCount ? mapComplaint(res.rows[0]) : null;
  }

  async getComplaintByTicketId(organizationId: string, ticketId: string): Promise<Complaint | null> {
    const res = await this.pool.query(
      'SELECT * FROM complaints WHERE organization_id = $1 AND UPPER(ticket_id) = UPPER($2)',
      [organizationId, ticketId]
    );
    return res.rowCount ? mapComplaint(res.rows[0]) : null;
  }

  async getComplaintDetail(organizationId: string, idOrTicket: string): Promise<ComplaintDetail | null> {
    const c =
      (await this.getComplaintById(organizationId, idOrTicket)) ??
      (await this.getComplaintByTicketId(organizationId, idOrTicket));
    if (!c) return null;

    const [city, dept, officer, groupRes, citizenRes, histRes, assignRes, auditRes, callRes, allDeptsRes, allUsersRes, relRes] = await Promise.all([
      c.cityId ? this.getCityById(organizationId, c.cityId) : Promise.resolve(null),
      c.departmentId ? this.getDepartmentById(organizationId, c.departmentId) : Promise.resolve(null),
      c.assignedOfficerId ? this.findUserById(c.assignedOfficerId) : Promise.resolve(null),
      c.incidentGroupId ? this.pool.query('SELECT * FROM incident_groups WHERE id = $1', [c.incidentGroupId]) : Promise.resolve({ rows: [] }),
      c.citizenId ? this.pool.query('SELECT * FROM citizens WHERE id = $1', [c.citizenId]) : Promise.resolve({ rows: [] }),
      this.pool.query('SELECT * FROM complaint_status_history WHERE complaint_id = $1 ORDER BY created_at ASC', [c.id]),
      this.pool.query('SELECT * FROM assignments WHERE complaint_id = $1 ORDER BY created_at DESC', [c.id]),
      this.pool.query(
        'SELECT * FROM audit_logs WHERE organization_id = $1 AND entity_id = $2 ORDER BY created_at DESC',
        [organizationId, c.id]
      ),
      this.pool.query('SELECT * FROM call_sessions WHERE linked_complaint_id = $1 LIMIT 1', [c.id]),
      this.pool.query('SELECT id, name FROM departments WHERE organization_id = $1', [organizationId]),
      this.pool.query('SELECT id, full_name FROM users WHERE organization_id = $1', [organizationId]),
      (c.possibleDuplicateIds.length || c.incidentGroupId)
        ? this.pool.query(
            `SELECT id, ticket_id, title, category, status, priority, location_text, created_at
             FROM complaints
             WHERE organization_id = $1 AND id <> $2 AND (id = ANY($3::uuid[]) OR ($4::uuid IS NOT NULL AND incident_group_id = $4::uuid))
             LIMIT 10`,
            [organizationId, c.id, c.possibleDuplicateIds, c.incidentGroupId]
          )
        : Promise.resolve({ rows: [] }),
    ]);

    const deptMap = new Map<string, string>(allDeptsRes.rows.map((d: any) => [d.id, d.name]));
    const userMap = new Map<string, string>(allUsersRes.rows.map((u: any) => [u.id, u.full_name]));

    return {
      ...c,
      cityName: city?.name ?? null,
      departmentName: dept?.name ?? null,
      departmentCode: dept?.code ?? null,
      assignedOfficerName: officer?.fullName ?? null,
      incidentGroup: groupRes.rows[0] ? mapIncidentGroup(groupRes.rows[0]) : null,
      citizen: citizenRes.rows[0] ? mapCitizen(citizenRes.rows[0]) : null,
      statusHistory: histRes.rows.map((h: any) => ({
        id: h.id,
        organizationId: h.organization_id,
        complaintId: h.complaint_id,
        fromStatus: h.from_status,
        toStatus: h.to_status,
        changedByUserId: h.changed_by_user_id,
        changedByLabel: h.changed_by_label,
        note: h.note,
        createdAt: new Date(h.created_at).toISOString(),
      })),
      assignments: assignRes.rows.map((a: any) => ({
        id: a.id,
        organizationId: a.organization_id,
        complaintId: a.complaint_id,
        departmentId: a.department_id,
        previousDepartmentId: a.previous_department_id ?? null,
        assignedOfficerId: a.assigned_officer_id ?? null,
        previousOfficerId: a.previous_officer_id ?? null,
        assignedByUserId: a.assigned_by_user_id,
        assignedBySource: a.assigned_by_source,
        reason: a.reason ?? a.notes ?? null,
        notes: a.notes,
        createdAt: new Date(a.created_at).toISOString(),
        departmentName: deptMap.get(a.department_id) ?? null,
        previousDepartmentName: a.previous_department_id ? deptMap.get(a.previous_department_id) ?? null : null,
        assignedOfficerName: a.assigned_officer_id ? userMap.get(a.assigned_officer_id) ?? null : null,
        previousOfficerName: a.previous_officer_id ? userMap.get(a.previous_officer_id) ?? null : null,
      })),
      auditLogs: auditRes.rows.map((l: any) => ({
        id: l.id,
        organizationId: l.organization_id,
        actorUserId: l.actor_user_id,
        actorLabel: l.actor_label,
        action: l.action,
        entityType: l.entity_type,
        entityId: l.entity_id,
        details: l.details ?? {},
        createdAt: new Date(l.created_at).toISOString(),
      })),
      callSession: callRes.rows[0] ? mapCallSession(callRes.rows[0]) : null,
      relatedComplaints: relRes.rows.map((r: any) => ({
        id: r.id,
        ticketId: r.ticket_id,
        title: r.title,
        category: r.category,
        status: r.status,
        priority: r.priority,
        locationText: r.location_text,
        createdAt: new Date(r.created_at).toISOString(),
      })),
    };
  }

  async createComplaint(input: CreateComplaintRecord): Promise<Complaint> {
    const seqRes = await this.pool.query(
      "SELECT COALESCE(MAX(substring(ticket_id FROM '[0-9]+$')::int), 0) + 1 AS next_seq FROM complaints WHERE organization_id = $1",
      [input.organizationId]
    );
    const ticketId = formatTicketId(
      Number(seqRes.rows[0].next_seq),
      new Date().getFullYear(),
      input.cityCodeForTicket || 'IN'
    );
    const trackingToken = input.trackingToken ?? crypto.randomBytes(12).toString('hex');
    const res = await this.pool.query(
      `INSERT INTO complaints (
        ticket_id, organization_id, city_id, citizen_id, department_id, assigned_officer_id,
        incident_group_id, cluster_id, title, description, category, priority, status,
        location_text, landmark, latitude, longitude, source, language, citizen_contact_ref,
        ai_summary, ai_confidence, ai_urgency_reason, ai_recommended_department_id,
        duplicate_of_id, possible_duplicate_ids, is_emergency_flagged, resolution_notes,
        resolved_at, closed_at, reopened_at, tracking_token, is_demo
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33
      ) RETURNING *`,
      [
        ticketId,
        input.organizationId,
        input.cityId,
        input.citizenId,
        input.departmentId,
        input.assignedOfficerId ?? null,
        input.incidentGroupId ?? null,
        input.clusterId,
        input.title,
        input.description,
        input.category,
        input.priority,
        input.status,
        input.locationText,
        input.landmark,
        input.latitude,
        input.longitude,
        input.source,
        input.language,
        input.citizenContactRef,
        input.aiSummary,
        input.aiConfidence,
        input.aiUrgencyReason,
        input.aiRecommendedDepartmentId,
        input.duplicateOfId,
        input.possibleDuplicateIds,
        input.isEmergencyFlagged,
        input.resolutionNotes ?? null,
        input.resolvedAt ?? null,
        input.closedAt ?? null,
        input.reopenedAt ?? null,
        trackingToken,
        input.isDemo,
      ]
    );
    return mapComplaint(res.rows[0]);
  }

  async findComplaintByTicketIdGlobal(ticketId: string): Promise<Complaint | null> {
    const res = await this.pool.query(
      'SELECT * FROM complaints WHERE UPPER(ticket_id) = UPPER($1) LIMIT 1',
      [ticketId.trim()]
    );
    return res.rowCount ? mapComplaint(res.rows[0]) : null;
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
    const map: Record<string, string> = {
      title: 'title',
      description: 'description',
      category: 'category',
      priority: 'priority',
      status: 'status',
      departmentId: 'department_id',
      assignedOfficerId: 'assigned_officer_id',
      incidentGroupId: 'incident_group_id',
      clusterId: 'cluster_id',
      locationText: 'location_text',
      landmark: 'landmark',
      latitude: 'latitude',
      longitude: 'longitude',
      aiSummary: 'ai_summary',
      duplicateOfId: 'duplicate_of_id',
      possibleDuplicateIds: 'possible_duplicate_ids',
      resolutionNotes: 'resolution_notes',
      resolvedAt: 'resolved_at',
      closedAt: 'closed_at',
      reopenedAt: 'reopened_at',
    };
    const sets: string[] = [];
    const vals: unknown[] = [];
    let i = 1;
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined && map[k]) {
        sets.push(`${map[k]} = $${i++}`);
        vals.push(v);
      }
    }
    if (sets.length === 0) return this.getComplaintById(organizationId, id);
    vals.push(organizationId, id);
    const res = await this.pool.query(
      `UPDATE complaints SET ${sets.join(', ')} WHERE organization_id = $${i} AND id = $${i + 1} RETURNING *`,
      vals
    );
    return res.rowCount ? mapComplaint(res.rows[0]) : null;
  }

  async deleteComplaint(organizationId: string, id: string): Promise<boolean> {
    const res = await this.pool.query(
      'DELETE FROM complaints WHERE organization_id = $1 AND id = $2',
      [organizationId, id]
    );
    return (res.rowCount ?? 0) > 0;
  }

  async addStatusHistory(
    input: Omit<ComplaintStatusHistoryEntry, 'id' | 'createdAt'>
  ): Promise<ComplaintStatusHistoryEntry> {
    const res = await this.pool.query(
      `INSERT INTO complaint_status_history (organization_id, complaint_id, from_status, to_status, changed_by_user_id, changed_by_label, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        input.organizationId,
        input.complaintId,
        input.fromStatus,
        input.toStatus,
        input.changedByUserId,
        input.changedByLabel,
        input.note,
      ]
    );
    const h = res.rows[0];
    return {
      id: h.id,
      organizationId: h.organization_id,
      complaintId: h.complaint_id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      changedByUserId: h.changed_by_user_id,
      changedByLabel: h.changed_by_label,
      note: h.note,
      createdAt: new Date(h.created_at).toISOString(),
    };
  }

  async listStatusHistory(complaintId: string): Promise<ComplaintStatusHistoryEntry[]> {
    const res = await this.pool.query(
      'SELECT * FROM complaint_status_history WHERE complaint_id = $1 ORDER BY created_at ASC',
      [complaintId]
    );
    return res.rows.map((h: any) => ({
      id: h.id,
      organizationId: h.organization_id,
      complaintId: h.complaint_id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      changedByUserId: h.changed_by_user_id,
      changedByLabel: h.changed_by_label,
      note: h.note,
      createdAt: new Date(h.created_at).toISOString(),
    }));
  }

  async addAssignment(
    input: Omit<
      Assignment,
      'id' | 'createdAt' | 'departmentName' | 'previousDepartmentName' | 'assignedOfficerName' | 'previousOfficerName'
    >
  ): Promise<Assignment> {
    const res = await this.pool.query(
      `INSERT INTO assignments (
        organization_id, complaint_id, department_id, previous_department_id,
        assigned_officer_id, previous_officer_id, assigned_by_user_id, assigned_by_source, reason, notes
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        input.organizationId,
        input.complaintId,
        input.departmentId,
        input.previousDepartmentId ?? null,
        input.assignedOfficerId ?? null,
        input.previousOfficerId ?? null,
        input.assignedByUserId,
        input.assignedBySource,
        input.reason ?? input.notes ?? null,
        input.notes,
      ]
    );
    const a = res.rows[0];
    return {
      id: a.id,
      organizationId: a.organization_id,
      complaintId: a.complaint_id,
      departmentId: a.department_id,
      previousDepartmentId: a.previous_department_id ?? null,
      assignedOfficerId: a.assigned_officer_id ?? null,
      previousOfficerId: a.previous_officer_id ?? null,
      assignedByUserId: a.assigned_by_user_id,
      assignedBySource: a.assigned_by_source,
      reason: a.reason ?? a.notes ?? null,
      notes: a.notes,
      createdAt: new Date(a.created_at).toISOString(),
    };
  }

  async listAssignments(complaintId: string): Promise<Assignment[]> {
    const res = await this.pool.query(
      `SELECT a.*,
              d.name AS dept_name,
              pd.name AS prev_dept_name,
              u.full_name AS officer_name,
              pu.full_name AS prev_officer_name
       FROM assignments a
       LEFT JOIN departments d ON d.id = a.department_id
       LEFT JOIN departments pd ON pd.id = a.previous_department_id
       LEFT JOIN users u ON u.id = a.assigned_officer_id
       LEFT JOIN users pu ON pu.id = a.previous_officer_id
       WHERE a.complaint_id = $1
       ORDER BY a.created_at DESC`,
      [complaintId]
    );
    return res.rows.map((a: any) => ({
      id: a.id,
      organizationId: a.organization_id,
      complaintId: a.complaint_id,
      departmentId: a.department_id,
      previousDepartmentId: a.previous_department_id ?? null,
      assignedOfficerId: a.assigned_officer_id ?? null,
      previousOfficerId: a.previous_officer_id ?? null,
      assignedByUserId: a.assigned_by_user_id,
      assignedBySource: a.assigned_by_source,
      reason: a.reason ?? a.notes ?? null,
      notes: a.notes,
      createdAt: new Date(a.created_at).toISOString(),
      departmentName: a.dept_name ?? null,
      previousDepartmentName: a.prev_dept_name ?? null,
      assignedOfficerName: a.officer_name ?? null,
      previousOfficerName: a.prev_officer_name ?? null,
    }));
  }

  async listIncidentGroups(organizationId: string): Promise<IncidentGroup[]> {
    const [groupsRes, compsRes] = await Promise.all([
      this.pool.query(
        'SELECT * FROM incident_groups WHERE organization_id = $1 ORDER BY last_reported_at DESC',
        [organizationId]
      ),
      this.pool.query(
        'SELECT id, incident_group_id, ticket_id, title, category, status, priority, location_text, created_at FROM complaints WHERE organization_id = $1 AND incident_group_id IS NOT NULL',
        [organizationId]
      ),
    ]);
    return groupsRes.rows.map((g: any) => ({
      ...mapIncidentGroup(g),
      complaints: compsRes.rows
        .filter((c: any) => c.incident_group_id === g.id)
        .map((c: any) => ({
          id: c.id,
          ticketId: c.ticket_id,
          title: c.title,
          category: c.category,
          status: c.status,
          priority: c.priority,
          locationText: c.location_text,
          createdAt: new Date(c.created_at).toISOString(),
        })),
    }));
  }

  async getIncidentGroupById(organizationId: string, id: string): Promise<IncidentGroup | null> {
    const res = await this.pool.query(
      'SELECT * FROM incident_groups WHERE organization_id = $1 AND id = $2',
      [organizationId, id]
    );
    if (!res.rowCount) return null;
    const compsRes = await this.pool.query(
      'SELECT id, ticket_id, title, category, status, priority, location_text, created_at FROM complaints WHERE organization_id = $1 AND incident_group_id = $2',
      [organizationId, id]
    );
    return {
      ...mapIncidentGroup(res.rows[0]),
      complaints: compsRes.rows.map((c: any) => ({
        id: c.id,
        ticketId: c.ticket_id,
        title: c.title,
        category: c.category,
        status: c.status,
        priority: c.priority,
        locationText: c.location_text,
        createdAt: new Date(c.created_at).toISOString(),
      })),
    };
  }

  async createIncidentGroup(
    input: Omit<IncidentGroup, 'id' | 'createdAt' | 'updatedAt' | 'complaints'>
  ): Promise<IncidentGroup> {
    const res = await this.pool.query(
      `INSERT INTO incident_groups (
        organization_id, primary_complaint_id, title, category, location_text,
        latitude, longitude, status, report_count, first_reported_at, last_reported_at, is_demo
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        input.organizationId,
        input.primaryComplaintId,
        input.title,
        input.category,
        input.locationText,
        input.latitude,
        input.longitude,
        input.status,
        input.reportCount,
        input.firstReportedAt,
        input.lastReportedAt,
        input.isDemo,
      ]
    );
    return mapIncidentGroup(res.rows[0]);
  }

  async updateIncidentGroup(
    organizationId: string,
    id: string,
    patch: Partial<
      Pick<IncidentGroup, 'title' | 'status' | 'reportCount' | 'firstReportedAt' | 'lastReportedAt' | 'primaryComplaintId'>
    >
  ): Promise<IncidentGroup | null> {
    const map: Record<string, string> = {
      title: 'title',
      status: 'status',
      reportCount: 'report_count',
      firstReportedAt: 'first_reported_at',
      lastReportedAt: 'last_reported_at',
      primaryComplaintId: 'primary_complaint_id',
    };
    const sets: string[] = [];
    const vals: unknown[] = [];
    let i = 1;
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined && map[k]) {
        sets.push(`${map[k]} = $${i++}`);
        vals.push(v);
      }
    }
    if (sets.length === 0) return this.getIncidentGroupById(organizationId, id);
    vals.push(organizationId, id);
    const res = await this.pool.query(
      `UPDATE incident_groups SET ${sets.join(', ')} WHERE organization_id = $${i} AND id = $${i + 1} RETURNING *`,
      vals
    );
    return res.rowCount ? mapIncidentGroup(res.rows[0]) : null;
  }

  async listDuplicateSuggestions(
    organizationId: string,
    decision?: 'pending' | 'approved' | 'rejected'
  ): Promise<DuplicateSuggestion[]> {
    const conds = ['s.organization_id = $1'];
    const vals: unknown[] = [organizationId];
    if (decision) {
      conds.push('s.decision = $2');
      vals.push(decision);
    }
    const res = await this.pool.query(
      `SELECT s.*,
              p.ticket_id AS p_ticket_id, p.title AS p_title, p.category AS p_category, p.status AS p_status, p.priority AS p_priority, p.location_text AS p_location_text, p.created_at AS p_created_at,
              c.ticket_id AS c_ticket_id, c.title AS c_title, c.category AS c_category, c.status AS c_status, c.priority AS c_priority, c.location_text AS c_location_text, c.created_at AS c_created_at
       FROM duplicate_suggestions s
       JOIN complaints p ON p.id = s.primary_complaint_id
       JOIN complaints c ON c.id = s.candidate_complaint_id
       WHERE ${conds.join(' AND ')}
       ORDER BY s.similarity_score DESC`,
      vals
    );
    return res.rows.map((r: any) => ({
      id: r.id,
      organizationId: r.organization_id,
      primaryComplaintId: r.primary_complaint_id,
      candidateComplaintId: r.candidate_complaint_id,
      similarityScore: Number(r.similarity_score),
      distanceMeters: r.distance_meters !== null ? Number(r.distance_meters) : null,
      reason: r.reason ?? '',
      decision: r.decision,
      decidedByUserId: r.decided_by_user_id ?? null,
      decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : null,
      createdAt: new Date(r.created_at).toISOString(),
      primaryComplaint: {
        id: r.primary_complaint_id,
        ticketId: r.p_ticket_id,
        title: r.p_title,
        category: r.p_category,
        status: r.p_status,
        priority: r.p_priority,
        locationText: r.p_location_text,
        createdAt: new Date(r.p_created_at).toISOString(),
      },
      candidateComplaint: {
        id: r.candidate_complaint_id,
        ticketId: r.c_ticket_id,
        title: r.c_title,
        category: r.c_category,
        status: r.c_status,
        priority: r.c_priority,
        locationText: r.c_location_text,
        createdAt: new Date(r.c_created_at).toISOString(),
      },
    }));
  }

  async upsertDuplicateSuggestion(
    input: Omit<DuplicateSuggestion, 'id' | 'createdAt' | 'decidedAt' | 'decidedByUserId' | 'primaryComplaint' | 'candidateComplaint'>
  ): Promise<DuplicateSuggestion> {
    const [a, b] = [input.primaryComplaintId, input.candidateComplaintId].sort();
    const res = await this.pool.query(
      `INSERT INTO duplicate_suggestions (organization_id, primary_complaint_id, candidate_complaint_id, similarity_score, distance_meters, reason, decision)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (organization_id, primary_complaint_id, candidate_complaint_id)
       DO UPDATE SET
         similarity_score = CASE WHEN duplicate_suggestions.decision = 'pending' THEN EXCLUDED.similarity_score ELSE duplicate_suggestions.similarity_score END,
         distance_meters = CASE WHEN duplicate_suggestions.decision = 'pending' THEN EXCLUDED.distance_meters ELSE duplicate_suggestions.distance_meters END,
         reason = CASE WHEN duplicate_suggestions.decision = 'pending' THEN EXCLUDED.reason ELSE duplicate_suggestions.reason END
       RETURNING *`,
      [input.organizationId, a, b, input.similarityScore, input.distanceMeters, input.reason, input.decision]
    );
    const r = res.rows[0];
    return {
      id: r.id,
      organizationId: r.organization_id,
      primaryComplaintId: r.primary_complaint_id,
      candidateComplaintId: r.candidate_complaint_id,
      similarityScore: Number(r.similarity_score),
      distanceMeters: r.distance_meters !== null ? Number(r.distance_meters) : null,
      reason: r.reason ?? '',
      decision: r.decision,
      decidedByUserId: r.decided_by_user_id ?? null,
      decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : null,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async updateDuplicateSuggestionDecision(
    organizationId: string,
    id: string,
    decision: 'approved' | 'rejected',
    decidedByUserId: string
  ): Promise<DuplicateSuggestion | null> {
    const res = await this.pool.query(
      `UPDATE duplicate_suggestions SET decision = $1, decided_by_user_id = $2, decided_at = NOW()
       WHERE organization_id = $3 AND id = $4 RETURNING *`,
      [decision, decidedByUserId, organizationId, id]
    );
    if (!res.rowCount) return null;
    const r = res.rows[0];
    return {
      id: r.id,
      organizationId: r.organization_id,
      primaryComplaintId: r.primary_complaint_id,
      candidateComplaintId: r.candidate_complaint_id,
      similarityScore: Number(r.similarity_score),
      distanceMeters: r.distance_meters !== null ? Number(r.distance_meters) : null,
      reason: r.reason ?? '',
      decision: r.decision,
      decidedByUserId: r.decided_by_user_id ?? null,
      decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : null,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async listClusters(organizationId: string): Promise<IssueCluster[]> {
    const res = await this.pool.query(
      'SELECT * FROM issue_clusters WHERE organization_id = $1 ORDER BY complaint_count DESC',
      [organizationId]
    );
    return res.rows.map((r: any) => ({
      id: r.id,
      organizationId: r.organization_id,
      cityId: r.city_id,
      label: r.label,
      category: r.category,
      centerLatitude: r.center_latitude !== null ? Number(r.center_latitude) : null,
      centerLongitude: r.center_longitude !== null ? Number(r.center_longitude) : null,
      radiusMeters: Number(r.radius_meters),
      complaintCount: Number(r.complaint_count),
      severity: r.severity,
      isDemo: Boolean(r.is_demo),
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    }));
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
    const res = await this.pool.query(
      `INSERT INTO issue_clusters (organization_id, city_id, label, category, center_latitude, center_longitude, radius_meters, complaint_count, severity, is_demo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        input.organizationId,
        input.cityId,
        input.label,
        input.category,
        input.centerLatitude,
        input.centerLongitude,
        input.radiusMeters,
        input.complaintCount,
        input.severity,
        input.isDemo,
      ]
    );
    const r = res.rows[0];
    return {
      id: r.id,
      organizationId: r.organization_id,
      cityId: r.city_id,
      label: r.label,
      category: r.category,
      centerLatitude: r.center_latitude !== null ? Number(r.center_latitude) : null,
      centerLongitude: r.center_longitude !== null ? Number(r.center_longitude) : null,
      radiusMeters: Number(r.radius_meters),
      complaintCount: Number(r.complaint_count),
      severity: r.severity,
      isDemo: Boolean(r.is_demo),
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    };
  }

  async replaceClusters(
    organizationId: string,
    clusters: Omit<IssueCluster, 'id' | 'createdAt' | 'updatedAt'>[]
  ): Promise<IssueCluster[]> {
    await this.pool.query('DELETE FROM issue_clusters WHERE organization_id = $1', [organizationId]);
    const results: IssueCluster[] = [];
    for (const c of clusters) {
      results.push(await this.upsertCluster(c));
    }
    return results;
  }

  async createCallSession(
    input: Omit<CallSession, 'id' | 'startedAt' | 'endedAt' | 'toolCallsCount' | 'durationSeconds'>
  ): Promise<CallSession> {
    const res = await this.pool.query(
      `INSERT INTO call_sessions (organization_id, citizen_id, external_call_sid, channel, language, status, caller_masked, summary, linked_complaint_id, is_demo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        input.organizationId,
        input.citizenId,
        input.externalCallSid,
        input.channel,
        input.language,
        input.status,
        input.callerMasked,
        input.summary,
        input.linkedComplaintId,
        input.isDemo,
      ]
    );
    return mapCallSession(res.rows[0]);
  }

  async getCallSessionById(id: string): Promise<CallSession | null> {
    const res = await this.pool.query('SELECT * FROM call_sessions WHERE id::text = $1', [id]);
    return res.rowCount ? mapCallSession(res.rows[0]) : null;
  }

  async getCallSessionByExternalSid(sid: string): Promise<CallSession | null> {
    const res = await this.pool.query('SELECT * FROM call_sessions WHERE external_call_sid = $1', [sid]);
    return res.rowCount ? mapCallSession(res.rows[0]) : null;
  }

  async updateCallSession(
    id: string,
    patch: Partial<
      Pick<CallSession, 'status' | 'summary' | 'linkedComplaintId' | 'toolCallsCount' | 'durationSeconds' | 'endedAt' | 'language'>
    >
  ): Promise<CallSession | null> {
    const map: Record<string, string> = {
      status: 'status',
      summary: 'summary',
      linkedComplaintId: 'linked_complaint_id',
      toolCallsCount: 'tool_calls_count',
      durationSeconds: 'duration_seconds',
      endedAt: 'ended_at',
      language: 'language',
    };
    const sets: string[] = [];
    const vals: unknown[] = [];
    let i = 1;
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined && map[k]) {
        sets.push(`${map[k]} = $${i++}`);
        vals.push(v);
      }
    }
    if (sets.length === 0) return this.getCallSessionById(id);
    vals.push(id);
    const res = await this.pool.query(
      `UPDATE call_sessions SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
      vals
    );
    return res.rowCount ? mapCallSession(res.rows[0]) : null;
  }

  async listCallSessions(organizationId: string, limit = 30): Promise<CallSession[]> {
    const res = await this.pool.query(
      'SELECT * FROM call_sessions WHERE organization_id = $1 ORDER BY started_at DESC LIMIT $2',
      [organizationId, limit]
    );
    return res.rows.map(mapCallSession);
  }

  async addConversationMessage(
    input: Omit<ConversationMessage, 'id' | 'createdAt'>
  ): Promise<ConversationMessage> {
    const res = await this.pool.query(
      `INSERT INTO conversation_messages (session_id, role, content, tool_name, tool_payload)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [input.sessionId, input.role, input.content, input.toolName, input.toolPayload ? JSON.stringify(input.toolPayload) : null]
    );
    const m = res.rows[0];
    return {
      id: m.id,
      sessionId: m.session_id,
      role: m.role,
      content: m.content,
      toolName: m.tool_name,
      toolPayload: m.tool_payload,
      createdAt: new Date(m.created_at).toISOString(),
    };
  }

  async listConversationMessages(sessionId: string): Promise<ConversationMessage[]> {
    const res = await this.pool.query(
      'SELECT * FROM conversation_messages WHERE session_id = $1 ORDER BY created_at ASC',
      [sessionId]
    );
    return res.rows.map((m: any) => ({
      id: m.id,
      sessionId: m.session_id,
      role: m.role,
      content: m.content,
      toolName: m.tool_name,
      toolPayload: m.tool_payload,
      createdAt: new Date(m.created_at).toISOString(),
    }));
  }

  async addAuditLog(input: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<AuditLogEntry> {
    const res = await this.pool.query(
      `INSERT INTO audit_logs (organization_id, actor_user_id, actor_label, action, entity_type, entity_id, details)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        input.organizationId,
        input.actorUserId,
        input.actorLabel,
        input.action,
        input.entityType,
        input.entityId,
        JSON.stringify(input.details ?? {}),
      ]
    );
    const l = res.rows[0];
    return {
      id: l.id,
      organizationId: l.organization_id,
      actorUserId: l.actor_user_id,
      actorLabel: l.actor_label,
      action: l.action,
      entityType: l.entity_type,
      entityId: l.entity_id,
      details: l.details ?? {},
      createdAt: new Date(l.created_at).toISOString(),
    };
  }

  async listAuditLogs(
    organizationId: string,
    entityType?: string,
    entityId?: string,
    limit = 50
  ): Promise<AuditLogEntry[]> {
    const conds = ['organization_id = $1'];
    const vals: unknown[] = [organizationId];
    let i = 2;
    if (entityType) {
      conds.push(`entity_type = $${i++}`);
      vals.push(entityType);
    }
    if (entityId) {
      conds.push(`entity_id = $${i++}`);
      vals.push(entityId);
    }
    vals.push(limit);
    const res = await this.pool.query(
      `SELECT * FROM audit_logs WHERE ${conds.join(' AND ')} ORDER BY created_at DESC LIMIT $${i}`,
      vals
    );
    return res.rows.map((l: any) => ({
      id: l.id,
      organizationId: l.organization_id,
      actorUserId: l.actor_user_id,
      actorLabel: l.actor_label,
      action: l.action,
      entityType: l.entity_type,
      entityId: l.entity_id,
      details: l.details ?? {},
      createdAt: new Date(l.created_at).toISOString(),
    }));
  }

  async isDemoOnlyDataset(organizationId: string): Promise<boolean> {
    const res = await this.pool.query(
      'SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE is_demo = FALSE)::int AS real_cnt FROM complaints WHERE organization_id = $1',
      [organizationId]
    );
    return res.rows[0].total === 0 || res.rows[0].real_cnt === 0;
  }
}
