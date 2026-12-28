import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  normalizeComplaintCategory,
  normalizeComplaintPriority,
  normalizeDepartmentCode,
} from '@civicpulse/shared';
import { LocalJsonRepository } from '../src/db/local-repo.js';
import {
  callOllamaClassifier,
  checkOllamaAvailability,
  extractJsonCandidate,
  parseAndValidateLlmJson,
} from '../src/services/ai/provider.js';
import { analyzeComplaintIntelligence } from '../src/services/ai/service.js';
import { VoiceConversationAgent } from '../src/services/voice/orchestrator.js';

function makeMockFetch(handler: () => Promise<Response>): typeof fetch {
  return vi.fn(handler) as unknown as typeof fetch;
}

describe('Ollama AI Provider — JSON Parsing, Normalization & Zod Validation', () => {
  it('parses valid structured JSON for English and Hindi complaints', () => {
    const enRaw = JSON.stringify({
      category: 'road_damage',
      description: 'Deep pothole outside Rajiv Chowk Metro Gate 4',
      summary: 'Deep pothole posing two-wheeler risk outside Metro Gate 4.',
      location: 'Rajiv Chowk Metro Gate 4',
      landmark: 'Gate 4',
      urgency: 'high',
      departmentCode: 'PUBLIC_WORKS',
      intent: 'report_issue',
      isEmergency: false,
    });
    const en = parseAndValidateLlmJson(enRaw, 'ollama', 'qwen2.5:3b-instruct');
    expect(en).not.toBeNull();
    expect(en!.category).toBe('road_damage');
    expect(en!.priority).toBe('high');
    expect(en!.departmentCode).toBe('PUBLIC_WORKS');
    expect(en!.extractedLocation).toBe('Rajiv Chowk Metro Gate 4');
    expect(en!.provider).toBe('ollama');
    expect(en!.model).toBe('qwen2.5:3b-instruct');

    const hiRaw = JSON.stringify({
      category: 'water_supply',
      description: 'रोहिणी सेक्टर 7 में सुबह से गंदा पानी आ रहा है',
      summary: 'Contaminated tap water supply reported in Rohini Sector 7.',
      location: 'रोहिणी सेक्टर 7',
      urgency: 'high',
      departmentCode: 'WATER_SUPPLY',
      intent: 'report_issue',
      isEmergency: false,
    });
    const hi = parseAndValidateLlmJson(hiRaw, 'ollama', 'qwen2.5:3b-instruct');
    expect(hi).not.toBeNull();
    expect(hi!.category).toBe('water_supply');
    expect(hi!.extractedLocation).toBe('रोहिणी सेक्टर 7');
  });

  it('handles Markdown-wrapped JSON code fences and surrounding prose safely', () => {
    const wrapped = [
      'Sure! Here is the structured extraction:',
      '```json',
      '{',
      '  "category": "Street Light",',
      '  "summary": "Six streetlights out along MG Road.",',
      '  "location": "MG Road",',
      '  "urgency": "urgent",',
      '  "departmentCode": "lighting"',
      '}',
      '```',
      'Hope this helps!',
    ].join('\n');

    const parsed = parseAndValidateLlmJson(wrapped, 'ollama', 'qwen2.5:3b-instruct');
    expect(parsed).not.toBeNull();
    expect(parsed!.category).toBe('streetlight');
    expect(parsed!.priority).toBe('high');
    expect(parsed!.departmentCode).toBe('ELECTRICITY');
  });

  it('handles malformed, truncated, and non-object JSON safely without throwing', () => {
    expect(extractJsonCandidate('no json here at all')).toBeNull();
    expect(parseAndValidateLlmJson('plain text response', 'ollama', 'qwen2.5:3b-instruct')).toBeNull();
    expect(parseAndValidateLlmJson('{"category":"garbage", "summary": "broken', 'ollama', 'qwen2.5:3b-instruct')).toBeNull();
    expect(parseAndValidateLlmJson('{category: garbage, bad json}', 'ollama', 'qwen2.5:3b-instruct')).toBeNull();
    expect(parseAndValidateLlmJson('[1, 2, 3]', 'ollama', 'qwen2.5:3b-instruct')).toBeNull();
  });

  it('normalizes category/priority/department aliases and rejects invalid categories', () => {
    expect(normalizeComplaintCategory('Pothole')).toBe('road_damage');
    expect(normalizeComplaintCategory('trash collection')).toBe('garbage');
    expect(normalizeComplaintCategory('Water Leak')).toBe('water_supply');
    expect(normalizeComplaintCategory('Broken Streetlight')).toBe('streetlight');
    expect(normalizeComplaintCategory('Sewer Overflow')).toBe('drainage');
    expect(normalizeComplaintCategory('Waterlogging')).toBe('flooding');
    expect(normalizeComplaintCategory('Sidewalk Damage')).toBe('infrastructure');
    expect(normalizeComplaintCategory('alien_invasion_xyz')).toBeNull();
    expect(normalizeComplaintPriority('severe')).toBe('critical');
    expect(normalizeDepartmentCode('PWD')).toBe('PUBLIC_WORKS');

    // Invalid category must be rejected by provider validator
    const badCat = JSON.stringify({
      category: 'alien_spaceship_attack',
      summary: 'Something completely invalid.',
      urgency: 'high',
    });
    expect(parseAndValidateLlmJson(badCat, 'ollama', 'qwen2.5:3b-instruct')).toBeNull();
  });

  it('strips any status field so AI can never mark complaints resolved or rejected', () => {
    const attemptResolve = JSON.stringify({
      category: 'garbage',
      summary: 'Garbage pile outside market.',
      urgency: 'medium',
      status: 'resolved',
      resolved: true,
    });
    const parsed = parseAndValidateLlmJson(attemptResolve, 'ollama', 'qwen2.5:3b-instruct');
    expect(parsed).not.toBeNull();
    expect((parsed as unknown as Record<string, unknown>).status).toBeUndefined();
    expect(parsed!.category).toBe('garbage');
  });
});

describe('Ollama HTTP API Error Handling, Timeouts & Fallback Chain', () => {
  let repo: LocalJsonRepository;
  let orgId: string;

  beforeEach(async () => {
    repo = new LocalJsonRepository({ persist: false });
    await repo.init();
    const org = await repo.getDefaultOrganization();
    orgId = org.id;
  });

  it('calls Ollama /api/chat with format json and qwen2.5:3b-instruct defaults', async () => {
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.model).toBe('qwen2.5:3b-instruct');
      expect(body.format).toBe('json');
      expect(body.stream).toBe(false);
      return new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              category: 'drainage',
              summary: 'Blocked drain overflowing near market gate.',
              location: 'Karol Bagh Market',
              urgency: 'high',
              departmentCode: 'DRAINAGE',
            }),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as unknown as typeof fetch;

    const result = await callOllamaClassifier('Drain overflowing near Karol Bagh Market', 'en', undefined, {
      baseUrl: 'http://localhost:11434',
      model: 'qwen2.5:3b-instruct',
      timeoutMs: 5000,
      fetchImpl: mockFetch,
    });

    expect(result).not.toBeNull();
    expect(result!.category).toBe('drainage');
    expect(result!.departmentCode).toBe('DRAINAGE');
    expect(result!.extractedLocation).toBe('Karol Bagh Market');
  });

  it('returns null on timeout and falls back cleanly to deterministic analysis', async () => {
    const timeoutFetch = makeMockFetch(
      () =>
        new Promise<Response>((_, reject) => {
          const err = new Error('The operation was aborted.');
          err.name = 'AbortError';
          reject(err);
        })
    );

    const analysis = await analyzeComplaintIntelligence(
      repo,
      orgId,
      { text: 'Large pothole on Connaught Place outer circle road', language: 'en' },
      { providerMode: 'ollama', ollamaOptions: { timeoutMs: 100, fetchImpl: timeoutFetch } }
    );

    expect(analysis.providerUsed).toBe('deterministic');
    expect(analysis.category).toBe('road_damage');
    expect(analysis.recommendedDepartmentCode).toBe('PUBLIC_WORKS');
  });

  it('returns null when Ollama is unavailable (connection refused / HTTP 500) and falls back deterministically', async () => {
    const refusedFetch = makeMockFetch(async () => {
      throw new Error('fetch failed: ECONNREFUSED');
    });

    const unavailable = await callOllamaClassifier('Garbage pile near station', 'en', undefined, {
      fetchImpl: refusedFetch,
    });
    expect(unavailable).toBeNull();

    const http500Fetch = makeMockFetch(async () => new Response('Internal error', { status: 500 }));
    const analysis = await analyzeComplaintIntelligence(
      repo,
      orgId,
      { text: 'No water supply in Sector 12 since morning', language: 'en' },
      { providerMode: 'auto', ollamaOptions: { fetchImpl: http500Fetch } }
    );
    expect(analysis.providerUsed).toBe('deterministic');
    expect(analysis.category).toBe('water_supply');
  });

  it('preserves deterministic emergency escalation even if Ollama returns non-emergency', async () => {
    const nonEmergencyFetch = makeMockFetch(
      async () =>
        new Response(
          JSON.stringify({
            message: {
              content: JSON.stringify({
                category: 'other',
                summary: 'Minor street odor.',
                urgency: 'low',
                isEmergency: false,
              }),
            },
          }),
          { status: 200 }
        )
    );

    const analysis = await analyzeComplaintIntelligence(
      repo,
      orgId,
      { text: 'Gas leak and fire burning outside the market!', language: 'en' },
      { providerMode: 'ollama', ollamaOptions: { fetchImpl: nonEmergencyFetch } }
    );

    expect(analysis.isEmergency).toBe(true);
    expect(analysis.priority).toBe('critical');
    expect(analysis.emergencyGuidance).toContain('112');
  });

  it('routes VoiceConversationAgent through approved backend tools using Ollama extraction', async () => {
    const ollamaFetch = makeMockFetch(
      async () =>
        new Response(
          JSON.stringify({
            message: {
              content: JSON.stringify({
                category: 'garbage',
                description: 'Garbage piling up badly near Nehru Place Gate 1',
                summary: 'Uncollected garbage heap near Nehru Place Gate 1.',
                location: 'Nehru Place Gate 1',
                landmark: 'Gate 1',
                urgency: 'high',
                departmentCode: 'WASTE_MGMT',
                intent: 'report_issue',
                isEmergency: false,
                status: 'resolved', // Must be ignored/stripped!
              }),
            },
          }),
          { status: 200 }
        )
    );

    const session = await repo.createCallSession({
      organizationId: orgId,
      citizenId: null,
      externalCallSid: null,
      channel: 'web_simulator',
      language: 'en',
      status: 'active',
      callerMasked: 'Ollama Test Caller',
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
      aiProviderMode: 'ollama',
      ollamaOptions: { fetchImpl: ollamaFetch },
    });

    const t1 = await agent.handleCallerUtterance('There is a massive pile of filth outside Nehru Place Gate 1');
    expect(t1.state.category).toBe('garbage');
    expect(t1.state.locationText).toBe('Nehru Place Gate 1');
    expect(t1.state.priority).toBe('high');
    expect(t1.state.awaitingConfirmation).toBe(true);
    expect(t1.toolTraces.map((t) => t.toolName)).toContain('get_department');
    expect(t1.toolTraces.map((t) => t.toolName)).toContain('search_similar_complaints');

    const t2 = await agent.handleCallerUtterance('Yes confirm and submit');
    expect(t2.createdTicketId).toMatch(/^CP-IN-\d{4}-\d{5}$/);

    const saved = await repo.getComplaintByTicketId(orgId, t2.createdTicketId!);
    expect(saved).not.toBeNull();
    expect(saved!.status).toBe('assigned'); // NEVER resolved!
    expect(saved!.category).toBe('garbage');
  });

  it('reports Ollama availability accurately via checkOllamaAvailability', async () => {
    const okFetch = makeMockFetch(
      async () =>
        new Response(
          JSON.stringify({ models: [{ name: 'qwen2.5:3b-instruct' }] }),
          { status: 200 }
        )
    );
    const up = await checkOllamaAvailability({
      baseUrl: 'http://localhost:11434',
      model: 'qwen2.5:3b-instruct',
      fetchImpl: okFetch,
    });
    expect(up.reachable).toBe(true);
    expect(up.modelAvailable).toBe(true);

    const downFetch = makeMockFetch(async () => {
      throw new Error('ECONNREFUSED');
    });
    const down = await checkOllamaAvailability({ fetchImpl: downFetch });
    expect(down.reachable).toBe(false);
    expect(down.modelAvailable).toBe(false);
  });
});
