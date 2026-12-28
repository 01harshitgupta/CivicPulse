import type { AiAnalysisResult, SupportedLanguage } from '@civicpulse/shared';
import type { CivicPulseRepository } from '../../db/repository.js';
import {
  findPossibleDuplicates,
  matchDepartmentForCategory,
  runDeterministicAnalysis,
} from './deterministic.js';
import { extractWithAiProviders, type ProviderCallOptions } from './provider.js';

export async function analyzeComplaintIntelligence(
  repo: CivicPulseRepository,
  organizationId: string,
  input: {
    text: string;
    locationText?: string;
    latitude?: number | null;
    longitude?: number | null;
    language?: SupportedLanguage;
  },
  options?: {
    providerMode?: 'deterministic' | 'gemini' | 'ollama' | 'auto';
    ollamaOptions?: ProviderCallOptions;
    geminiOptions?: ProviderCallOptions;
  }
): Promise<AiAnalysisResult> {
  const [org, departments, existingComplaints] = await Promise.all([
    repo.getOrganizationById(organizationId),
    repo.listDepartments(organizationId),
    repo.listAllComplaints(organizationId),
  ]);

  const language = input.language ?? org?.defaultLanguage ?? 'en';
  const base = runDeterministicAnalysis(input.text, {
    locationText: input.locationText,
    language,
    countryCode: org?.countryCode ?? 'IN',
    emergencyNumber: org?.emergencyNumber,
  });

  let providerUsed: 'gemini' | 'ollama' | 'deterministic' = 'deterministic';
  let category = base.category;
  let priority = base.priority;
  let urgencyReason = base.urgencyReason;
  let summary = base.summary;
  let extractedLocation = base.extractedLocation;
  let extractedLandmark = base.extractedLandmark;
  let preferredDeptCode = base.recommendedDepartmentCode;

  // Run configured LLM provider chain (Gemini -> Ollama -> deterministic fallback).
  // Safety invariant: LLM NEVER overrides deterministic emergency escalation or marks tickets resolved.
  const llm = await extractWithAiProviders(input.text, language, {
    providerMode: options?.providerMode,
    locationHint: input.locationText,
    ollamaOptions: options?.ollamaOptions,
    geminiOptions: options?.geminiOptions,
  });

  if (llm) {
    providerUsed = llm.provider;
    if (!base.isEmergency) {
      category = llm.category;
      if (llm.priority) {
        priority = llm.priority;
        urgencyReason = `Suggested by ${llm.provider} (${llm.model}) with validated priority enum.`;
      }
      if (llm.departmentCode) {
        preferredDeptCode = llm.departmentCode;
      }
    }
    if (llm.summary) {
      summary = llm.summary;
    }
    if (!extractedLocation && llm.extractedLocation) {
      extractedLocation = llm.extractedLocation;
    }
    if (!extractedLandmark && llm.extractedLandmark) {
      extractedLandmark = llm.extractedLandmark;
    }
  }

  // Always resolve department against configured org departments in the DB (never trust LLM blindly)
  const recommendedDept =
    matchDepartmentForCategory(departments, category, preferredDeptCode) ??
    matchDepartmentForCategory(departments, category, base.recommendedDepartmentCode);

  const possibleDuplicates = findPossibleDuplicates(
    {
      description: input.text,
      category,
      locationText: input.locationText || extractedLocation || undefined,
      latitude: input.latitude,
      longitude: input.longitude,
    },
    existingComplaints,
    5
  );

  return {
    category,
    categoryConfidence: base.confidence,
    priority,
    urgencyReason,
    isEmergency: base.isEmergency,
    emergencyGuidance: base.emergencyGuidance,
    extractedLocation,
    extractedLandmark,
    summary,
    title: base.title,
    recommendedDepartmentCode: recommendedDept?.code ?? base.recommendedDepartmentCode,
    recommendedDepartmentId: recommendedDept?.id ?? null,
    recommendedDepartmentName: recommendedDept?.name ?? null,
    possibleDuplicates,
    providerUsed,
  };
}
