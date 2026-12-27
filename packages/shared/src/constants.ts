export const COMPLAINT_CATEGORIES = [
  'road_damage',
  'garbage',
  'water_supply',
  'streetlight',
  'drainage',
  'flooding',
  'infrastructure',
  'other',
] as const;

export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const COMPLAINT_STATUSES = [
  'reported',
  'under_review',
  'assigned',
  'in_progress',
  'resolved',
  'rejected',
] as const;

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const COMPLAINT_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;

export type ComplaintPriority = (typeof COMPLAINT_PRIORITIES)[number];

export const COMPLAINT_SOURCES = [
  'voice_twilio',
  'voice_simulator',
  'web_admin',
  'web_portal',
] as const;

export type ComplaintSource = (typeof COMPLAINT_SOURCES)[number];

export const USER_ROLES = ['super_admin', 'org_admin', 'operator', 'viewer'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const SUPPORTED_LANGUAGES = ['en', 'hi'] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export interface CategoryMeta {
  key: ComplaintCategory;
  label: string;
  labelHi: string;
  color: string;
  bgClass: string;
  defaultDepartmentCode: string;
  keywordsEn: string[];
  keywordsHi: string[];
}

export const CATEGORY_META: Record<ComplaintCategory, CategoryMeta> = {
  road_damage: {
    key: 'road_damage',
    label: 'Road Damage & Potholes',
    labelHi: 'सड़क क्षति और गड्ढे',
    color: '#f59e0b',
    bgClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    defaultDepartmentCode: 'PUBLIC_WORKS',
    keywordsEn: ['pothole', 'road', 'crack', 'asphalt', 'highway', 'street broken', 'pavement', 'bridge', 'bump', 'cave in', 'sinkhole'],
    keywordsHi: ['गड्ढा', 'गड्ढे', 'सड़क', 'रोड', 'टूटी', 'दरार', 'पुल', 'sadak', 'gaddha', 'gaddhe', 'tuti'],
  },
  garbage: {
    key: 'garbage',
    label: 'Garbage Accumulation',
    labelHi: 'कचरा जमाव',
    color: '#84cc16',
    bgClass: 'bg-lime-500/15 text-lime-300 border-lime-500/30',
    defaultDepartmentCode: 'WASTE_MGMT',
    keywordsEn: ['garbage', 'trash', 'waste', 'dump', 'litter', 'rubbish', 'smell', 'bin', 'sanitation', 'collection', 'filth', 'dead animal'],
    keywordsHi: ['कचरा', 'कूड़ा', 'गंदगी', 'बदबू', 'डस्टबिन', 'kachra', 'kuda', 'gandagi', 'badbu', 'safai'],
  },
  water_supply: {
    key: 'water_supply',
    label: 'Water Supply Disruption',
    labelHi: 'जल आपूर्ति बाधा',
    color: '#06b6d4',
    bgClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    defaultDepartmentCode: 'WATER_SUPPLY',
    keywordsEn: ['water', 'pipe', 'leak', 'no water', 'tap', 'dirty water', 'contaminated', 'supply', 'burst', 'pressure', 'tanker'],
    keywordsHi: ['पानी', 'जल', 'पाइप', 'लीक', 'नल', 'गंदा पानी', 'paani', 'pani', 'jal', 'pipe', 'leak', 'nal'],
  },
  streetlight: {
    key: 'streetlight',
    label: 'Broken Streetlights',
    labelHi: 'खराब स्ट्रीट लाइट',
    color: '#a855f7',
    bgClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    defaultDepartmentCode: 'ELECTRICITY',
    keywordsEn: ['streetlight', 'street light', 'lamp', 'bulb', 'dark', 'pole', 'electric', 'electricity', 'power', 'wire', 'sparking', 'transformer'],
    keywordsHi: ['लाइट', 'बत्ती', 'खंभा', 'अंधेरा', 'बिजली', 'तार', 'स्ट्रीट लाइट', 'light', 'batti', 'khamba', 'andhera', 'bijli', 'taar'],
  },
  drainage: {
    key: 'drainage',
    label: 'Drainage Problems',
    labelHi: 'नाली और सीवर समस्या',
    color: '#14b8a6',
    bgClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    defaultDepartmentCode: 'DRAINAGE',
    keywordsEn: ['drain', 'drainage', 'sewer', 'sewage', 'manhole', 'gutter', 'clogged', 'blocked drain', 'overflow', 'stagnant'],
    keywordsHi: ['नाली', 'सीवर', 'मेनहोल', 'जाम', 'ओवरफ्लो', 'गटर', 'naali', 'nali', 'sewer', 'manhole', 'jaam'],
  },
  flooding: {
    key: 'flooding',
    label: 'Flooding & Waterlogging',
    labelHi: 'बाढ़ और जलभराव',
    color: '#3b82f6',
    bgClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    defaultDepartmentCode: 'DRAINAGE',
    keywordsEn: ['flood', 'flooding', 'waterlogging', 'submerged', 'inundated', 'knee deep', 'waist deep', 'heavy rain', 'stormwater'],
    keywordsHi: ['बाढ़', 'जलभराव', 'पानी भर', 'डूब', 'बारिश', 'baadh', 'jalbharaav', 'paani bhar', 'doob'],
  },
  infrastructure: {
    key: 'infrastructure',
    label: 'Public Infrastructure Damage',
    labelHi: 'सार्वजनिक ढांचा क्षति',
    color: '#f43f5e',
    bgClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    defaultDepartmentCode: 'PUBLIC_WORKS',
    keywordsEn: ['park', 'bench', 'footpath', 'sidewalk', 'railing', 'wall', 'bus stop', 'shelter', 'signboard', 'signal', 'traffic light', 'public toilet', 'building'],
    keywordsHi: ['पार्क', 'फुटपाथ', 'दीवार', 'बस स्टॉप', 'सिग्नल', 'शौचालय', 'toilet', 'footpath', 'signal', 'diwar'],
  },
  other: {
    key: 'other',
    label: 'Other Civic Issues',
    labelHi: 'अन्य नागरिक समस्याएँ',
    color: '#94a3b8',
    bgClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    defaultDepartmentCode: 'PUBLIC_WORKS',
    keywordsEn: [],
    keywordsHi: [],
  },
};

export const STATUS_META: Record<
  ComplaintStatus,
  { label: string; color: string; bgClass: string; description: string }
> = {
  reported: {
    label: 'Reported',
    color: '#38bdf8',
    bgClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    description: 'Newly logged from voice or web and awaiting triage.',
  },
  under_review: {
    label: 'Under Review',
    color: '#a855f7',
    bgClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    description: 'Being verified by an operations coordinator.',
  },
  assigned: {
    label: 'Assigned',
    color: '#6366f1',
    bgClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    description: 'Routed to a responsible municipal department.',
  },
  in_progress: {
    label: 'In Progress',
    color: '#f59e0b',
    bgClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    description: 'Field crew or department team is actively working.',
  },
  resolved: {
    label: 'Resolved',
    color: '#10b981',
    bgClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    description: 'Marked resolved by an authorized administrator.',
  },
  rejected: {
    label: 'Rejected',
    color: '#ef4444',
    bgClass: 'bg-red-500/15 text-red-300 border-red-500/30',
    description: 'Closed as duplicate, invalid, or out of jurisdiction.',
  },
};

export const PRIORITY_META: Record<
  ComplaintPriority,
  { label: string; color: string; bgClass: string; rank: number }
> = {
  low: {
    label: 'Low',
    color: '#94a3b8',
    bgClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    rank: 1,
  },
  medium: {
    label: 'Medium',
    color: '#38bdf8',
    bgClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    rank: 2,
  },
  high: {
    label: 'High',
    color: '#f59e0b',
    bgClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    rank: 3,
  },
  critical: {
    label: 'Critical',
    color: '#f43f5e',
    bgClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    rank: 4,
  },
};

/**
 * Valid status transition graph.
 * Note: AI agents are explicitly forbidden from transitioning to 'resolved' or 'rejected'.
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  reported: ['under_review', 'assigned', 'in_progress', 'rejected'],
  under_review: ['assigned', 'in_progress', 'resolved', 'rejected'],
  assigned: ['under_review', 'in_progress', 'resolved', 'rejected'],
  in_progress: ['assigned', 'under_review', 'resolved', 'rejected'],
  resolved: ['under_review', 'in_progress'],
  rejected: ['under_review'],
};

export const AI_FORBIDDEN_STATUSES: ComplaintStatus[] = ['resolved', 'rejected'];

export const EMERGENCY_KEYWORDS = {
  en: [
    'fire',
    'burning',
    'explosion',
    'gas leak',
    'electrocut',
    'electric shock',
    'live wire fallen',
    'collapsed building',
    'building collapse',
    'trapped',
    'drowning',
    'medical emergency',
    'heart attack',
    'unconscious',
    'bleeding',
    'severe accident',
    'crime',
    'robbery',
    'assault',
  ],
  hi: [
    'आग',
    'धमाका',
    'गैस लीक',
    'करंट',
    'इमारत गिर',
    'फंस',
    'डूब रहा',
    'डूब रहे',
    'बेहोश',
    'खून',
    'दुर्घटना',
    'एक्सीडेंट',
    'aag',
    'gas leak',
    'current lag',
    'dhamaka',
    'behosh',
  ],
};

export const URGENCY_RULES = {
  critical: [
    'open manhole',
    'live wire',
    'sparking',
    'major flood',
    'waist deep',
    'submerged',
    'hospital',
    'school gate',
    'main pipe burst',
    'sinkhole',
    'bridge crack',
    'sewage overflow into homes',
    'खुला मेनहोल',
    'स्पार्क',
    'अस्पताल',
    'स्कूल',
    'खुला तार',
    'khula manhole',
  ],
  high: [
    'flooding',
    'waterlogging',
    'no water',
    'contaminated',
    'dirty water',
    'accident',
    'huge pothole',
    'large pothole',
    'traffic jam',
    'completely dark',
    'blocked',
    'burst',
    'for days',
    'since yesterday',
    '3 days',
    '4 days',
    'two days',
    'जलभराव',
    'पानी नहीं',
    'गंदा पानी',
    'बड़ा गड्ढा',
    'अंधेरा',
    'कई दिन',
    'do din',
  ],
  medium: [
    'broken',
    'leak',
    'overflow',
    'garbage',
    'smell',
    'pothole',
    'crack',
    'not working',
    'flickering',
    'खराब',
    'टूटा',
    'कचरा',
    'बदबू',
    'लीक',
  ],
};

export interface EmergencyContactInfo {
  country: string;
  countryCode: string;
  general: string;
  police: string;
  fire: string;
  ambulance: string;
}

export const REGIONAL_EMERGENCY_NUMBERS: Record<string, EmergencyContactInfo> = {
  IN: { country: 'India', countryCode: 'IN', general: '112', police: '100', fire: '101', ambulance: '108' },
  US: { country: 'United States', countryCode: 'US', general: '911', police: '911', fire: '911', ambulance: '911' },
  GB: { country: 'United Kingdom', countryCode: 'GB', general: '999', police: '999', fire: '999', ambulance: '999' },
  AE: { country: 'UAE', countryCode: 'AE', general: '999', police: '999', fire: '997', ambulance: '998' },
  SG: { country: 'Singapore', countryCode: 'SG', general: '999', police: '999', fire: '995', ambulance: '995' },
};
