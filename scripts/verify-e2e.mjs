const BASE = process.env.API_URL || 'http://localhost:4000';

async function check(label, fn) {
  try {
    await fn();
    console.log(`✅ ${label}`);
  } catch (err) {
    console.error(`❌ ${label}:`, err.message);
    process.exitCode = 1;
  }
}

async function main() {
  let token = '';
  let createdId = '';

  await check('GET /api/health', async () => {
    const res = await fetch(`${BASE}/api/health`);
    const json = await res.json();
    if (!res.ok || !json.ok) throw new Error(`Unexpected status ${res.status}`);
  });

  await check('POST /api/auth/demo-login', async () => {
    const res = await fetch(`${BASE}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'org_admin' }),
    });
    const json = await res.json();
    if (!res.ok || !json.token) throw new Error('Missing JWT');
    token = json.token;
  });

  await check('GET /api/analytics/overview', async () => {
    const res = await fetch(`${BASE}/api/analytics/overview`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || typeof json.totalComplaints !== 'number') throw new Error('Invalid overview payload');
  });

  await check('POST /api/complaints (create + AI analysis)', async () => {
    const res = await fetch(`${BASE}/api/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        description: 'Smoke test pothole near City Center metro gate',
        locationText: 'City Center Metro Gate 1',
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.complaint?.id) throw new Error(`Create failed: ${res.status}`);
    createdId = json.complaint.id;
  });

  await check('DELETE /api/complaints/:id (cleanup)', async () => {
    if (!createdId) return;
    const res = await fetch(`${BASE}/api/complaints/${createdId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
  });
}

main();
