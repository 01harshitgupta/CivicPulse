import {
  ALLOWED_STATUS_TRANSITIONS,
  AI_FORBIDDEN_STATUSES,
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
