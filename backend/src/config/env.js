import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (value) => {
  if (!value) {
    return ['http://localhost:5173'];
  }
  return value
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const VALID_AI_PROVIDERS = new Set(['gemini', 'openai', 'heuristic', 'auto']);

const parseAiProvider = (value) => {
  const normalized = (value || 'auto').trim().toLowerCase();
  return VALID_AI_PROVIDERS.has(normalized) ? normalized : 'auto';
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number.parseInt(process.env.PORT, 10) || 5000,
  clientUrls: parseOrigins(process.env.CLIENT_URL),
  databaseUrl: process.env.DATABASE_URL || '',
  databaseUrlUnpooled: process.env.DATABASE_URL_UNPOOLED || '',
  aiProvider: parseAiProvider(process.env.AI_PROVIDER),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
  aiTimeoutMs: Number.parseInt(process.env.AI_TIMEOUT_MS, 10) || 20000,
};

export const isProduction = env.nodeEnv === 'production';
