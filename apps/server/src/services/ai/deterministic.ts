import {
  CATEGORY_META,
  COMPLAINT_CATEGORIES,
  EMERGENCY_KEYWORDS,
  PRIORITY_META,
  REGIONAL_EMERGENCY_NUMBERS,
  URGENCY_RULES,
  type Complaint,
  type ComplaintCategory,
  type ComplaintPriority,
  type Department,
  type SupportedLanguage,
  haversineDistanceMeters,
  jaccardSimilarity,
  tokenizeForSimilarity,
} from '@civicpulse/shared';

export interface DeterministicClassification {
  category: ComplaintCategory;
  confidence: number;
  priority: ComplaintPriority;
  urgencyReason: string;
  isEmergency: boolean;
  emergencyGuidance: string | null;
  extractedLocation: string | null;
  extractedLandmark: string | null;
  title: string;
  summary: string;
  recommendedDepartmentCode: string;
}

const ASCII_WORD_RE = /^[\x00-\x7F]+$/;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Matches ASCII/Latin keywords using word boundaries so e.g. "nal" does not match "signal"
 * and "bin" does not match "combined", while preserving substring matching for Devanagari
 * scripts where JavaScript \b boundaries do not apply reliably.
 */
function matchesKeyword(lowerText: string, keyword: string): boolean {
  const kw = keyword.toLowerCase();
  if (!kw) return false;
  if (ASCII_WORD_RE.test(kw)) {
    const pattern = new RegExp(`\\b${escapeRegex(kw)}\\b`, 'i');
    if (pattern.test(lowerText)) return true;
    // Allow simple plural or verb suffix for single words >= 4 chars (e.g. pothole -> potholes, flood -> flooded)
    if (!kw.includes(' ') && kw.length >= 4) {
      return new RegExp(`\\b${escapeRegex(kw)}(?:s|es|ed|ing)\\b`, 'i').test(lowerText);
    }
    return false;
  }
  // Short Devanagari single words (e.g. "जल", "नल", "आग") need token boundaries
  // so "जल" (water) does not match "जलती" (lit/glowing) in "बत्ती नहीं जलती".
  if (!kw.includes(' ') && kw.length <= 2) {
    return new RegExp(`(?:^|[\\s,।.!?;:\\-()"'])${escapeRegex(kw)}(?:$|[\\s,।.!?;:\\-()"'])`).test(lowerText);
  }
  return lowerText.includes(kw);
}

export function detectEmergency(
  text: string,
  language: SupportedLanguage,
  countryCode = 'IN',
  customEmergencyNumber?: string
): { isEmergency: boolean; matchedKeyword: string | null; guidance: string | null } {
  const lower = text.toLowerCase();
  const allKeywords = [...EMERGENCY_KEYWORDS.en, ...EMERGENCY_KEYWORDS.hi];
  for (const kw of allKeywords) {
    if (matchesKeyword(lower, kw)) {
      const info = REGIONAL_EMERGENCY_NUMBERS[countryCode.toUpperCase()] ?? REGIONAL_EMERGENCY_NUMBERS.IN;
      const number = customEmergencyNumber || info.general;
      const guidance =
        language === 'hi'
          ? `यह एक आपातकालीन स्थिति लग रही है। कृपया तुरंत ${number} पर कॉल करें या नज़दीकी आपातकालीन सेवाओं से संपर्क करें। CivicPulse पुलिस, दमकल या एम्बुलेंस नहीं भेज सकता।`
          : `This sounds like a potential emergency. Please hang up and call ${number} immediately for emergency services. CivicPulse cannot dispatch police, fire, or ambulance help.`;
      return { isEmergency: true, matchedKeyword: kw, guidance };
    }
  }
  return { isEmergency: false, matchedKeyword: null, guidance: null };
}

const GENERIC_LOCATION_KEYWORDS = new Set(['road', 'सड़क', 'रोड', 'sadak', 'street']);

export function classifyCategory(text: string): { category: ComplaintCategory; confidence: number } {
  const lower = text.toLowerCase();
  let bestCategory: ComplaintCategory = 'other';
  let bestScore = 0;

  for (const cat of COMPLAINT_CATEGORIES) {
    if (cat === 'other') continue;
    const meta = CATEGORY_META[cat];
    let score = 0;
    for (const kw of meta.keywordsEn) {
      if (matchesKeyword(lower, kw)) {
        if (GENERIC_LOCATION_KEYWORDS.has(kw.toLowerCase())) score += 0.8;
        else score += kw.includes(' ') ? 2.5 : 1.5;
      }
    }
    for (const kw of meta.keywordsHi) {
      if (matchesKeyword(lower, kw)) {
        if (GENERIC_LOCATION_KEYWORDS.has(kw.toLowerCase())) score += 0.8;
        else score += kw.includes(' ') ? 2.5 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat;
    }
  }

  if (bestScore === 0) {
    return { category: 'other', confidence: 0.45 };
  }
  const confidence = Math.min(0.97, Number((0.68 + bestScore * 0.08).toFixed(2)));
  return { category: bestCategory, confidence };
}

export function scoreUrgency(
  text: string,
  category: ComplaintCategory,
  isEmergency: boolean
): { priority: ComplaintPriority; reason: string } {
  if (isEmergency) {
    return {
      priority: 'critical',
      reason: 'Life-safety emergency keyword detected; caller must be directed to emergency services.',
    };
  }
  const lower = text.toLowerCase();

  for (const kw of URGENCY_RULES.critical) {
    if (lower.includes(kw.toLowerCase())) {
      return {
        priority: 'critical',
        reason: `Critical hazard indicator detected: "${kw}".`,
      };
    }
  }
  for (const kw of URGENCY_RULES.high) {
    if (lower.includes(kw.toLowerCase())) {
      return {
        priority: 'high',
        reason: `High-urgency indicator detected: "${kw}".`,
      };
    }
  }
  if (category === 'flooding' || category === 'water_supply') {
    return {
      priority: 'high',
      reason: `Essential service/safety category (${CATEGORY_META[category].label}) defaults to high urgency.`,
    };
  }
  for (const kw of URGENCY_RULES.medium) {
    if (lower.includes(kw.toLowerCase())) {
      return {
        priority: 'medium',
        reason: `Standard civic disruption keyword detected: "${kw}".`,
      };
    }
  }
  return {
    priority: 'low',
    reason: 'No urgent hazard keywords matched; triaged as low priority pending review.',
  };
}

export function extractLocationAndLandmark(text: string): {
  location: string | null;
  landmark: string | null;
} {
  let landmark: string | null = null;
  let location: string | null = null;

  // Match landmark phrases (English)
  const landmarkMatch = text.match(
    /\b(?:near|opposite|outside|behind|next to|beside|in front of|at gate)\s+([^.,;!?]{3,60})/i
  );
  if (landmarkMatch?.[1]) {
    landmark = landmarkMatch[1].trim();
  }

  // Match explicit street/area phrases (English)
  const locMatch = text.match(
    /\b(?:on|at|in|from|along)\s+([A-Z0-9][A-Za-z0-9\s,'-]{2,70}(?:Road|Rd|Street|St|Avenue|Ave|Marg|Lane|Sector\s*\d+|Block\s*[A-Z0-9]+|Circle|Chowk|Market|Colony|Nagar|Puram|Vihar|Layout|Cross|Main|Station|Metro|Park|Bridge)?)/i
  );
  if (locMatch?.[1]) {
    const candidate = locMatch[1].replace(/\s+(?:since|for|and|causing|is|are|has|have).*$/i, '').trim();
    if (candidate.length >= 4 && !/^(my|the|our|a|an|this|that)\s+area$/i.test(candidate)) {
      location = candidate;
    }
  }

  // Hindi pattern: "<place> के पास" or "<place> में"
  if (!landmark) {
    const hiLandmark = text.match(/([^\s,।]+(?:\s+[^\s,।]+){0,3})\s+के\s+पास/);
    if (hiLandmark?.[1]) {
      landmark = hiLandmark[1].trim();
    }
  }
  if (!location) {
    const hiLoc = text.match(/([^\s,।]+(?:\s+[^\s,।]+){0,3})\s+(?:में|पर|रोड)/);
    if (hiLoc?.[1] && hiLoc[1].length >= 3) {
      location = hiLoc[1].trim();
    }
  }

  if (!location && landmark) {
    location = landmark;
  }

  return { location, landmark };
}

export function generateTitleAndSummary(
  text: string,
  category: ComplaintCategory,
  locationText: string | null,
  language: SupportedLanguage
): { title: string; summary: string } {
  const catLabel = CATEGORY_META[category].label;
  const clean = text.replace(/\s+/g, ' ').trim();
  const shortLoc = locationText ? locationText.slice(0, 50) : null;
  const title = shortLoc
    ? `${catLabel} near ${shortLoc}`
    : clean.length > 72
      ? `${clean.slice(0, 69)}...`
      : clean;

  const langNote = language === 'hi' ? 'Hindi report: ' : '';
  const locPart = shortLoc ? ` Reported location: ${shortLoc}.` : '';
  const snippet = clean.length > 180 ? `${clean.slice(0, 177)}...` : clean;
  const summary = `${langNote}${catLabel} — ${snippet}${locPart}`;

  return { title, summary };
}

export function runDeterministicAnalysis(
  text: string,
  options?: {
    locationText?: string;
    language?: SupportedLanguage;
    countryCode?: string;
    emergencyNumber?: string;
  }
): DeterministicClassification {
  const language = options?.language ?? 'en';
  const emergency = detectEmergency(text, language, options?.countryCode, options?.emergencyNumber);
  const { category, confidence } = classifyCategory(text);
  const urgency = scoreUrgency(text, category, emergency.isEmergency);
  const extracted = extractLocationAndLandmark(text);
  const effectiveLocation = options?.locationText || extracted.location;
  const { title, summary } = generateTitleAndSummary(text, category, effectiveLocation, language);

  return {
    category,
    confidence,
    priority: urgency.priority,
    urgencyReason: urgency.reason,
    isEmergency: emergency.isEmergency,
    emergencyGuidance: emergency.guidance,
    extractedLocation: extracted.location,
    extractedLandmark: extracted.landmark,
    title,
    summary,
    recommendedDepartmentCode: CATEGORY_META[category].defaultDepartmentCode,
  };
}

export interface DuplicateCandidate {
  id: string;
  ticketId: string;
  title: string;
  locationText: string;
  category: ComplaintCategory;
  status: Complaint['status'];
  similarityScore: number;
  distanceMeters: number | null;
  reason: string;
}

export function findPossibleDuplicates(
  input: {
    description: string;
    category: ComplaintCategory;
    locationText?: string;
    latitude?: number | null;
    longitude?: number | null;
  },
  existingComplaints: Complaint[],
  limit = 5
): DuplicateCandidate[] {
  const queryTokens = tokenizeForSimilarity(`${input.description} ${input.locationText ?? ''}`);
  const locTokens = tokenizeForSimilarity(input.locationText ?? '');

  const candidates: DuplicateCandidate[] = [];

  for (const c of existingComplaints) {
    if (c.status === 'rejected') continue;

    const existingTokens = tokenizeForSimilarity(`${c.title} ${c.description} ${c.locationText} ${c.landmark ?? ''}`);
    const existingLocTokens = tokenizeForSimilarity(`${c.locationText} ${c.landmark ?? ''}`);

    const textSim = jaccardSimilarity(queryTokens, existingTokens);
    const locSim = locTokens.size > 0 ? jaccardSimilarity(locTokens, existingLocTokens) : 0;

    let distanceMeters: number | null = null;
    let geoBoost = 0;
    if (
      input.latitude != null &&
      input.longitude != null &&
      c.latitude != null &&
      c.longitude != null
    ) {
      distanceMeters = haversineDistanceMeters(input.latitude, input.longitude, c.latitude, c.longitude);
      if (distanceMeters <= 300) geoBoost = 0.45;
      else if (distanceMeters <= 1000) geoBoost = 0.25;
      else if (distanceMeters <= 2000) geoBoost = 0.1;
    }

    const catBoost = c.category === input.category ? 0.25 : 0;
    const score = Math.min(0.99, Number((textSim * 0.45 + locSim * 0.35 + catBoost + geoBoost).toFixed(2)));

    if (score >= 0.34 && (c.category === input.category || locSim >= 0.35 || (distanceMeters !== null && distanceMeters <= 500))) {
      const reasons: string[] = [];
      if (c.category === input.category) reasons.push('same category');
      if (locSim >= 0.3) reasons.push('matching location terms');
      if (distanceMeters !== null && distanceMeters <= 1000) reasons.push(`${distanceMeters}m away`);
      if (textSim >= 0.2) reasons.push('similar description');

      candidates.push({
        id: c.id,
        ticketId: c.ticketId,
        title: c.title,
        locationText: c.locationText,
        category: c.category,
        status: c.status,
        similarityScore: score,
        distanceMeters,
        reason: reasons.join(', ') || 'overlapping civic report',
      });
    }
  }

  return candidates.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, limit);
}

export function computeGeographicClusters(
  complaints: Complaint[],
  organizationId: string,
  radiusMeters = 1000
): Array<{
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
}> {
  const geoComplaints = complaints.filter(
    (c) => c.latitude !== null && c.longitude !== null && c.status !== 'rejected'
  );
  const visited = new Set<string>();
  const clusters: Array<{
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
  }> = [];

  for (const seed of geoComplaints) {
    if (visited.has(seed.id)) continue;
    const members: Complaint[] = [seed];
    visited.add(seed.id);

    for (const other of geoComplaints) {
      if (visited.has(other.id)) continue;
      if (other.category !== seed.category) continue;
      const dist = haversineDistanceMeters(
        seed.latitude!,
        seed.longitude!,
        other.latitude!,
        other.longitude!
      );
      if (dist <= radiusMeters) {
        members.push(other);
        visited.add(other.id);
      }
    }

    if (members.length >= 2) {
      const avgLat = members.reduce((s, m) => s + m.latitude!, 0) / members.length;
      const avgLon = members.reduce((s, m) => s + m.longitude!, 0) / members.length;
      const maxPriority = members.reduce<ComplaintPriority>((acc, m) => {
        return PRIORITY_META[m.priority].rank > PRIORITY_META[acc].rank ? m.priority : acc;
      }, 'low');
      const shortArea = seed.locationText.split(',')[0].trim();
      clusters.push({
        organizationId,
        cityId: seed.cityId,
        label: `${shortArea} — ${CATEGORY_META[seed.category].label} Cluster`,
        category: seed.category,
        centerLatitude: Number(avgLat.toFixed(5)),
        centerLongitude: Number(avgLon.toFixed(5)),
        radiusMeters,
        complaintCount: members.length,
        severity: maxPriority,
        isDemo: members.every((m) => m.isDemo),
      });
    }
  }

  return clusters.sort((a, b) => b.complaintCount - a.complaintCount);
}

export function matchDepartmentForCategory(
  departments: Department[],
  category: ComplaintCategory,
  preferredCode?: string
): Department | null {
  const active = departments.filter((d) => d.isActive);
  if (preferredCode) {
    const upper = preferredCode.toUpperCase();
    // Prefer an explicitly requested department only if it is active AND handles this category
    const preferredMatchingCat = active.find(
      (d) => d.code.toUpperCase() === upper && d.categories.includes(category)
    );
    if (preferredMatchingCat) return preferredMatchingCat;
  }

  // Next, use the canonical default department for the category if active and compatible
  const defaultCode = CATEGORY_META[category].defaultDepartmentCode.toUpperCase();
  const byDefault = active.find(
    (d) => d.code.toUpperCase() === defaultCode && d.categories.includes(category)
  );
  if (byDefault) return byDefault;

  // Otherwise any active department configured to handle this category
  const byCategory = active.find((d) => d.categories.includes(category));
  if (byCategory) return byCategory;

  if (preferredCode) {
    const byCode = active.find((d) => d.code.toUpperCase() === preferredCode.toUpperCase());
    if (byCode) return byCode;
  }
  return active[0] ?? null;
}
