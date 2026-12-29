import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { LocalJsonRepository } from '../src/db/local-repo.js';
import { setRepository } from '../src/db/index.js';
import { classifyCategory, extractLocationAndLandmark } from '../src/services/ai/deterministic.js';
import { executeVoiceTool } from '../src/services/voice/tools.js';
import { VoiceConversationAgent } from '../src/services/voice/orchestrator.js';

let repo: LocalJsonRepository;
let app: ReturnType<typeof createApp>;
let orgId: string;
let adminToken: string;
let adminUserId: string;
let operatorUserId: string;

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
  adminUserId = adminLogin.body.user.id;

  const opLogin = await request(app).post('/api/auth/demo-login').send({ role: 'operator' });
  operatorUserId = opLogin.body.user.id;
});

describe('Day 1 — Complete Complaint Lifecycle & Assignment History', () => {
  it('enforces full valid lifecycle transitions, officer assignment history, resolve, close, and reopen', async () => {
    const createRes = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        description: 'Broken streetlight pole outside community hall causing darkness',
        locationText: 'Flat 12B, Green Park Main Market, New Delhi',
        citizenName: 'Private Citizen Name',
        citizenPhone: '+919876543210',
      });
    expect(createRes.status).toBe(201);
    const id = createRes.body.complaint.id;
    const ticketId = createRes.body.complaint.ticketId;

    // Fetch officers list
    const officersRes = await request(app)
      .get('/api/complaints/meta/officers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(officersRes.status).toBe(200);
    expect(officersRes.body.data.length).toBeGreaterThanOrEqual(1);

    // Invalid jump: assigned -> closed directly MUST return 409
    const badJump = await request(app)
      .patch(`/api/complaints/${id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'closed' });
    expect(badJump.status).toBe(409);

    // Assign department + officer and verify assignment history captures previous -> new
    const deptsRes = await request(app)
      .get('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`);
    const elecDept = deptsRes.body.data.find((d: any) => d.code === 'ELECTRICITY');
    expect(elecDept).toBeTruthy();

    const assignRes = await request(app)
      .post(`/api/complaints/${id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        departmentId: elecDept.id,
        assignedOfficerId: operatorUserId,
        reason: 'Routed to zone lighting technician',
      });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.assignedOfficerId).toBe(operatorUserId);

    // Transition assigned -> in_progress
    const inProgRes = await request(app)
      .patch(`/api/complaints/${id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'in_progress', reason: 'Crew dispatched on site' });
    expect(inProgRes.status).toBe(200);
    expect(inProgRes.body.status).toBe('in_progress');

    // Resolve requires resolution notes
    const resolveBad = await request(app)
      .post(`/api/complaints/${id}/resolve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ resolutionNotes: 'ok' });
    expect(resolveBad.status).toBe(400);

    const resolveRes = await request(app)
      .post(`/api/complaints/${id}/resolve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ resolutionNotes: 'Replaced faulty LED driver and verified lamp illumination.' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.status).toBe('resolved');
    expect(resolveRes.body.resolvedAt).toBeTruthy();

    // Close ticket
    const closeRes = await request(app)
      .patch(`/api/complaints/${id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'closed', reason: 'Confirmed working after 24h inspection' });
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.status).toBe('closed');
    expect(closeRes.body.closedAt).toBeTruthy();

    // Reopen requires reason
    const reopenBad = await request(app)
      .post(`/api/complaints/${id}/reopen`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'x' });
    expect(reopenBad.status).toBe(400);

    const reopenRes = await request(app)
      .post(`/api/complaints/${id}/reopen`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Light began flickering again during evening rain' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.status).toBe('reopened');
    expect(reopenRes.body.reopenedAt).toBeTruthy();

    // Check full history endpoint
    const histRes = await request(app)
      .get(`/api/complaints/${id}/history`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.ticketId).toBe(ticketId);
    expect(histRes.body.statusHistory.length).toBeGreaterThanOrEqual(4);
    expect(histRes.body.assignments.length).toBeGreaterThanOrEqual(2);
    expect(histRes.body.assignments[0].reason || histRes.body.assignments[1].reason).toBeTruthy();
  });

  it('blocks AI from transitioning complaints to resolved, closed, reopened, or rejected', async () => {
    const createRes = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        description: 'Deep pothole near school gate',
        locationText: 'Vasant Vihar Block C',
      });
    const ticketId = createRes.body.complaint.ticketId;

    const ctx = { repo, organizationId: orgId, source: 'voice_simulator' as const, isDemo: true };
    for (const forbidden of ['resolved', 'closed', 'reopened', 'rejected']) {
      const r = await executeVoiceTool(ctx, 'update_complaint_status', { ticketId, status: forbidden });
      expect(r.ok).toBe(false);
    }
  });
});

describe('Day 2 — Duplicate Detection, Incident Groups & Multilingual AI', () => {
  it('detects duplicates, lets admin approve group without deleting either ticket, and supports removal', async () => {
    const c1 = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        description: 'Large pothole on MG Road near Metro pillar 42 causing vehicle damage',
        locationText: 'MG Road Metro Pillar 42, Bengaluru',
        category: 'road_damage',
        latitude: 12.9756,
        longitude: 77.6066,
      });
    const c2 = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        description: 'Dangerous pothole near Metro pillar 42 on MG Road needs repair urgently',
        locationText: 'MG Road near Metro Pillar 42, Bengaluru',
        category: 'road_damage',
        latitude: 12.9758,
        longitude: 77.6068,
      });

    const scanRes = await request(app)
      .post('/api/incidents/scan')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(scanRes.status).toBe(200);
    expect(scanRes.body.suggestionsFound).toBeGreaterThanOrEqual(1);

    const suggestion = scanRes.body.suggestions.find(
      (s: any) =>
        (s.primaryComplaintId === c1.body.complaint.id && s.candidateComplaintId === c2.body.complaint.id) ||
        (s.primaryComplaintId === c2.body.complaint.id && s.candidateComplaintId === c1.body.complaint.id)
    );
    expect(suggestion).toBeTruthy();

    const approveRes = await request(app)
      .post('/api/incidents/approve')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        suggestionId: suggestion.id,
        primaryComplaintId: suggestion.primaryComplaintId,
        candidateComplaintId: suggestion.candidateComplaintId,
      });
    expect(approveRes.status).toBe(201);
    const groupId = approveRes.body.group.id;
    expect(approveRes.body.group.reportCount).toBe(2);

    // Verify BOTH original complaints still exist with original ticket IDs
    const fetch1 = await request(app).get(`/api/complaints/${c1.body.complaint.id}`).set('Authorization', `Bearer ${adminToken}`);
    const fetch2 = await request(app).get(`/api/complaints/${c2.body.complaint.id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(fetch1.status).toBe(200);
    expect(fetch2.status).toBe(200);
    expect(fetch1.body.ticketId).toBe(c1.body.complaint.ticketId);
    expect(fetch2.body.ticketId).toBe(c2.body.complaint.ticketId);
    expect(fetch1.body.incidentGroupId).toBe(groupId);
    expect(fetch2.body.incidentGroupId).toBe(groupId);

    // Remove one member — complaint itself stays intact
    const removeRes = await request(app)
      .post(`/api/incidents/${groupId}/remove-complaint`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ complaintId: c2.body.complaint.id });
    expect(removeRes.status).toBe(200);
    expect(removeRes.body.group.reportCount).toBe(1);

    const stillExists = await request(app).get(`/api/complaints/${c2.body.complaint.id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(stillExists.status).toBe(200);
    expect(stillExists.body.incidentGroupId).toBeNull();
  });

  it('classifies English, Hindi, and Hinglish complaints and asks when location is missing', async () => {
    expect(classifyCategory('Water pipeline burst and flooding the lane').category).toBe('water_supply');
    expect(classifyCategory('हमारे मोहल्ले में कचरा जमा है और बदबू आ रही है').category).toBe('garbage');
    expect(classifyCategory('Hamari gali ki streetlight kharab hai aur raat me andhera rehta hai').category).toBe('streetlight');
    expect(classifyCategory('There is a problem somewhere').category).toBe('other');

    // Missing location extraction returns null instead of inventing
    expect(extractLocationAndLandmark('The streetlight is broken').location).toBeNull();

    // Voice agent asks for missing location rather than fabricating one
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
    const turn = await agent.handleCallerUtterance('There is a huge pothole');
    expect(turn.replyText.toLowerCase()).toMatch(/location|where|area|landmark/);
    expect(turn.state.ticketId).toBeNull();
  });
});

describe('Day 3 — Public Ticket Tracking Privacy & Token Check', () => {
  it('returns public-safe tracking timeline with zero PII and validates optional tracking token', async () => {
    const createRes = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        description: 'Open drain near bus terminal creating safety hazard',
        locationText: 'Flat 4A, Kashmere Gate Main Road, Delhi',
        citizenName: 'Secret Citizen Name',
        citizenPhone: '+919998887776',
      });
    const ticketId = createRes.body.complaint.ticketId;

    const trackRes = await request(app).get(`/api/track/${ticketId}`);
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.ticketId).toBe(ticketId);
    expect(trackRes.body.timeline.length).toBeGreaterThanOrEqual(1);

    const serialized = JSON.stringify(trackRes.body);
    expect(serialized).not.toContain('Secret Citizen Name');
    expect(serialized).not.toContain('9998887776');
    expect(serialized).not.toContain('assignedOfficerId');
    expect(serialized).not.toContain(adminUserId);
    expect(trackRes.body.locationArea).not.toContain('Flat 4A');

    // Wrong token must return 404
    const badToken = await request(app).get(`/api/track/${ticketId}?token=wrongtoken`);
    expect(badToken.status).toBe(404);

    // Invalid ticket format returns 400
    const badFmt = await request(app).get('/api/track/!@#');
    expect(badFmt.status).toBe(400);
  });
});

describe('Day 4 — Real Analytics Calculations & Filters', () => {
  it('returns filtered KPIs, urgencies, statuses, and department SLA metrics', async () => {
    const ov = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ov.status).toBe(200);
    expect(ov.body).toHaveProperty('openComplaints');
    expect(ov.body).toHaveProperty('duplicateComplaintCount');
    expect(ov.body).toHaveProperty('avgResolutionHours');
    expect(ov.body.totalComplaints).toBeGreaterThan(0);

    const [urg, st, depts] = await Promise.all([
      request(app).get('/api/analytics/urgencies').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/analytics/statuses').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/analytics/departments').set('Authorization', `Bearer ${adminToken}`),
    ]);
    expect(urg.status).toBe(200);
    expect(st.status).toBe(200);
    expect(depts.status).toBe(200);
    expect(depts.body.data.length).toBeGreaterThan(0);
    expect(depts.body.data[0]).toHaveProperty('overdueCount');
    expect(depts.body.data[0]).toHaveProperty('sampleSizeWarning');

    // Filter to a future date -> returns 0 complaints cleanly (no fake fallback)
    const empty = await request(app)
      .get('/api/analytics/overview?from=2099-01-01')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(empty.status).toBe(200);
    expect(empty.body.totalComplaints).toBe(0);
    expect(empty.body.resolutionRate).toBe(0);
  });
});
