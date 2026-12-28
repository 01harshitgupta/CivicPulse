import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LocalJsonRepository } from '../src/db/local-repo.js';
import { executeVoiceTool } from '../src/services/voice/tools.js';
import { requestOllamaToolCall } from '../src/services/ai/provider.js';

describe('Milestone 2.2.2 — AI Tool Allowlist, Zod Validation & Guardrails', () => {
  let repo: LocalJsonRepository;
  let orgId: string;

  beforeEach(async () => {
    repo = new LocalJsonRepository({ persist: false });
    await repo.init();
    const org = await repo.getDefaultOrganization();
    orgId = org.id;
  });

  it('blocks unauthorized tool names at runtime', async () => {
    const ctx = {
      repo,
      organizationId: orgId,
      source: 'voice_simulator' as const,
      isDemo: true,
    };

    for (const badTool of ['delete_complaint', 'exec_sql', 'drop_table', 'resolve_complaint']) {
      const res = await executeVoiceTool(ctx, badTool, { ticketId: 'CP-IN-2026-00001' });
      expect(res.ok).toBe(false);
      expect(String(res.data.error)).toContain('Unauthorized tool execution blocked');
    }
  });

  it('rejects invalid arguments via Zod schemas before touching the database', async () => {
    const ctx = {
      repo,
      organizationId: orgId,
      source: 'voice_simulator' as const,
      isDemo: true,
    };

    const before = (await repo.listAllComplaints(orgId)).length;

    const badCreate = await executeVoiceTool(ctx, 'create_complaint', {
      description: 'no',
      category: 'not_a_real_enum',
      locationText: '',
    });
    expect(badCreate.ok).toBe(false);
    expect(String(badCreate.data.error)).toBeTruthy();

    const after = (await repo.listAllComplaints(orgId)).length;
    expect(after).toBe(before);

    const badGet = await executeVoiceTool(ctx, 'get_complaint', { ticketId: 'x' });
    expect(badGet.ok).toBe(false);

    const badStatus = await executeVoiceTool(ctx, 'update_complaint_status', {
      ticketId: 'CP-IN-2026-00001',
      status: 'resolved',
    });
    expect(badStatus.ok).toBe(false);

    const badReject = await executeVoiceTool(ctx, 'update_complaint_status', {
      ticketId: 'CP-IN-2026-00001',
      status: 'rejected',
    });
    expect(badReject.ok).toBe(false);
  });

  it('parses Ollama native tool_calls and executes create_complaint only through executeVoiceTool', async () => {
    const mockFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            message: {
              tool_calls: [
                {
                  function: {
                    name: 'create_complaint',
                    arguments: {
                      description: 'Large pothole outside Test Metro Station Gate 9',
                      category: 'Pothole',
                      locationText: 'Test Metro Station Gate 9',
                      priority: 'urgent',
                      language: 'en',
                    },
                  },
                },
              ],
            },
          }),
          { status: 200 }
        )
    ) as unknown as typeof fetch;

    const decision = await requestOllamaToolCall(
      'Please submit a complaint for the large pothole outside Test Metro Station Gate 9',
      'en',
      { fetchImpl: mockFetch }
    );

    expect(decision).not.toBeNull();
    expect(decision!.toolName).toBe('create_complaint');
    expect(decision!.arguments.category).toBe('road_damage');
    expect(decision!.arguments.priority).toBe('high');

    const exec = await executeVoiceTool(
      { repo, organizationId: orgId, source: 'voice_simulator', isDemo: true },
      decision!.toolName,
      decision!.arguments
    );
    expect(exec.ok).toBe(true);
    const ticketId = String(exec.data.ticketId);
    expect(ticketId).toMatch(/^CP-IN-\d{4}-\d{5}$/);

    const stored = await repo.getComplaintByTicketId(orgId, ticketId);
    expect(stored).not.toBeNull();
    expect(stored!.status).toBe('assigned');
    expect(stored!.status).not.toBe('resolved');
  });
});
