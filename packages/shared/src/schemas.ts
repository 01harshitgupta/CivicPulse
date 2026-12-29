import { z } from 'zod';
import {
  APPROVED_DEPARTMENT_CODES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_SOURCES,
  COMPLAINT_STATUSES,
  SUPPORTED_LANGUAGES,
  USER_ROLES,
} from './constants.js';

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  role: z.enum(USER_ROLES).optional().default('operator'),
});

export const createComplaintSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(5, 'Description must be at least 5 characters').max(2000),
  category: z.enum(COMPLAINT_CATEGORIES).optional(),
  priority: z.enum(COMPLAINT_PRIORITIES).optional(),
  locationText: z.string().trim().min(2, 'Location is required').max(300),
  landmark: z.string().trim().max(200).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  cityId: z.string().trim().nullable().optional(),
  departmentId: z.string().trim().nullable().optional(),
  citizenName: z.string().trim().max(120).optional(),
  citizenPhone: z.string().trim().max(30).optional(),
  citizenContactRef: z.string().trim().max(120).nullable().optional(),
  source: z.enum(COMPLAINT_SOURCES).optional().default('web_admin'),
  language: z.enum(SUPPORTED_LANGUAGES).optional().default('en'),
  isDemo: z.boolean().optional(),
});

export const updateComplaintSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(5).max(2000).optional(),
  category: z.enum(COMPLAINT_CATEGORIES).optional(),
  priority: z.enum(COMPLAINT_PRIORITIES).optional(),
  status: z.enum(COMPLAINT_STATUSES).optional(),
  departmentId: z.string().trim().nullable().optional(),
  assignedOfficerId: z.string().trim().nullable().optional(),
  resolutionNotes: z.string().trim().max(2000).nullable().optional(),
  locationText: z.string().trim().min(2).max(300).optional(),
  landmark: z.string().trim().max(200).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  note: z.string().trim().max(500).optional(),
});

export const complaintStatusActionSchema = z.object({
  status: z.enum(COMPLAINT_STATUSES),
  reason: z.string().trim().min(2).max(500).optional(),
});

export const complaintAssignSchema = z.object({
  departmentId: z.string().trim().min(1, 'Department ID is required'),
  assignedOfficerId: z.string().trim().nullable().optional(),
  reason: z.string().trim().max(500).optional(),
});

export const complaintResolveSchema = z.object({
  resolutionNotes: z.string().trim().min(5, 'Resolution notes must be at least 5 characters').max(2000),
  reason: z.string().trim().max(500).optional(),
});

export const complaintReasonActionSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a reason').max(500),
});

export const approveDuplicateGroupSchema = z.object({
  suggestionId: z.string().trim().optional(),
  primaryComplaintId: z.string().trim().min(1),
  candidateComplaintId: z.string().trim().min(1),
  title: z.string().trim().min(3).max(160).optional(),
});

export const rejectDuplicateSchema = z.object({
  suggestionId: z.string().trim().min(1),
});

export const removeFromGroupSchema = z.object({
  complaintId: z.string().trim().min(1),
});

export const analyticsFilterSchema = z.object({
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  category: z.enum(COMPLAINT_CATEGORIES).optional(),
  departmentId: z.string().trim().optional(),
  days: z.coerce.number().int().min(7).max(90).optional().default(14),
});

export const complaintQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.enum(COMPLAINT_CATEGORIES).optional(),
  status: z.enum(COMPLAINT_STATUSES).optional(),
  priority: z.enum(COMPLAINT_PRIORITIES).optional(),
  departmentId: z.string().trim().optional(),
  assignedOfficerId: z.string().trim().optional(),
  cityId: z.string().trim().optional(),
  source: z.enum(COMPLAINT_SOURCES).optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'priority', 'status', 'ticketId']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(200).optional().default(20),
});

export const createDepartmentSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9_]+$/, 'Code must be uppercase alphanumeric with underscores'),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().default(''),
  categories: z.array(z.enum(COMPLAINT_CATEGORIES)).min(1, 'Select at least one category'),
  cityId: z.string().trim().nullable().optional(),
  contactEmail: z.string().trim().email().nullable().optional().or(z.literal('')),
  slaHours: z.coerce.number().int().min(1).max(720).optional().default(48),
  isActive: z.boolean().optional().default(true),
});

export const updateDepartmentSchema = createDepartmentSchema.partial();

export const aiAnalyzeRequestSchema = z.object({
  text: z.string().trim().min(3, 'Provide text to analyze').max(2000),
  locationText: z.string().trim().max(300).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  language: z.enum(SUPPORTED_LANGUAGES).optional().default('en'),
});

export const updateOrganizationSettingsSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  countryCode: z.string().trim().length(2).toUpperCase().optional(),
  defaultLanguage: z.enum(SUPPORTED_LANGUAGES).optional(),
  supportedLanguages: z.array(z.enum(SUPPORTED_LANGUAGES)).min(1).optional(),
  emergencyNumber: z.string().trim().min(2).max(16).optional(),
  timezone: z.string().trim().min(2).max(80).optional(),
});

export const createCitySchema = z.object({
  name: z.string().trim().min(2).max(100),
  stateRegion: z.string().trim().min(2).max(100),
  countryCode: z.string().trim().length(2).toUpperCase(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  defaultZoom: z.coerce.number().int().min(3).max(18).optional().default(12),
});

// Voice AI Tool Schemas (used strictly by backend tool executor)
export const voiceToolCreateComplaintSchema = z.object({
  description: z.string().trim().min(5).max(1500),
  category: z.enum(COMPLAINT_CATEGORIES),
  locationText: z.string().trim().min(2).max(300),
  landmark: z.string().trim().max(200).nullable().optional(),
  priority: z.enum(COMPLAINT_PRIORITIES).optional(),
  language: z.enum(SUPPORTED_LANGUAGES).optional().default('en'),
  callerMasked: z.string().trim().max(40).nullable().optional(),
  sessionId: z.string().trim().optional(),
});

export const voiceToolGetComplaintSchema = z.object({
  ticketId: z.string().trim().min(3).max(40),
});

export const voiceToolSearchSimilarSchema = z.object({
  description: z.string().trim().min(3).max(1000),
  category: z.enum(COMPLAINT_CATEGORIES).optional(),
  locationText: z.string().trim().max(300).optional(),
  limit: z.number().int().min(1).max(10).optional().default(5),
});

export const voiceToolGetDepartmentSchema = z.object({
  category: z.enum(COMPLAINT_CATEGORIES).optional(),
  code: z.string().trim().max(32).optional(),
});

export const voiceToolAssignDepartmentSchema = z.object({
  ticketId: z.string().trim().min(3).max(40),
  departmentId: z.string().trim().min(1).max(80),
  notes: z.string().trim().max(300).optional(),
});

export const voiceToolUpdateStatusSchema = z.object({
  ticketId: z.string().trim().min(3).max(40),
  status: z.enum(['under_review', 'assigned', 'in_progress']),
  note: z.string().trim().max(300).optional(),
});

export const voiceSimulateTurnSchema = z.object({
  sessionId: z.string().trim().optional(),
  text: z.string().trim().min(1).max(1000),
  language: z.enum(SUPPORTED_LANGUAGES).optional().default('en'),
});

// Validated structured extraction schema for LLM providers (Ollama / Gemini).
// Explicitly excludes complaint status so an LLM can NEVER propose 'resolved' or 'rejected'.
export const llmComplaintExtractionSchema = z.object({
  category: z.enum(COMPLAINT_CATEGORIES),
  description: z.string().trim().min(3).max(1500).optional(),
  summary: z.string().trim().min(5).max(400).optional(),
  location: z.string().trim().min(2).max(300).nullable().optional(),
  landmark: z.string().trim().min(2).max(200).nullable().optional(),
  urgency: z.enum(COMPLAINT_PRIORITIES).optional(),
  departmentCode: z.enum(APPROVED_DEPARTMENT_CODES).nullable().optional(),
  intent: z
    .enum(['report_issue', 'check_status', 'emergency', 'greeting', 'unknown'])
    .optional(),
  ticketId: z.string().trim().max(40).nullable().optional(),
  isEmergency: z.boolean().optional(),
});

export type LlmComplaintExtraction = z.infer<typeof llmComplaintExtractionSchema>;
