import type { AiAnalysisResult, SupportedLanguage } from '@civicpulse/shared';
import { env } from '../../config/env.js';
import type { CivicPulseRepository } from '../../db/repository.js';
import {
  findPossibleDuplicates,
  matchDepartmentForCategory,
  runDeterministicAnalysis,
} from './deterministic.js';
import { callGeminiClassifier, callOllamaClassifier } from './provider.js';

export async function analyzeComplaintIntelligence(
  repo: CivicPulseRepository,
  organizationId: string,
  input: {
    text: string;
    locationText?: string;
    latitude?: number | null;
    longitude?: number | null;
    language?: SupportedLanguage;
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
  let summary = base.summary;
  let extractedLocation = base.extractedLocation;

  // Optionally enhance with free-tier LLM if enabled and reachable; always fall back to deterministic rules.
  if (env.AI_PROVIDER === 'gemini' || env.AI_PROVIDER === 'auto') {
    const gemini = await callGeminiClassifier(input.text, language);
    if (gemini) {
      providerUsed = 'gemini';
      if (gemini.category && !base.isEmergency) category = gemini.category;
      if (gemini.summary) summary = gemini.summary;
      if (!extractedLocation && gemini.extractedLocation) extractedLocation = gemini.extractedLocation;
    }
  }

  if (providerUsed === 'deterministic' && (env.AI_PROVIDER === 'ollama')) {
    const ollama = await callOllamaClassifier(input.text, language);
    if (ollama) {
      providerUsed = 'ollama';
      if (ollama.category && !base.isEmergency) category = ollama.category;
      if (ollama.summary) summary = ollama.summary;
      if (!extractedLocation && ollama.extractedLocation) extractedLocation = ollama.extractedLocation;
    }
  }

  const recommendedDept = matchDepartmentForCategory(
    departments,
    category,
    base.recommendedDepartmentCode
  );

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
    priority: base.priority,
    urgencyReason: base.urgencyReason,
    isEmergency: base.isEmergency,
    emergencyGuidance: base.emergencyGuidance,
    extractedLocation,
    extractedLandmark: base.extractedLandmark,
    summary,
    title: base.title,
    recommendedDepartmentCode: recommendedDept?.code ?? base.recommendedDepartmentCode,
    recommendedDepartmentId: recommendedDept?.id ?? null,
    recommendedDepartmentName: recommendedDept?.name ?? null,
    possibleDuplicates,
    providerUsed,
  };
}
