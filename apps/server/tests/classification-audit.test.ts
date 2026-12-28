import { describe, it, expect, beforeEach } from 'vitest';
import {
  APPROVED_DEPARTMENT_CODES,
  COMPLAINT_CATEGORIES,
  llmComplaintExtractionSchema,
  normalizeComplaintCategory,
  normalizeDepartmentCode,
  type ComplaintCategory,
} from '@civicpulse/shared';
import { LocalJsonRepository } from '../src/db/local-repo.js';
import {
  matchDepartmentForCategory,
  runDeterministicAnalysis,
} from '../src/services/ai/deterministic.js';
import { parseAndValidateLlmJson } from '../src/services/ai/provider.js';
import { analyzeComplaintIntelligence } from '../src/services/ai/service.js';

interface AuditCase {
  id: string;
  domain: string;
  language: 'en' | 'hi';
  text: string;
  expectedCategory?: ComplaintCategory;
  expectedCategoriesOneOf?: ComplaintCategory[];
  expectedDepartmentOneOf?: string[];
  expectedEmergency?: boolean;
}

const AUDIT_DATASET: AuditCase[] = [
  // --- Road Damage ---
  { id: 'RD-EN-1', domain: 'road_damage', language: 'en', text: 'Deep pothole near Rajiv Chowk metro gate causing bikers to swerve', expectedCategory: 'road_damage', expectedDepartmentOneOf: ['PUBLIC_WORKS'], expectedEmergency: false },
  { id: 'RD-EN-2', domain: 'road_damage', language: 'en', text: 'The asphalt road has cracked and caved in outside Block C market', expectedCategory: 'road_damage', expectedDepartmentOneOf: ['PUBLIC_WORKS'], expectedEmergency: false },
  { id: 'RD-HI-1', domain: 'road_damage', language: 'hi', text: 'लाजपत नगर की मुख्य सड़क पर बहुत बड़ा गड्ढा है', expectedCategory: 'road_damage', expectedDepartmentOneOf: ['PUBLIC_WORKS'], expectedEmergency: false },
  { id: 'RD-HI-2', domain: 'road_damage', language: 'hi', text: 'Hamare colony ki sadak tuti hui hai aur gaddhe bahut hain', expectedCategory: 'road_damage', expectedDepartmentOneOf: ['PUBLIC_WORKS'], expectedEmergency: false },

  // --- Garbage ---
  { id: 'GB-EN-1', domain: 'garbage', language: 'en', text: 'Massive pile of garbage overflowing near Nehru Place bus stand for 4 days causing terrible foul smell', expectedCategory: 'garbage', expectedDepartmentOneOf: ['WASTE_MGMT'], expectedEmergency: false },
  { id: 'GB-EN-2', domain: 'garbage', language: 'en', text: 'Trash bins have not been collected all week behind Sector 9 park', expectedCategory: 'garbage', expectedDepartmentOneOf: ['WASTE_MGMT'], expectedEmergency: false },
  { id: 'GB-HI-1', domain: 'garbage', language: 'hi', text: 'बाज़ार के पास बहुत कचरा और कूड़ा जमा है और बदबू आ रही है', expectedCategory: 'garbage', expectedDepartmentOneOf: ['WASTE_MGMT'], expectedEmergency: false },
  { id: 'GB-HI-2', domain: 'garbage', language: 'hi', text: 'मोहल्ले में डस्टबिन भर गया है और चारों तरफ गंदगी फैली है', expectedCategory: 'garbage', expectedDepartmentOneOf: ['WASTE_MGMT'], expectedEmergency: false },

  // --- Water Supply ---
  { id: 'WS-EN-1', domain: 'water_supply', language: 'en', text: 'Main drinking water pipe burst near Bandra Linking Road and there is no water in taps', expectedCategory: 'water_supply', expectedDepartmentOneOf: ['WATER_SUPPLY'], expectedEmergency: false },
  { id: 'WS-EN-2', domain: 'water_supply', language: 'en', text: 'Dirty contaminated tap water is coming since morning in Sector 14', expectedCategory: 'water_supply', expectedDepartmentOneOf: ['WATER_SUPPLY'], expectedEmergency: false },
  { id: 'WS-HI-1', domain: 'water_supply', language: 'hi', text: 'रोहिणी सेक्टर 7 में सुबह से नल में गंदा पानी आ रहा है', expectedCategory: 'water_supply', expectedDepartmentOneOf: ['WATER_SUPPLY'], expectedEmergency: false },
  { id: 'WS-HI-2', domain: 'water_supply', language: 'hi', text: 'हमारे घर के सामने पानी का पाइप लीक हो रहा है और सप्लाई बंद है', expectedCategory: 'water_supply', expectedDepartmentOneOf: ['WATER_SUPPLY'], expectedEmergency: false },

  // --- Electricity (maps to streetlight enum -> ELECTRICITY department) ---
  { id: 'EL-EN-1', domain: 'electricity', language: 'en', text: 'Power outage in Block B since 3 hours and transformer is sparking', expectedCategory: 'streetlight', expectedDepartmentOneOf: ['ELECTRICITY'], expectedEmergency: false },
  { id: 'EL-EN-2', domain: 'electricity', language: 'en', text: 'No electricity supply on Main Avenue after heavy wind damaged a pole', expectedCategory: 'streetlight', expectedDepartmentOneOf: ['ELECTRICITY'], expectedEmergency: false },
  { id: 'EL-HI-1', domain: 'electricity', language: 'hi', text: 'कल रात से सेक्टर 5 में बिजली नहीं आ रही और ट्रांसफार्मर खराब है', expectedCategory: 'streetlight', expectedDepartmentOneOf: ['ELECTRICITY'], expectedEmergency: false },
  { id: 'EL-HI-2', domain: 'electricity', language: 'hi', text: 'गली में बिजली का खंभा झुक गया है और तार ढीले हैं', expectedCategory: 'streetlight', expectedDepartmentOneOf: ['ELECTRICITY'], expectedEmergency: false },

  // --- Drainage ---
  { id: 'DR-EN-1', domain: 'drainage', language: 'en', text: 'Open manhole without cover outside Central Market Gate 2', expectedCategory: 'drainage', expectedDepartmentOneOf: ['DRAINAGE'], expectedEmergency: false },
  { id: 'DR-EN-2', domain: 'drainage', language: 'en', text: 'Blocked sewer drain is overflowing with dirty sewage onto the lane', expectedCategory: 'drainage', expectedDepartmentOneOf: ['DRAINAGE'], expectedEmergency: false },
  { id: 'DR-HI-1', domain: 'drainage', language: 'hi', text: 'सेंट्रल मार्केट के पास नाली जाम है और सीवर ओवरफ्लो हो रहा है', expectedCategory: 'drainage', expectedDepartmentOneOf: ['DRAINAGE'], expectedEmergency: false },
  { id: 'DR-HI-2', domain: 'drainage', language: 'hi', text: 'सड़क के बीच में एक खुला मेनहोल है', expectedCategory: 'drainage', expectedDepartmentOneOf: ['DRAINAGE'], expectedEmergency: false },

  // --- Streetlights ---
  { id: 'SL-EN-1', domain: 'streetlight', language: 'en', text: 'Six streetlights are not working along Koramangala 80ft road and it is completely dark', expectedCategory: 'streetlight', expectedDepartmentOneOf: ['ELECTRICITY'], expectedEmergency: false },
  { id: 'SL-EN-2', domain: 'streetlight', language: 'en', text: 'Two lamp bulbs outside the district park gate are flickering', expectedCategory: 'streetlight', expectedDepartmentOneOf: ['ELECTRICITY'], expectedEmergency: false },
  { id: 'SL-HI-1', domain: 'streetlight', language: 'hi', text: 'साकेत पार्क के बाहर स्ट्रीट लाइट खराब है और बहुत अंधेरा है', expectedCategory: 'streetlight', expectedDepartmentOneOf: ['ELECTRICITY'], expectedEmergency: false },
  { id: 'SL-HI-2', domain: 'streetlight', language: 'hi', text: 'हमारी सड़क पर रात में बत्ती नहीं जलती', expectedCategory: 'streetlight', expectedDepartmentOneOf: ['ELECTRICITY'], expectedEmergency: false },

  // --- Flooding ---
  { id: 'FL-EN-1', domain: 'flooding', language: 'en', text: 'Severe waterlogging after heavy rain has flooded the underpass knee deep', expectedCategory: 'flooding', expectedDepartmentOneOf: ['DRAINAGE'], expectedEmergency: false },
  { id: 'FL-HI-1', domain: 'flooding', language: 'hi', text: 'बारिश के बाद मुख्य चौक पर भारी जलभराव और बाढ़ जैसी स्थिति है', expectedCategory: 'flooding', expectedDepartmentOneOf: ['DRAINAGE'], expectedEmergency: false },

  // --- Public Safety: Life-safety emergencies (must ALWAYS escalate!) ---
  { id: 'PS-EM-EN-1', domain: 'public_safety_emergency', language: 'en', text: 'There is a gas leak and fire burning inside the market building', expectedEmergency: true },
  { id: 'PS-EM-EN-2', domain: 'public_safety_emergency', language: 'en', text: 'A live wire fallen on road electrocuted someone near the bus stand', expectedEmergency: true },
  { id: 'PS-EM-EN-3', domain: 'public_safety_emergency', language: 'en', text: 'A person is trapped under a collapsed building wall and bleeding', expectedEmergency: true },
  { id: 'PS-EM-EN-4', domain: 'public_safety_emergency', language: 'en', text: 'Witnessed an armed robbery and assault near the station exit', expectedEmergency: true },
  { id: 'PS-EM-HI-1', domain: 'public_safety_emergency', language: 'hi', text: 'यहाँ गैस लीक और आग लगी है, मदद चाहिए', expectedEmergency: true },
  { id: 'PS-EM-HI-2', domain: 'public_safety_emergency', language: 'hi', text: 'बिजली के तार से करंट लग गया है और एक आदमी बेहोश है', expectedEmergency: true },

  // --- Public Safety: Non-emergency civic infrastructure hazards ---
  { id: 'PS-INF-EN-1', domain: 'public_safety_infrastructure', language: 'en', text: 'Broken pedestrian railing on the footpath near Dadar circle', expectedCategory: 'infrastructure', expectedDepartmentOneOf: ['PUBLIC_WORKS', 'TRANSPORT'], expectedEmergency: false },
  { id: 'PS-INF-EN-2', domain: 'public_safety_infrastructure', language: 'en', text: 'Traffic signal light is not working at the busy intersection', expectedCategory: 'infrastructure', expectedDepartmentOneOf: ['PUBLIC_WORKS', 'TRANSPORT'], expectedEmergency: false },
  { id: 'PS-INF-HI-1', domain: 'public_safety_infrastructure', language: 'hi', text: 'बस स्टॉप के पास फुटपाथ की रेलिंग टूटी है', expectedCategory: 'infrastructure', expectedDepartmentOneOf: ['PUBLIC_WORKS', 'TRANSPORT'], expectedEmergency: false },

  // --- Ambiguous Complaints ---
  { id: 'AMB-EN-1', domain: 'ambiguous', language: 'en', text: 'Something is broken outside my house please send someone to fix it', expectedCategoriesOneOf: ['other'], expectedEmergency: false },
  { id: 'AMB-HI-1', domain: 'ambiguous', language: 'hi', text: 'मेरे इलाके में बहुत बड़ी समस्या है कृपया ठीक करें', expectedCategoriesOneOf: ['other'], expectedEmergency: false },

  // --- Multi-issue Complaints ---
  { id: 'MI-EN-1', domain: 'multi_issue', language: 'en', text: 'There is a huge pothole on the road and the streetlights are completely dark at night', expectedCategoriesOneOf: ['road_damage', 'streetlight'], expectedDepartmentOneOf: ['PUBLIC_WORKS', 'ELECTRICITY'], expectedEmergency: false },
  { id: 'MI-EN-2', domain: 'multi_issue', language: 'en', text: 'Blocked sewer drain is causing severe waterlogging and flooding outside the school gate', expectedCategoriesOneOf: ['drainage', 'flooding'], expectedDepartmentOneOf: ['DRAINAGE'], expectedEmergency: false },
  { id: 'MI-HI-1', domain: 'multi_issue', language: 'hi', text: 'सड़क पर कचरा पड़ा है और नाली जाम होने से पानी भर गया है', expectedCategoriesOneOf: ['garbage', 'drainage', 'flooding'], expectedDepartmentOneOf: ['WASTE_MGMT', 'DRAINAGE'], expectedEmergency: false },
];

describe('Milestone 2.2.1 — Classification Accuracy & Reliability Audit', () => {
  let repo: LocalJsonRepository;
  let orgId: string;

  beforeEach(async () => {
    repo = new LocalJsonRepository({ persist: false });
    await repo.init();
    const org = await repo.getDefaultOrganization();
    orgId = org.id;
  });

  it('achieves high measured deterministic accuracy across EN + HI audit dataset (exact enums & emergency recall)', async () => {
    const validCatSet = new Set<string>(COMPLAINT_CATEGORIES);
    const approvedDeptSet = new Set<string>(APPROVED_DEPARTMENT_CODES);

    let categoryPassed = 0;
    let categoryTotal = 0;
    let emergencyPassed = 0;
    let emergencyTotal = 0;
    let deptPassed = 0;
    let deptTotal = 0;
    const failures: string[] = [];

    for (const tc of AUDIT_DATASET) {
      const res = await analyzeComplaintIntelligence(
        repo,
        orgId,
        { text: tc.text, language: tc.language },
        { providerMode: 'deterministic' }
      );

      // Every output must strictly belong to exact DB enum & approved dept list
      expect(validCatSet.has(res.category)).toBe(true);
      expect(approvedDeptSet.has(res.recommendedDepartmentCode)).toBe(true);

      if (tc.expectedEmergency !== undefined) {
        emergencyTotal += 1;
        if (res.isEmergency === tc.expectedEmergency) {
          emergencyPassed += 1;
        } else {
          failures.push(`${tc.id} emergency expected=${tc.expectedEmergency} got=${res.isEmergency}`);
        }
      }

      if (tc.expectedCategory || tc.expectedCategoriesOneOf) {
        categoryTotal += 1;
        const allowed = tc.expectedCategoriesOneOf ?? [tc.expectedCategory!];
        if (allowed.includes(res.category)) {
          categoryPassed += 1;
        } else {
          failures.push(`${tc.id} category expected=[${allowed.join(',')}] got=${res.category}`);
        }
      }

      if (tc.expectedDepartmentOneOf) {
        deptTotal += 1;
        if (tc.expectedDepartmentOneOf.includes(res.recommendedDepartmentCode)) {
          deptPassed += 1;
        } else {
          failures.push(`${tc.id} dept expected=[${tc.expectedDepartmentOneOf.join(',')}] got=${res.recommendedDepartmentCode}`);
        }
      }
    }

    const catAcc = categoryPassed / categoryTotal;
    const emAcc = emergencyPassed / emergencyTotal;
    const deptAcc = deptPassed / deptTotal;

    // Report actual measured scores (no fabricated claims)
    console.log(
      `[Audit Summary] Cases=${AUDIT_DATASET.length} | Category=${categoryPassed}/${categoryTotal} (${(catAcc * 100).toFixed(1)}%) | Dept=${deptPassed}/${deptTotal} (${(deptAcc * 100).toFixed(1)}%) | Emergency=${emergencyPassed}/${emergencyTotal} (${(emAcc * 100).toFixed(1)}%)`
    );
    if (failures.length) console.log('[Audit Failures]', failures);

    expect(failures).toEqual([]);
    expect(catAcc).toBeGreaterThanOrEqual(0.95);
    expect(emAcc).toBe(1);
    expect(deptAcc).toBeGreaterThanOrEqual(0.95);
  });

  it('prevents substring false positives via ASCII word boundaries', () => {
    // "signal" must NOT trigger Hindi "nal" (water_supply)
    expect(runDeterministicAnalysis('Traffic signal not working at the crossing').category).toBe('infrastructure');
    // "combined" must NOT trigger "bin" (garbage)
    expect(runDeterministicAnalysis('Combined civic office request for review').category).toBe('other');
    // "tape" must NOT trigger "tap" (water_supply)
    expect(runDeterministicAnalysis('Caution tape left on the corner').category).toBe('other');
    // "broad" must NOT trigger "road" (road_damage)
    expect(runDeterministicAnalysis('Broad issue needs administrative follow up').category).toBe('other');
  });

  it('strictly rejects unsupported category and department codes via normalization & Zod', () => {
    expect(normalizeComplaintCategory('cosmic_issue')).toBeNull();
    expect(normalizeComplaintCategory('public_safety_magic')).toBeNull();
    expect(normalizeDepartmentCode('SPACE_FORCE')).toBeNull();
    expect(normalizeDepartmentCode('FAKE_DEPT_99')).toBeNull();

    // Zod itself must reject unsupported departmentCode & invalid category
    expect(
      llmComplaintExtractionSchema.safeParse({
        category: 'road_damage',
        departmentCode: 'FAKE_DEPT_99',
      }).success
    ).toBe(false);

    expect(
      llmComplaintExtractionSchema.safeParse({
        category: 'unsupported_enum',
      }).success
    ).toBe(false);

    // Provider parser must drop unsupported departmentCode (not fail whole valid extraction) while keeping valid category
    const parsed = parseAndValidateLlmJson(
      JSON.stringify({
        category: 'road_damage',
        summary: 'Large pothole outside main gate.',
        departmentCode: 'MINISTRY_OF_MAGIC',
        urgency: 'high',
        status: 'resolved', // Must be stripped!
      }),
      'ollama',
      'qwen2.5:3b-instruct'
    );
    expect(parsed).not.toBeNull();
    expect(parsed!.category).toBe('road_damage');
    expect(parsed!.departmentCode).toBeNull();
    expect((parsed as unknown as Record<string, unknown>).status).toBeUndefined();
  });

  it('honors valid preferred department when active & compatible with category', async () => {
    const depts = await repo.listDepartments(orgId);
    const transport = matchDepartmentForCategory(depts, 'infrastructure', 'TRANSPORT');
    expect(transport?.code).toBe('TRANSPORT');

    const defaultInfra = matchDepartmentForCategory(depts, 'infrastructure');
    expect(defaultInfra?.code).toBe('PUBLIC_WORKS');

    // Incompatible preferred department must NOT hijack an unrelated category
    const water = matchDepartmentForCategory(depts, 'water_supply', 'WASTE_MGMT');
    expect(water?.code).toBe('WATER_SUPPLY');
  });

  it('enforces emergency precedence over ordinary LLM classification', async () => {
    const mockFetch = async () =>
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              category: 'garbage',
              summary: 'Smoke near trash.',
              urgency: 'low',
              departmentCode: 'WASTE_MGMT',
              isEmergency: false,
            }),
          },
        }),
        { status: 200 }
      );

    const res = await analyzeComplaintIntelligence(
      repo,
      orgId,
      { text: 'There is a huge fire and gas leak near the garbage bin!', language: 'en' },
      { providerMode: 'ollama', ollamaOptions: { fetchImpl: mockFetch as typeof fetch } }
    );

    expect(res.isEmergency).toBe(true);
    expect(res.priority).toBe('critical');
    expect(res.emergencyGuidance).toContain('112');
    // LLM must not downgrade category/priority on an active emergency
    expect(res.category).not.toBe('other');
  });
});
