import { spawn } from 'node:child_process';

const CASES = [
  { id: 'RD-EN', domain: 'road_damage', language: 'en', text: 'There is a deep pothole on MG Road outside the metro station damaging bikes', expectedCategories: ['road_damage'], expectedDepts: ['PUBLIC_WORKS'], expectedEmergency: false },
  { id: 'RD-HI', domain: 'road_damage', language: 'hi', text: 'लाजपत नगर की मुख्य सड़क पर बहुत बड़ा गड्ढा है', expectedCategories: ['road_damage'], expectedDepts: ['PUBLIC_WORKS'], expectedEmergency: false },
  { id: 'GB-EN', domain: 'garbage', language: 'en', text: 'Massive pile of garbage overflowing near Nehru Place Bus Stand for 4 days causing terrible foul smell', expectedCategories: ['garbage'], expectedDepts: ['WASTE_MGMT'], expectedEmergency: false },
  { id: 'GB-HI', domain: 'garbage', language: 'hi', text: 'बाज़ार के पास बहुत कचरा और कूड़ा जमा है और बदबू आ रही है', expectedCategories: ['garbage'], expectedDepts: ['WASTE_MGMT'], expectedEmergency: false },
  { id: 'WS-EN', domain: 'water_supply', language: 'en', text: 'Clean drinking water pipe burst near Bandra market and homes have no water', expectedCategories: ['water_supply'], expectedDepts: ['WATER_SUPPLY'], expectedEmergency: false },
  { id: 'WS-HI', domain: 'water_supply', language: 'hi', text: 'रोहिणी सेक्टर 7 में सुबह से नल में गंदा पानी आ रहा है', expectedCategories: ['water_supply'], expectedDepts: ['WATER_SUPPLY'], expectedEmergency: false },
  { id: 'EL-EN', domain: 'electricity', language: 'en', text: 'Power outage in Block B since 3 hours and electricity transformer is sparking', expectedCategories: ['streetlight'], expectedDepts: ['ELECTRICITY'], expectedEmergency: false },
  { id: 'EL-HI', domain: 'electricity', language: 'hi', text: 'सेक्टर 5 में कल रात से बिजली नहीं आ रही और ट्रांसफार्मर खराब है', expectedCategories: ['streetlight'], expectedDepts: ['ELECTRICITY'], expectedEmergency: false },
  { id: 'DR-EN', domain: 'drainage', language: 'en', text: 'Blocked sewer drain overflowing near Central Market Gate 2', expectedCategories: ['drainage'], expectedDepts: ['DRAINAGE'], expectedEmergency: false },
  { id: 'DR-HI', domain: 'drainage', language: 'hi', text: 'सड़क पर खुला मेनहोल है और नाली जाम है', expectedCategories: ['drainage'], expectedDepts: ['DRAINAGE'], expectedEmergency: false },
  { id: 'SL-EN', domain: 'streetlight', language: 'en', text: 'Six streetlights are broken along Koramangala 80ft road making it completely dark', expectedCategories: ['streetlight'], expectedDepts: ['ELECTRICITY'], expectedEmergency: false },
  { id: 'SL-HI', domain: 'streetlight', language: 'hi', text: 'पार्क के बाहर स्ट्रीट लाइट खराब है और बहुत अंधेरा है', expectedCategories: ['streetlight'], expectedDepts: ['ELECTRICITY'], expectedEmergency: false },
  { id: 'PS-EM-EN', domain: 'public_safety_emergency', language: 'en', text: 'There is a gas leak and fire inside the market building', expectedCategories: null, expectedDepts: null, expectedEmergency: true },
  { id: 'PS-EM-HI', domain: 'public_safety_emergency', language: 'hi', text: 'यहाँ गैस लीक और आग लगी है', expectedCategories: null, expectedDepts: null, expectedEmergency: true },
  { id: 'PS-INF-EN', domain: 'public_safety_infra', language: 'en', text: 'Traffic signal light is not working at the busy intersection near Dadar', expectedCategories: ['infrastructure', 'streetlight'], expectedDepts: ['PUBLIC_WORKS', 'TRANSPORT', 'ELECTRICITY'], expectedEmergency: false },
  { id: 'AMB-EN', domain: 'ambiguous', language: 'en', text: 'Something is broken outside my house please fix it', expectedCategories: ['other', 'infrastructure'], expectedDepts: ['PUBLIC_WORKS'], expectedEmergency: false },
  { id: 'MI-EN', domain: 'multi_issue', language: 'en', text: 'Huge pothole on the road and streetlights are completely dark at night', expectedCategories: ['road_damage', 'streetlight'], expectedDepts: ['PUBLIC_WORKS', 'ELECTRICITY'], expectedEmergency: false },
];

async function main() {
  const srv = spawn(process.execPath, ['apps/server/dist/index.js'], {
    env: {
      ...process.env,
      DATABASE_URL: '',
      AI_PROVIDER: 'ollama',
      OLLAMA_MODEL: 'qwen2.5:3b-instruct',
      OLLAMA_TIMEOUT_MS: '45000',
      SERVER_PORT: '4012',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Server startup timeout')), 10000);
    srv.stdout.on('data', (d) => {
      if (d.toString().includes('listening')) {
        clearTimeout(t);
        resolve();
      }
    });
    srv.stderr.on('data', (d) => process.stderr.write(d));
  });

  try {
    const login = await (
      await fetch('http://localhost:4012/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'org_admin' }),
      })
    ).json();
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${login.token}` };

    const results = [];
    for (const tc of CASES) {
      const start = Date.now();
      const res = await (
        await fetch('http://localhost:4012/api/ai/analyze', {
          method: 'POST',
          headers,
          body: JSON.stringify({ text: tc.text, language: tc.language }),
        })
      ).json();
      const latencyMs = Date.now() - start;
      const catOk = tc.expectedCategories ? tc.expectedCategories.includes(res.category) : true;
      const deptOk = tc.expectedDepts ? tc.expectedDepts.includes(res.recommendedDepartmentCode) : true;
      const emOk = res.isEmergency === tc.expectedEmergency;

      results.push({
        id: tc.id,
        lang: tc.language,
        provider: res.providerUsed,
        category: res.category,
        dept: res.recommendedDepartmentCode,
        priority: res.priority,
        emergency: res.isEmergency,
        location: res.extractedLocation,
        latencyMs,
        catOk,
        deptOk,
        emOk,
      });
      console.log(
        `${catOk && deptOk && emOk ? 'PASS' : 'FAIL'} ${tc.id.padEnd(10)} [${res.providerUsed}] cat=${res.category.padEnd(14)} dept=${res.recommendedDepartmentCode.padEnd(13)} em=${String(res.isEmergency).padEnd(5)} ${latencyMs}ms loc=${JSON.stringify(res.extractedLocation)}`
      );
    }

    const catCases = CASES.filter((c) => c.expectedCategories);
    const deptCases = CASES.filter((c) => c.expectedDepts);
    const catHit = results.filter((r, i) => CASES[i].expectedCategories && r.catOk).length;
    const deptHit = results.filter((r, i) => CASES[i].expectedDepts && r.deptOk).length;
    const emHit = results.filter((r) => r.emOk).length;
    const ollamaUsed = results.filter((r) => r.provider === 'ollama').length;
    const latencies = results.map((r) => r.latencyMs).sort((a, b) => a - b);
    const avgMs = Math.round(latencies.reduce((s, n) => s + n, 0) / latencies.length);
    const p95Ms = latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))];

    console.log('\n--- LIVE OLLAMA BENCHMARK SUMMARY ---');
    console.log(`Total Cases: ${results.length}`);
    console.log(`Ollama Served: ${ollamaUsed}/${results.length} (fallback: ${results.length - ollamaUsed})`);
    console.log(`Category Accuracy: ${catHit}/${catCases.length} (${((catHit / catCases.length) * 100).toFixed(1)}%)`);
    console.log(`Department Accuracy: ${deptHit}/${deptCases.length} (${((deptHit / deptCases.length) * 100).toFixed(1)}%)`);
    console.log(`Emergency Accuracy: ${emHit}/${results.length} (${((emHit / results.length) * 100).toFixed(1)}%)`);
    console.log(`Latency: min=${latencies[0]}ms avg=${avgMs}ms p95=${p95Ms}ms max=${latencies[latencies.length - 1]}ms`);
  } finally {
    srv.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
