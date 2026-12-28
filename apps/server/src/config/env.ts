import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env if present
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  SERVER_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  PUBLIC_BASE_URL: z.string().default('http://localhost:4000'),
  JWT_SECRET: z.string().min(8).default('civicpulse-local-dev-secret-change-in-production'),
  ENABLE_DEMO_MODE: z
    .string()
    .transform((v) => v.toLowerCase() !== 'false')
    .default('true'),

  DATABASE_URL: z.string().optional().default(''),
  DB_HOST: z.string().optional().default(''),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  DB_NAME: z.string().optional().default('postgres'),
  DB_USER: z.string().optional().default(''),
  DB_PASSWORD: z.string().optional().default(''),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),

  TWILIO_ACCOUNT_SID: z.string().optional().default(''),
  TWILIO_AUTH_TOKEN: z.string().optional().default(''),
  TWILIO_PHONE_NUMBER: z.string().optional().default(''),
  TWILIO_VALIDATE_SIGNATURE: z
    .string()
    .transform((v) => v.toLowerCase() !== 'false')
    .default('true'),
  TWILIO_CONVERSATION_RELAY_WS_URL: z.string().optional().default(''),
  TWILIO_TTS_VOICE: z.string().default('Polly.Aditi'),
  TWILIO_STT_LANGUAGE: z.string().default('en-IN'),

  AI_PROVIDER: z.enum(['deterministic', 'gemini', 'ollama', 'auto']).default('auto'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.0-flash'),
  OLLAMA_BASE_URL: z.string().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().default('qwen2.5:3b-instruct'),
  OLLAMA_TIMEOUT_MS: z.coerce.number().int().min(100).max(120000).default(15000),

  PHONE_HASH_SALT: z.string().default('civicpulse-local-salt'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(10).default(180),
  LOCAL_DB_PATH: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = parsed.data;

export const isPostgresSplitConfigured = Boolean(env.DB_HOST && env.DB_USER && env.DB_PASSWORD);
export const isPostgresConfigured =
  isPostgresSplitConfigured || Boolean(env.DATABASE_URL && env.DATABASE_URL.startsWith('postgres'));
export const isSupabaseAuthConfigured = Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY);
export const isTwilioConfigured = Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN);
export const isGeminiConfigured = Boolean(env.GEMINI_API_KEY);
