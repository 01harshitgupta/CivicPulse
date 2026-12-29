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
  'closed',
  'reopened',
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

export const APPROVED_DEPARTMENT_CODES = [
  'PUBLIC_WORKS',
  'WASTE_MGMT',
  'WATER_SUPPLY',
  'ELECTRICITY',
  'DRAINAGE',
  'TRANSPORT',
] as const;

export type ApprovedDepartmentCode = (typeof APPROVED_DEPARTMENT_CODES)[number];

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
    color: '#b45309',
    bgClass: 'bg-amber-50 text-amber-900 border-amber-200',
    defaultDepartmentCode: 'PUBLIC_WORKS',
    keywordsEn: ['pothole', 'road', 'crack', 'asphalt', 'highway', 'street broken', 'pavement', 'bridge', 'bump', 'cave in', 'sinkhole'],
    keywordsHi: ['गड्ढा', 'गड्ढे', 'सड़क', 'रोड', 'टूटी', 'दरार', 'पुल', 'sadak', 'gaddha', 'gaddhe', 'tuti'],
  },
  garbage: {
    key: 'garbage',
    label: 'Garbage Accumulation',
    labelHi: 'कचरा जमाव',
    color: '#4d7c0f',
    bgClass: 'bg-lime-50 text-lime-900 border-lime-200',
    defaultDepartmentCode: 'WASTE_MGMT',
    keywordsEn: ['garbage', 'trash', 'waste', 'dump', 'litter', 'rubbish', 'smell', 'bin', 'sanitation', 'collection', 'filth', 'dead animal'],
    keywordsHi: ['कचरा', 'कूड़ा', 'गंदगी', 'बदबू', 'डस्टबिन', 'kachra', 'kuda', 'gandagi', 'badbu', 'safai'],
  },
  water_supply: {
    key: 'water_supply',
    label: 'Water Supply Disruption',
    labelHi: 'जल आपूर्ति बाधा',
    color: '#0e7490',
    bgClass: 'bg-cyan-50 text-cyan-900 border-cyan-200',
    defaultDepartmentCode: 'WATER_SUPPLY',
    keywordsEn: ['water', 'pipe', 'leak', 'no water', 'tap', 'dirty water', 'contaminated', 'supply', 'burst', 'pressure', 'tanker'],
    keywordsHi: ['पानी', 'जल', 'पाइप', 'लीक', 'नल', 'गंदा पानी', 'paani', 'pani', 'jal', 'pipe', 'leak', 'nal'],
  },
  streetlight: {
    key: 'streetlight',
    label: 'Broken Streetlights',
    labelHi: 'खराब स्ट्रीट लाइट',
    color: '#6d28d9',
    bgClass: 'bg-violet-50 text-violet-900 border-violet-200',
    defaultDepartmentCode: 'ELECTRICITY',
    keywordsEn: ['streetlight', 'street light', 'lamp', 'bulb', 'dark street', 'completely dark', 'dark road', 'pole', 'electric', 'electricity', 'power cut', 'power outage', 'no electricity', 'wire', 'sparking', 'transformer', 'blackout', 'voltage'],
    keywordsHi: ['लाइट', 'बत्ती', 'खंभा', 'अंधेरा', 'बिजली', 'तार', 'ट्रांसफार्मर', 'स्ट्रीट लाइट', 'light', 'batti', 'khamba', 'andhera', 'bijli', 'taar', 'power cut'],
  },
  drainage: {
    key: 'drainage',
    label: 'Drainage Problems',
    labelHi: 'नाली और सीवर समस्या',
    color: '#0f766e',
    bgClass: 'bg-teal-50 text-teal-900 border-teal-200',
    defaultDepartmentCode: 'DRAINAGE',
    keywordsEn: ['drain', 'drainage', 'sewer', 'sewage', 'manhole', 'gutter', 'clogged', 'blocked drain', 'overflow', 'stagnant'],
    keywordsHi: ['नाली', 'सीवर', 'मेनहोल', 'जाम', 'ओवरफ्लो', 'गटर', 'naali', 'nali', 'sewer', 'manhole', 'jaam'],
  },
  flooding: {
    key: 'flooding',
    label: 'Flooding & Waterlogging',
    labelHi: 'बाढ़ और जलभराव',
    color: '#1d4ed8',
    bgClass: 'bg-blue-50 text-blue-900 border-blue-200',
    defaultDepartmentCode: 'DRAINAGE',
    keywordsEn: ['flood', 'flooding', 'waterlogging', 'submerged', 'inundated', 'knee deep', 'waist deep', 'heavy rain', 'stormwater'],
    keywordsHi: ['बाढ़', 'जलभराव', 'पानी भर', 'डूब', 'बारिश', 'baadh', 'jalbharaav', 'paani bhar', 'doob'],
  },
  infrastructure: {
    key: 'infrastructure',
    label: 'Public Infrastructure Damage',
    labelHi: 'सार्वजनिक ढांचा क्षति',
    color: '#be123c',
    bgClass: 'bg-rose-50 text-rose-900 border-rose-200',
    defaultDepartmentCode: 'PUBLIC_WORKS',
    keywordsEn: ['park bench', 'bench', 'footpath', 'sidewalk', 'railing', 'guardrail', 'wall', 'bus stop', 'shelter', 'signboard', 'traffic sign', 'signal', 'traffic light', 'public toilet', 'broken fence', 'public building', 'divider'],
    keywordsHi: ['पार्क बेंच', 'फुटपाथ', 'रेलिंग', 'दीवार', 'बस स्टॉप', 'सिग्नल', 'ट्रैफिक लाइट', 'शौचालय', 'साइनबोर्ड', 'toilet', 'footpath', 'signal', 'diwar', 'bus stop'],
  },
  other: {
    key: 'other',
    label: 'Other Civic Issues',
    labelHi: 'अन्य नागरिक समस्याएँ',
    color: '#475569',
    bgClass: 'bg-slate-100 text-slate-800 border-slate-300',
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
    label: 'Submitted',
    color: '#0369a1',
    bgClass: 'bg-sky-50 text-sky-900 border-sky-200',
    description: 'Newly logged from voice or web and awaiting acknowledgment.',
  },
  under_review: {
    label: 'Acknowledged',
    color: '#6d28d9',
    bgClass: 'bg-violet-50 text-violet-900 border-violet-200',
    description: 'Acknowledged and under review by an operations coordinator.',
  },
  assigned: {
    label: 'Assigned',
    color: '#4338ca',
    bgClass: 'bg-indigo-50 text-indigo-900 border-indigo-200',
    description: 'Routed to a responsible municipal department or officer.',
  },
  in_progress: {
    label: 'In Progress',
    color: '#b45309',
    bgClass: 'bg-amber-50 text-amber-900 border-amber-200',
    description: 'Field crew or assigned officer is actively working.',
  },
  resolved: {
    label: 'Resolved',
    color: '#047857',
    bgClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    description: 'Marked resolved by an authorized administrator with resolution notes.',
  },
  closed: {
    label: 'Closed',
    color: '#334155',
    bgClass: 'bg-slate-100 text-slate-800 border-slate-300',
    description: 'Verified and formally closed.',
  },
  reopened: {
    label: 'Reopened',
    color: '#c2410c',
    bgClass: 'bg-orange-50 text-orange-900 border-orange-200',
    description: 'Reopened after resolution or closure for additional action.',
  },
  rejected: {
    label: 'Rejected',
    color: '#b91c1c',
    bgClass: 'bg-red-50 text-red-900 border-red-200',
    description: 'Closed as invalid, duplicate, or out of jurisdiction.',
  },
};

export const PRIORITY_META: Record<
  ComplaintPriority,
  { label: string; color: string; bgClass: string; rank: number }
> = {
  low: {
    label: 'Low',
    color: '#475569',
    bgClass: 'bg-slate-100 text-slate-800 border-slate-300',
    rank: 1,
  },
  medium: {
    label: 'Medium',
    color: '#0369a1',
    bgClass: 'bg-sky-50 text-sky-900 border-sky-200',
    rank: 2,
  },
  high: {
    label: 'High',
    color: '#b45309',
    bgClass: 'bg-amber-50 text-amber-900 border-amber-200',
    rank: 3,
  },
  critical: {
    label: 'Critical',
    color: '#be123c',
    bgClass: 'bg-rose-50 text-rose-900 border-rose-200',
    rank: 4,
  },
};

/**
 * Valid complaint lifecycle transition graph.
 * Note: AI agents are explicitly forbidden from transitioning to 'resolved', 'closed', 'reopened', or 'rejected'.
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  reported: ['under_review', 'assigned', 'in_progress', 'rejected'],
  under_review: ['assigned', 'in_progress', 'rejected'],
  assigned: ['under_review', 'in_progress', 'resolved', 'rejected'],
  in_progress: ['assigned', 'under_review', 'resolved', 'rejected'],
  resolved: ['closed', 'reopened'],
  closed: ['reopened'],
  reopened: ['under_review', 'assigned', 'in_progress', 'rejected'],
  rejected: ['under_review', 'reopened'],
};

export const AI_FORBIDDEN_STATUSES: ComplaintStatus[] = ['resolved', 'closed', 'reopened', 'rejected'];

export const EMERGENCY_KEYWORDS = {
  en: [
    'fire',
    'burning',
    'explosion',
    'gas leak',
    'electrocut',
    'electric shock',
    'live wire fallen',
    'live wire on road',
    'fallen electric wire',
    'collapsed building',
    'building collapse',
    'bridge collapsed',
    'trapped',
    'drowning',
    'medical emergency',
    'heart attack',
    'unconscious',
    'bleeding',
    'severe accident',
    'hit and run',
    'crime',
    'robbery',
    'assault',
    'attack',
    'threatening',
    'armed',
  ],
  hi: [
    'आग',
    'धमाका',
    'गैस लीक',
    'करंट',
    'इमारत गिर',
    'छत गिर',
    'पुल गिर',
    'फंस',
    'डूब रहा',
    'डूब रहे',
    'बेहोश',
    'खून',
    'दुर्घटना',
    'एक्सीडेंट',
    'हमला',
    'लूट',
    'अपराध',
    'चाकू',
    'aag',
    'gas leak',
    'current lag',
    'dhamaka',
    'behosh',
    'hamla',
    'loot',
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
