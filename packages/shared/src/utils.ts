import {
  ALLOWED_STATUS_TRANSITIONS,
  AI_FORBIDDEN_STATUSES,
  APPROVED_DEPARTMENT_CODES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  type ApprovedDepartmentCode,
  type ComplaintCategory,
  type ComplaintPriority,
  type ComplaintStatus,
} from './constants.js';

export function canTransitionStatus(from: ComplaintStatus, to: ComplaintStatus): boolean {
  if (from === to) return true;
  return ALLOWED_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isAiAllowedStatus(status: ComplaintStatus): boolean {
  return !AI_FORBIDDEN_STATUSES.includes(status);
}

/**
 * Masks a phone number for privacy while preserving minimal identification.
 * Example: "+919876543210" -> "+91 ••••• 3210"
 */
export function maskPhoneNumber(raw: string | null | undefined): string {
  if (!raw) return 'Anonymous Caller';
  const cleaned = raw.trim();
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  const last4 = digits.slice(-4);
  const prefix = cleaned.startsWith('+') ? `+${digits.slice(0, Math.min(2, digits.length - 4))} ` : '';
  return `${prefix}••••• ${last4}`;
}

export function formatTicketId(sequenceNum: number, year = new Date().getFullYear(), cityCode = 'IN'): string {
  const padded = String(sequenceNum).padStart(5, '0');
  return `CP-${cityCode.toUpperCase().slice(0, 3)}-${year}-${padded}`;
}

/**
 * Extracts a CivicPulse ticket ID from natural spoken/typed text (e.g., "CP-DEL-2026-00012" or "CP IN 2026 00004").
 */
export function extractTicketIdFromText(text: string): string | null {
  const normalized = text.toUpperCase().replace(/\s+/g, '-');
  const strict = normalized.match(/CP-[A-Z]{2,3}-\d{4}-\d{4,6}/);
  if (strict) return strict[0];

  const spaced = text.toUpperCase().match(/\bCP[\s-]*([A-Z]{2,3})[\s-]*(\d{4})[\s-]*(\d{3,6})\b/);
  if (spaced) {
    return `CP-${spaced[1]}-${spaced[2]}-${spaced[3].padStart(5, '0')}`;
  }
  return null;
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'on', 'in', 'a', 'an', 'and', 'or', 'of', 'to', 'for', 'near',
  'there', 'has', 'have', 'been', 'very', 'from', 'with', 'this', 'that', 'it', 'by',
  'mein', 'hai', 'aur', 'par', 'ke', 'ki', 'ka', 'se', 'ko', 'ek', 'bahut', 'है', 'में',
  'के', 'की', 'का', 'पर', 'से', 'और', 'को', 'एक', 'पास',
]);

export function tokenizeForSimilarity(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return new Set(tokens);
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function detectScriptLanguage(text: string): 'hi' | 'en' {
  // Devanagari Unicode block
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  // Common Hinglish tokens
  const hinglishHits = [
    'namaste', 'gaddha', 'sadak', 'paani', 'pani', 'kachra', 'naali', 'nali',
    'batti', 'bijli', 'bahut', 'mere', 'hamare', 'paas', 'nahi', 'hai', 'complaint',
    'mera', 'meri', 'shikayat', 'kya', 'status', 'batao', 'bataiye', 'haan', 'ji',
  ];
  const lower = text.toLowerCase();
  let score = 0;
  for (const token of hinglishHits) {
    if (token === 'complaint') continue;
    const regex = new RegExp(`\\b${token}\\b`, 'i');
    if (regex.test(lower)) score++;
  }
  return score >= 2 ? 'hi' : 'en';
}

export function sanitizeText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

const VALID_CATEGORY_SET = new Set<string>(COMPLAINT_CATEGORIES);
const VALID_PRIORITY_SET = new Set<string>(COMPLAINT_PRIORITIES);

const CATEGORY_ALIAS_MAP: Record<string, ComplaintCategory> = {
  road: 'road_damage',
  roads: 'road_damage',
  pothole: 'road_damage',
  potholes: 'road_damage',
  road_issue: 'road_damage',
  road_repair: 'road_damage',
  asphalt: 'road_damage',
  highway: 'road_damage',
  sadak: 'road_damage',
  gaddha: 'road_damage',
  trash: 'garbage',
  waste: 'garbage',
  litter: 'garbage',
  rubbish: 'garbage',
  sanitation: 'garbage',
  garbage_collection: 'garbage',
  solid_waste: 'garbage',
  kachra: 'garbage',
  water: 'water_supply',
  water_leak: 'water_supply',
  water_issue: 'water_supply',
  pipe_burst: 'water_supply',
  no_water: 'water_supply',
  drinking_water: 'water_supply',
  contaminated_water: 'water_supply',
  paani: 'water_supply',
  pani: 'water_supply',
  street_light: 'streetlight',
  street_lights: 'streetlight',
  streetlights: 'streetlight',
  lighting: 'streetlight',
  electricity: 'streetlight',
  power: 'streetlight',
  lamp: 'streetlight',
  electric: 'streetlight',
  bijli: 'streetlight',
  drain: 'drainage',
  drains: 'drainage',
  sewer: 'drainage',
  sewage: 'drainage',
  manhole: 'drainage',
  gutter: 'drainage',
  drainage_and_sanitation: 'drainage',
  nali: 'drainage',
  naali: 'drainage',
  flood: 'flooding',
  waterlogging: 'flooding',
  water_logging: 'flooding',
  inundation: 'flooding',
  baadh: 'flooding',
  public_infrastructure: 'infrastructure',
  public_infrastructure_damage: 'infrastructure',
  footpath: 'infrastructure',
  sidewalk: 'infrastructure',
  bridge: 'infrastructure',
  traffic_signal: 'infrastructure',
  bus_stop: 'infrastructure',
  park: 'infrastructure',
  misc: 'other',
  miscellaneous: 'other',
  general: 'other',
  unknown: 'other',
};

/**
 * Normalizes any raw LLM category label into the exact PostgreSQL complaint_category enum.
 * Returns null if the value is empty or unmappable (never emits an invalid enum).
 */
export function normalizeComplaintCategory(raw: unknown): ComplaintCategory | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[\s&/-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (!cleaned) return null;
  if (VALID_CATEGORY_SET.has(cleaned)) return cleaned as ComplaintCategory;
  if (CATEGORY_ALIAS_MAP[cleaned]) return CATEGORY_ALIAS_MAP[cleaned];

  // Substring fallback for verbose LLM labels like "road_damage_and_potholes" or "broken_streetlight"
  if (/pothole|road|asphalt|sadak|gaddha/.test(cleaned)) return 'road_damage';
  if (/garbage|trash|waste|litter|kachra|kuda/.test(cleaned)) return 'garbage';
  if (/water_supply|pipe|tap|drinking_water|paani|pani/.test(cleaned)) return 'water_supply';
  if (/street_?light|lamp|bijli|electricity|lighting/.test(cleaned)) return 'streetlight';
  if (/drain|sewer|sewage|manhole|gutter|naali|nali/.test(cleaned)) return 'drainage';
  if (/flood|waterlog|submerg|baadh/.test(cleaned)) return 'flooding';
  if (/infra|footpath|sidewalk|bridge|bus_stop|signal|park/.test(cleaned)) return 'infrastructure';
  if (/other|general|misc|unknown/.test(cleaned)) return 'other';

  return null;
}

const PRIORITY_ALIAS_MAP: Record<string, ComplaintPriority> = {
  minor: 'low',
  normal: 'medium',
  moderate: 'medium',
  urgent: 'high',
  important: 'high',
  severe: 'critical',
  emergency: 'critical',
  extreme: 'critical',
  p0: 'critical',
  p1: 'high',
  p2: 'medium',
  p3: 'low',
};

/**
 * Normalizes any raw LLM urgency/priority label into the exact complaint_priority enum.
 */
export function normalizeComplaintPriority(raw: unknown): ComplaintPriority | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (VALID_PRIORITY_SET.has(cleaned)) return cleaned as ComplaintPriority;
  return PRIORITY_ALIAS_MAP[cleaned] ?? null;
}

const DEPARTMENT_ALIAS_MAP: Record<string, string> = {
  PWD: 'PUBLIC_WORKS',
  PUBLIC_WORKS: 'PUBLIC_WORKS',
  ROADS: 'PUBLIC_WORKS',
  WASTE: 'WASTE_MGMT',
  WASTE_MGMT: 'WASTE_MGMT',
  WASTE_MANAGEMENT: 'WASTE_MGMT',
  SANITATION: 'WASTE_MGMT',
  WATER: 'WATER_SUPPLY',
  WATER_SUPPLY: 'WATER_SUPPLY',
  ELECTRIC: 'ELECTRICITY',
  ELECTRICITY: 'ELECTRICITY',
  LIGHTING: 'ELECTRICITY',
  POWER: 'ELECTRICITY',
  DRAIN: 'DRAINAGE',
  DRAINAGE: 'DRAINAGE',
  DRAINAGE_SANITATION: 'DRAINAGE',
  DRAINAGE_AND_SANITATION: 'DRAINAGE',
  SEWER: 'DRAINAGE',
  TRANSPORT: 'TRANSPORT',
  TRANSPORTATION: 'TRANSPORT',
};

const APPROVED_DEPT_SET = new Set<string>(APPROVED_DEPARTMENT_CODES);

export function normalizeDepartmentCode(raw: unknown): ApprovedDepartmentCode | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[\s&/-]+/g, '_')
    .replace(/[^A-Z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (!cleaned) return null;
  if (DEPARTMENT_ALIAS_MAP[cleaned]) {
    const mapped = DEPARTMENT_ALIAS_MAP[cleaned];
    return APPROVED_DEPT_SET.has(mapped) ? (mapped as ApprovedDepartmentCode) : null;
  }
  return APPROVED_DEPT_SET.has(cleaned) ? (cleaned as ApprovedDepartmentCode) : null;
}
