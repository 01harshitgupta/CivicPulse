import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { LocalJsonRepository } from '../src/db/local-repo.js';
import { setRepository } from '../src/db/index.js';
import {
  classifyCategory,
  detectEmergency,
  findPossibleDuplicates,
  scoreUrgency,
} from '../src/services/ai/deterministic.js';
import { executeVoiceTool } from '../src/services/voice/tools.js';
import { VoiceConversationAgent } from '../src/services/voice/orchestrator.js';

let repo: LocalJsonRepository;
let app: ReturnType<typeof createApp>;
let orgId: string;
let adminToken: string;
let operatorToken: string;

beforeEach(async () => {
  env.AI_PROVIDER = 'deterministic';
  repo = new LocalJsonRepository({ persist: false });
  await repo.init();
  setRepository(repo);
  const org = await repo.getDefaultOrganization();
  orgId = org.id;
  app = createApp();

  const adminLogin = await request(app).post('/api/auth/demo-login').send({ role: 'org_admin' });
  adminToken = adminLogin.body.token;

  const opLogin = await request(app).post('/api/auth/demo-login').send({ role: 'operator' });
  operatorToken = opLogin.body.token;
});

describe('AI Intelligence & Deterministic Rules', () => {
  it('classifies English and Hindi civic reports accurately', () => {
    expect(classifyCategory('Huge pothole on the main asphalt road').category).toBe('road_damage');
    expect(classifyCategory('Dirty water leaking from broken pipe').category).toBe('water_supply');
    expect(classifyCategory('लाजपत नगर में नाली जाम है और खुला मेनहोल है').category).toBe('drainage');
    expect(classifyCategory('सड़क पर बहुत बड़ा गड्ढा है').category).toBe('road_damage');
  });

  it('scores urgency transparently and flags emergencies', () => {
    const emergency = detectEmergency('There is a gas leak and fire in our street!', 'en', 'IN', '112');
    expect(emergency.isEmergency).toBe(true);
    expect(emergency.guidance).toContain('112');

    const crit = scoreUrgency('Open manhole outside hospital gate', 'drainage', false);
    expect(crit.priority).toBe('critical');

    const high = scoreUrgency('Huge pothole causing traffic jam', 'road_damage', false);
    expect(high.priority).toBe('high');
  });

  it('detects possible duplicate complaints using similarity & proximity', async () => {
    const existing = await repo.listAllComplaints(orgId);
    const matches = findPossibleDuplicates(
      {
        description: 'Deep pothole near Rajiv Chowk Metro Gate 4 on Connaught Place outer circle',
        category: 'road_damage',
        locationText: 'Connaught Place Outer Circle, New Delhi',
        latitude: 28.6327,
        longitude: 77.2195,
      },
      existing,
      3
    );
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.map((m) => m.ticketId)).toContain('CP-IN-2026-00001');
  });
});

describe('Voice AI Tool Execution & Guardrails', () => {
  it('creates a complaint, retrieves it, and prevents AI from resolving complaints', async () => {
    const ctx = {
      repo,
      organizationId: orgId,
      source: 'voice_simulator' as const,
      isDemo: true,
    };

    const deptRes = await executeVoiceTool(ctx, 'get_department', { category: 'garbage' });
    expect(deptRes.ok).toBe(true);
    expect((deptRes.data.department as any).code).toBe('WASTE_MGMT');

    const createRes = await executeVoiceTool(ctx, 'create_complaint', {
      description: 'Overflowing garbage dump near Nehru Place bus stand for 3 days',
      category: 'garbage',
      locationText: 'Nehru Place Bus Stand, New Delhi',
      language: 'en',
    });
    expect(createRes.ok).toBe(true);
    const ticketId = String(createRes.data.ticketId);
    expect(ticketId).toMatch(/^CP-IN-\d{4}-\d{5}$/);

    const getRes = await executeVoiceTool(ctx, 'get_complaint', { ticketId });
    expect(getRes.ok).toBe(true);
    expect(getRes.data.found).toBe(true);
    expect(getRes.data.status).toBe('assigned');

    // Guardrail: AI MUST NOT transition complaint to resolved
    const forbidden = await executeVoiceTool(ctx, 'update_complaint_status', {
      ticketId,
      status: 'resolved',
    });
    expect(forbidden.ok).toBe(false);
  });

  it('handles a full English voice conversation (report -> confirm -> ticket -> status lookup)', async () => {
    const session = await repo.createCallSession({
      organizationId: orgId,
      citizenId: null,
      externalCallSid: null,
      channel: 'web_simulator',
      language: 'en',
      status: 'active',
      callerMasked: 'Test Caller',
      summary: null,
      linkedComplaintId: null,
      isDemo: true,
    });

    const agent = new VoiceConversationAgent({
      repo,
      organizationId: orgId,
      sessionId: session.id,
      channel: 'web_simulator',
      language: 'en',
      isDemo: true,
    });

    // Turn 1: report issue without location -> should ask ONE question for location
    const t1 = await agent.handleCallerUtterance('There is a broken streetlight making it completely dark');
    expect(t1.state.category).toBe('streetlight');
    expect(t1.replyText.toLowerCase()).toContain('where'.slice(0, 0) === '' ? 'located' : '');
    expect(t1.createdTicketId).toBeNull();

    // Turn 2: provide location -> runs get_department & search_similar_complaints, asks confirmation
    const t2 = await agent.handleCallerUtterance('Outside Green Park Metro Gate 3');
    expect(t2.state.awaitingConfirmation).toBe(true);
    expect(t2.toolTraces.map((t) => t.toolName)).toContain('get_department');
    expect(t2.toolTraces.map((t) => t.toolName)).toContain('search_similar_complaints');

    // Turn 3: confirm -> creates real ticket ID and reads it back
    const t3 = await agent.handleCallerUtterance('Yes please submit it');
    expect(t3.createdTicketId).toMatch(/^CP-IN-\d{4}-\d{5}$/);
    expect(t3.replyText).toContain(t3.createdTicketId!);
  });

  it('escalates Hindi/English emergencies immediately without creating fake dispatch', async () => {
    const session = await repo.createCallSession({
      organizationId: orgId,
      citizenId: null,
      externalCallSid: null,
      channel: 'web_simulator',
      language: 'hi',
      status: 'active',
      callerMasked: 'Test Caller HI',
      summary: null,
      linkedComplaintId: null,
      isDemo: true,
    });

    const agent = new VoiceConversationAgent({
      repo,
      organizationId: orgId,
      sessionId: session.id,
      channel: 'web_simulator',
      language: 'hi',
      isDemo: true,
    });

    const res = await agent.handleCallerUtterance('यहाँ गैस लीक और आग लगी है!');
    expect(res.isEmergency).toBe(true);
    expect(res.replyText).toContain('112');
    expect(res.createdTicketId).toBeNull();
  });
});

describe('REST API Auth, RBAC, CRUD & Validation', () => {
  it('blocks unauthenticated access to protected endpoints', async () => {
    const res = await request(app).get('/api/complaints');
    expect(res.status).toBe(401);
  });

  it('enforces RBAC: operator cannot delete complaints or create departments', async () => {
    const list = await request(app)
      .get('/api/complaints')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(list.status).toBe(200);
    const id = list.body.data[0].id;

    const del = await request(app)
      .delete(`/api/complaints/${id}`)
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(del.status).toBe(403);

    const createDept = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ code: 'TEST_DEPT', name: 'Test Dept', categories: ['other'] });
    expect(createDept.status).toBe(403);
  });

  it('creates, updates status with history, validates invalid transitions, and deletes complaints as admin', async () => {
    const createRes = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        description: 'Water pipe burst flooding main market lane near Central Plaza',
        locationText: 'Central Plaza Market, Demo City',
      });
    expect(createRes.status).toBe(201);
    const complaint = createRes.body.complaint;
    expect(complaint.category).toBe('water_supply');
    expect(complaint.latitude).toBeNull();

    // Update status to in_progress
    const patchRes = await request(app)
      .patch(`/api/complaints/${complaint.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'in_progress', note: 'Dispatched inspection crew' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.status).toBe('in_progress');

    // Fetch full detail with history & audit trail
    const detail = await request(app)
      .get(`/api/complaints/${complaint.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body.statusHistory.length).toBeGreaterThanOrEqual(2);
    expect(detail.body.auditLogs.length).toBeGreaterThanOrEqual(2);

    // Invalid transition: resolved -> assigned is disallowed directly
    await request(app)
      .patch(`/api/complaints/${complaint.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved' });

    const invalid = await request(app)
      .patch(`/api/complaints/${complaint.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'assigned' });
    expect(invalid.status).toBe(409);

    // Admin delete
    const del = await request(app)
      .delete(`/api/complaints/${complaint.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(200);
  });

  it('returns TwiML XML on /api/voice/incoming even without Twilio credentials', async () => {
    const res = await request(app).post('/api/voice/incoming').send({});
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('xml');
    expect(res.text).toContain('<Response>');
  });

  it('returns 400 on invalid complaint payloads via Zod', async () => {
    const res = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'x', locationText: '' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});
