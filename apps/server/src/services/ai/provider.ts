import { COMPLAINT_CATEGORIES, type ComplaintCategory, type SupportedLanguage } from '@civicpulse/shared';
import { env, isGeminiConfigured } from '../../config/env.js';

export interface LlmClassificationSuggestion {
  category?: ComplaintCategory;
  summary?: string;
  extractedLocation?: string | null;
  provider: 'gemini' | 'ollama';
}

const VALID_CAT_SET = new Set<string>(COMPLAINT_CATEGORIES);

function buildClassificationPrompt(text: string, language: SupportedLanguage): string {
  return [
    'You are a civic infrastructure complaint classifier for CivicPulse.',
    'Analyze the citizen report and respond strictly with valid JSON (no markdown fences) matching:',
    '{"category":"road_damage|garbage|water_supply|streetlight|drainage|flooding|infrastructure|other","summary":"concise 1 sentence factual summary","extractedLocation":"location string or null"}',
    `Language hint: ${language}.`,
    `Citizen report: """${text.slice(0, 1200)}"""`,
  ].join('\n');
}

function parseJsonResponse(raw: string): { category?: ComplaintCategory; summary?: string; extractedLocation?: string | null } | null {
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as Record<string, unknown>;
    const cat = typeof parsed.category === 'string' && VALID_CAT_SET.has(parsed.category)
      ? (parsed.category as ComplaintCategory)
      : undefined;
    const summary = typeof parsed.summary === 'string' && parsed.summary.trim().length > 5
      ? parsed.summary.trim().slice(0, 400)
      : undefined;
    const extractedLocation =
      typeof parsed.extractedLocation === 'string' && parsed.extractedLocation.trim().length > 1
        ? parsed.extractedLocation.trim().slice(0, 200)
        : null;
    return { category: cat, summary, extractedLocation };
  } catch {
    return null;
  }
}

export async function callGeminiClassifier(
  text: string,
  language: SupportedLanguage
): Promise<LlmClassificationSuggestion | null> {
  if (!isGeminiConfigured) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      env.GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildClassificationPrompt(text, language) }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 200 },
      }),
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as any;
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawText !== 'string') return null;
    const parsed = parseJsonResponse(rawText);
    if (!parsed) return null;
    return { ...parsed, provider: 'gemini' };
  } catch {
    return null;
  }
}

export async function callOllamaClassifier(
  text: string,
  language: SupportedLanguage
): Promise<LlmClassificationSuggestion | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${env.OLLAMA_BASE_URL.replace(/\/$/, '')}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: env.OLLAMA_MODEL,
        prompt: buildClassificationPrompt(text, language),
        stream: false,
      }),
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { response?: string };
    if (typeof data.response !== 'string') return null;
    const parsed = parseJsonResponse(data.response);
    if (!parsed) return null;
    return { ...parsed, provider: 'ollama' };
  } catch {
    return null;
  }
}

export function getActiveAiProviderLabel(): 'gemini' | 'ollama' | 'deterministic' {
  if (env.AI_PROVIDER === 'deterministic') return 'deterministic';
  if (env.AI_PROVIDER === 'gemini') return isGeminiConfigured ? 'gemini' : 'deterministic';
  if (env.AI_PROVIDER === 'ollama') return 'ollama';
  return isGeminiConfigured ? 'gemini' : 'deterministic';
}
