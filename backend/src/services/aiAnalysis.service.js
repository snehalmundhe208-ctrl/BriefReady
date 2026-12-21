import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { deriveDeliverables } from './brief.service.js';

const UNCERTAIN_TERMS = [
  'maybe',
  'possibly',
  'might',
  'could',
  'probably',
  'tbd',
  'later',
  'not sure',
  "don't know",
  'unsure',
  'eventually',
  'modern',
  'clean',
  'nice',
  'better',
  'fast',
  'simple',
  'asap',
  'soon',
  'etc',
  'something like',
  'roughly',
  'around',
  'somehow',
  'cool',
  'premium',
  'professional',
  // Common Hinglish uncertainty / vague words
  'shayad',
  'thoda',
  'baad me',
  'baad mein',
  'dekh lenge',
  'dekhte hain',
  'jaldi',
  'accha',
  'achha',
  'badiya',
  'badhiya',
  'sasta',
  'simple sa',
];

const MISSING_CHECKS = [
  {
    key: 'timeline',
    keywords: [
      'timeline',
      'deadline',
      'launch',
      'week',
      'weeks',
      'month',
      'months',
      'quarter',
      'date',
      'schedule',
      'asap',
      'days',
      'day',
      /\bby\s+(?:\d|next|end|this|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|q[1-4])\b/i,
    ],
    text: 'Target launch timeline and key delivery milestones are not specified.',
    question: 'What is your target launch date and are there any fixed milestones or deadlines?',
  },
  {
    key: 'audience',
    keywords: [
      'user',
      'users',
      'customer',
      'customers',
      'client',
      'clients',
      'audience',
      'admin',
      'admins',
      'team',
      'staff',
      'member',
      'members',
      'role',
      'roles',
      'buyer',
      'buyers',
      'shopper',
      'shoppers',
      'visitor',
      'visitors',
      'people',
      'public',
    ],
    text: 'Primary target users and user roles are not clearly defined.',
    question: 'Who are the primary users of this project, and do different user roles need different permissions?',
  },
  {
    key: 'budget',
    keywords: [
      'budget',
      'cost',
      'price',
      'pricing',
      'tier',
      'investment',
      'usd',
      'inr',
      'eur',
      'gbp',
      'rupee',
      'rupees',
      'rs',
      'lakh',
      'lakhs',
      'crore',
      /\$\s?\d/,
      /₹\s?\d/,
      /€\s?\d/,
      /£\s?\d/,
    ],
    text: 'Project budget range or commercial constraints are not specified.',
    question: 'Do you have an estimated budget range or scope constraint for the initial release?',
  },
  {
    key: 'success_metrics',
    keywords: [
      'metric',
      'metrics',
      'kpi',
      'kpis',
      'goal',
      'goals',
      'measure',
      'success',
      'conversion',
      'conversions',
      'reduce',
      'increase',
      'target',
      'targets',
      'sales',
      'revenue',
    ],
    text: 'Measurable success criteria for the launch are missing.',
    question: 'How will you measure the success of this project after launch?',
  },
  {
    key: 'integrations',
    projectTypes: ['Website', 'Mobile App', 'General Software', ''],
    keywords: [
      'integrate',
      'integration',
      'integrations',
      'api',
      'apis',
      'crm',
      'slack',
      'stripe',
      'razorpay',
      'upi',
      'whatsapp',
      'payment',
      'payments',
      'email',
      'sms',
      'sso',
      'google',
      'salesforce',
      'hubspot',
      'shopify',
      'inventory',
    ],
    text: 'Required third-party integrations or existing systems are not specified.',
    question: 'Does this project need to integrate with any existing tools, payment gateways, APIs, or authentication systems?',
  },
  {
    key: 'brand_assets',
    projectTypes: ['Branding'],
    keywords: [
      'logo',
      'palette',
      'color',
      'colors',
      'font',
      'fonts',
      'typography',
      'guidelines',
      'tone',
      'voice',
      'assets',
      'identity',
      'reference',
      'references',
    ],
    text: 'Existing brand assets, tone of voice, or visual references are not specified.',
    question: 'Do you have any existing brand assets, color/font preferences, or reference brands you admire?',
  },
];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildWordBoundaryRegex(term) {
  const trimmed = String(term).trim();
  const escaped = escapeRegex(trimmed);
  const startBoundary = /^\w/.test(trimmed) ? '\\b' : '';
  const endBoundary = /\w$/.test(trimmed) ? '\\b' : '';
  return new RegExp(`${startBoundary}${escaped}${endBoundary}`, 'i');
}

function hasAnyKeyword(text, keywords) {
  const source = String(text || '');
  return keywords.some((kw) => {
    if (kw instanceof RegExp) return kw.test(source);
    return buildWordBoundaryRegex(kw).test(source);
  });
}

// Strict Zod schemas to validate AI responses before saving anything to PostgreSQL
const aiRequirementItemSchema = z.object({
  text: z.string().trim().min(3).max(1500),
  originalQuote: z.string().trim().max(1500).nullable().optional(),
  category: z.enum(['CONFIRMED', 'UNCLEAR', 'MISSING']),
  question: z.string().trim().max(1000).nullable().optional(),
});

const aiRequirementsResponseSchema = z.object({
  requirements: z.array(aiRequirementItemSchema).min(1).max(40),
});

const aiSuggestionResponseSchema = z.object({
  suggestedText: z.string().trim().min(3).max(1500),
  suggestedCategory: z.enum(['CONFIRMED', 'UNCLEAR', 'MISSING']),
  rationale: z.string().trim().min(3).max(800),
});

const GEMINI_REQUIREMENTS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    requirements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          originalQuote: { type: Type.STRING, nullable: true },
          category: {
            type: Type.STRING,
            enum: ['CONFIRMED', 'UNCLEAR', 'MISSING'],
          },
          question: { type: Type.STRING, nullable: true },
        },
        required: ['text', 'category'],
      },
    },
  },
  required: ['requirements'],
};

const GEMINI_SUGGESTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    suggestedText: { type: Type.STRING },
    suggestedCategory: {
      type: Type.STRING,
      enum: ['CONFIRMED', 'UNCLEAR', 'MISSING'],
    },
    rationale: { type: Type.STRING },
  },
  required: ['suggestedText', 'suggestedCategory', 'rationale'],
};

export class ProviderError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
  }
}

/**
 * Returns non-secret metadata describing the active analyzer configuration.
 */
export function getAiConfigSummary() {
  const effectiveProvider = resolveActiveProvider();
  if (effectiveProvider === 'gemini') {
    return {
      configuredProvider: env.aiProvider,
      activeProvider: 'gemini',
      configured: Boolean(env.geminiApiKey),
      model: env.geminiModel,
    };
  }
  if (effectiveProvider === 'openai') {
    return {
      configuredProvider: env.aiProvider,
      activeProvider: 'openai',
      configured: Boolean(env.openaiApiKey),
      model: env.openaiModel,
    };
  }
  return {
    configuredProvider: env.aiProvider,
    activeProvider: 'heuristic',
    configured: true,
    model: null,
  };
}

function resolveActiveProvider() {
  if (env.aiProvider === 'gemini') return 'gemini';
  if (env.aiProvider === 'openai') return 'openai';
  if (env.aiProvider === 'heuristic') return 'heuristic';
  // auto mode
  if (env.geminiApiKey) return 'gemini';
  if (env.openaiApiKey) return 'openai';
  return 'heuristic';
}

function sanitizeErrorText(text) {
  let msg = String(text || '');
  if (env.geminiApiKey) msg = msg.replaceAll(env.geminiApiKey, '[REDACTED]');
  if (env.openaiApiKey) msg = msg.replaceAll(env.openaiApiKey, '[REDACTED]');
  return msg;
}

function classifyProviderError(providerName, error) {
  if (error instanceof ProviderError) {
    return { code: error.code, message: error.message };
  }

  const label = providerName === 'gemini' ? 'Gemini' : 'OpenAI';
  const rawMessage = sanitizeErrorText(error?.message || '').toLowerCase();
  const status = error?.status ?? error?.statusCode ?? error?.code;

  if (error?.name === 'AbortError' || rawMessage.includes('timeout') || rawMessage.includes('timed out') || rawMessage.includes('aborted')) {
    return {
      code: 'TIMEOUT',
      message: `${label} API request timed out after ${Math.round(env.aiTimeoutMs / 1000)}s.`,
    };
  }

  if (
    status === 429 ||
    rawMessage.includes('429') ||
    rawMessage.includes('rate limit') ||
    rawMessage.includes('quota') ||
    rawMessage.includes('resource_exhausted')
  ) {
    return {
      code: 'RATE_LIMIT',
      message: `${label} API rate limit or quota exceeded. No automatic retries were sent.`,
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    rawMessage.includes('api_key_invalid') ||
    rawMessage.includes('api key not valid') ||
    rawMessage.includes('invalid api key') ||
    rawMessage.includes('unauthorized') ||
    rawMessage.includes('permission_denied')
  ) {
    return {
      code: 'INVALID_API_KEY',
      message: `${label} API key is invalid or does not have permission for this model.`,
    };
  }

  if (rawMessage.includes('not found') && rawMessage.includes('model')) {
    return {
      code: 'MODEL_NOT_FOUND',
      message: `${label} model is unavailable or not found. Check ${
        providerName === 'gemini' ? 'GEMINI_MODEL' : 'OPENAI_MODEL'
      } in backend/.env.`,
    };
  }

  if (status === 503 || rawMessage.includes('unavailable') || rawMessage.includes('high demand')) {
    return {
      code: 'SERVICE_UNAVAILABLE',
      message: `${label} API is temporarily experiencing high demand (503). Please try again shortly.`,
    };
  }

  if (error instanceof SyntaxError || error instanceof z.ZodError) {
    return {
      code: 'INVALID_RESPONSE',
      message: `${label} returned an invalid or incomplete structured response.`,
    };
  }

  return {
    code: 'PROVIDER_ERROR',
    message: `${label} API request failed${status ? ` (status ${status})` : ''}.`,
  };
}

function normalizeWhitespace(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Keeps only quotes that genuinely appear in the original client notes so
 * hallucinated quotes are never stored as verbatim client quotes.
 */
export function verifyExactQuote(quote, rawNotes) {
  if (!quote || typeof quote !== 'string') return null;
  const trimmed = quote.trim().replace(/^["'“”]+|["'“”]+$/g, '').trim();
  if (!trimmed) return null;
  return normalizeWhitespace(rawNotes).includes(normalizeWhitespace(trimmed))
    ? trimmed
    : null;
}

function parseStrictJson(text, providerName) {
  if (!text || typeof text !== 'string') {
    throw new ProviderError(
      'INVALID_RESPONSE',
      `${providerName} returned an empty response.`
    );
  }
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new ProviderError(
      'INVALID_RESPONSE',
      `${providerName} returned invalid JSON.`
    );
  }
}

async function withTimeout(promiseFactory, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await promiseFactory(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiJson({ systemInstruction, prompt, responseSchema }) {
  if (!env.geminiApiKey) {
    throw new ProviderError(
      'MISSING_API_KEY',
      'GEMINI_API_KEY is not configured in backend/.env.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey: env.geminiApiKey,
    httpOptions: {
      timeout: env.aiTimeoutMs,
      // Single attempt only — avoid automatic retries that burn free-tier quota
      retryOptions: { attempts: 1 },
    },
  });

  const response = await withTimeout(
    (abortSignal) =>
      ai.models.generateContent({
        model: env.geminiModel,
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema,
          abortSignal,
        },
      }),
    env.aiTimeoutMs + 500
  );

  return parseStrictJson(response?.text, 'Gemini');
}

async function callOpenAIJson(systemPrompt, userPrompt) {
  if (!env.openaiApiKey) {
    throw new ProviderError(
      'MISSING_API_KEY',
      'OPENAI_API_KEY is not configured in backend/.env.'
    );
  }

  const response = await withTimeout(
    (signal) =>
      fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: env.openaiModel,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      }),
    env.aiTimeoutMs
  );

  if (!response.ok) {
    const err = new Error(`OpenAI API returned status ${response.status}`);
    err.status = response.status;
    throw err;
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  return parseStrictJson(content, 'OpenAI');
}

// === Heuristic Analyzer (transparent non-AI fallback) ===

function splitIntoClauses(rawNotes) {
  return rawNotes
    .split(/\r?\n+/)
    .flatMap((line) => {
      const cleaned = line.replace(/^\s*[-*•\d.)]+\s*/, '').trim();
      if (!cleaned) return [];
      if (cleaned.length > 180) {
        return cleaned
          .split(/(?<=[.!?])\s+/)
          .map((s) => s.trim())
          .filter((s) => s.length > 8);
      }
      return [cleaned];
    })
    .filter((s) => s.length >= 8)
    .slice(0, 20);
}

function classifyClause(clause) {
  const hasQuestion = clause.includes('?');
  const hasUncertainty = hasAnyKeyword(clause, UNCERTAIN_TERMS);

  if (hasQuestion || hasUncertainty) {
    return 'UNCLEAR';
  }
  return 'CONFIRMED';
}

function buildClarifyingQuestion(clause) {
  if (hasAnyKeyword(clause, ['fast', 'performance', 'speed', 'quick'])) {
    return 'What specific performance targets or load expectations should we design for?';
  }
  if (hasAnyKeyword(clause, ['modern', 'clean', 'nice', 'cool', 'premium', 'accha', 'achha', 'badiya', 'badhiya'])) {
    return 'Can you share reference products, brand guidelines, or specific visual expectations?';
  }
  if (hasAnyKeyword(clause, ['soon', 'asap', 'later', 'jaldi', 'baad me', 'baad mein'])) {
    return 'Can you confirm the exact target date or priority phase for this item?';
  }
  if (clause.endsWith('?')) {
    return clause;
  }
  return `Could you clarify the exact scope and acceptance criteria for: "${clause.replace(/[."]+$/, '')}"?`;
}

function cleanRequirementText(clause) {
  const trimmed = clause.replace(/^["'“”]+|["'“”]+$/g, '').trim();
  if (!trimmed) return '';
  const capitalized = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

function runHeuristicRequirements(trimmedNotes, projectType = '') {
  const clauses = splitIntoClauses(trimmedNotes);
  const requirements = [];

  for (const clause of clauses) {
    const category = classifyClause(clause);
    requirements.push({
      text: cleanRequirementText(clause),
      originalQuote: verifyExactQuote(clause, trimmedNotes),
      category,
      question: category === 'UNCLEAR' ? buildClarifyingQuestion(clause) : null,
      source: 'HEURISTIC',
    });
  }

  for (const check of MISSING_CHECKS) {
    if (check.projectTypes && !check.projectTypes.includes(projectType || '')) {
      continue;
    }
    const covered = hasAnyKeyword(trimmedNotes, check.keywords);
    if (!covered) {
      requirements.push({
        text: check.text,
        originalQuote: null,
        category: 'MISSING',
        question: check.question,
        source: 'HEURISTIC',
      });
    }
  }

  if (requirements.length === 0) {
    requirements.push({
      text: cleanRequirementText(trimmedNotes),
      originalQuote: verifyExactQuote(trimmedNotes, trimmedNotes),
      category: 'UNCLEAR',
      question: 'Could you provide more detail on the expected scope, users, and deliverables?',
      source: 'HEURISTIC',
    });
  }

  return requirements;
}

function runHeuristicSuggestion({ requirementText, currentCategory, responseText }) {
  const cleanResponse = responseText.trim();
  const stillVaguePatterns = [
    'not sure',
    "don't know",
    'unsure',
    'tbd',
    'to be decided',
    'decide later',
    'maybe later',
    'need to check',
    'ask my team',
  ];
  const isStillVague =
    cleanResponse.length < 6 ||
    hasAnyKeyword(cleanResponse, stillVaguePatterns);

  const normalizedResponse = cleanRequirementText(cleanResponse);

  if (isStillVague) {
    return {
      suggestedText: `${requirementText.replace(/\s+$/, '')} (Client follow-up pending: ${normalizedResponse})`,
      suggestedCategory: currentCategory === 'MISSING' ? 'UNCLEAR' : currentCategory,
      rationale:
        'The client response indicates a decision is still pending, so the requirement remains unresolved pending follow-up.',
    };
  }

  let suggestedText;
  if (currentCategory === 'MISSING') {
    const topicLabel = requirementText
      .replace(/are not (clearly )?(defined|specified)\.?$/i, '')
      .replace(/is not specified\.?$/i, '')
      .replace(/are missing\.?$/i, '')
      .replace(/\.$/, '')
      .trim();
    suggestedText = `${topicLabel}: ${normalizedResponse}`;
  } else {
    suggestedText = `${requirementText.replace(/[.\s]+$/, '')} — Clarified by client: ${normalizedResponse}`;
  }

  return {
    suggestedText,
    suggestedCategory: 'CONFIRMED',
    rationale:
      'The client provided a concrete answer addressing this requirement. Review the wording and approve to mark it Confirmed.',
  };
}

function validateAndNormalizeRequirements(rawPayload, trimmedNotes) {
  const parsed = aiRequirementsResponseSchema.parse(rawPayload);
  return parsed.requirements.map((item) => ({
    text: item.text,
    originalQuote:
      item.category === 'MISSING'
        ? null
        : verifyExactQuote(item.originalQuote, trimmedNotes),
    category: item.category,
    question:
      item.question && item.question.trim()
        ? item.question.trim()
        : item.category === 'CONFIRMED'
        ? null
        : `Could you clarify the details for: "${item.text.replace(/[."]+$/, '')}"?`,
    source: 'AI',
  }));
}

const ANALYSIS_SYSTEM_PROMPT = [
  'You are BriefReady, a precise software project analyst.',
  'Analyze the raw client notes and classify requirements into CONFIRMED (clear and actionable), UNCLEAR (ambiguous, subjective, or tentative), or MISSING (important missing essentials like timeline, target users/roles, budget, success criteria, or integrations).',
  'For CONFIRMED and UNCLEAR items, copy the exact verbatim substring from the client notes into originalQuote.',
  'For MISSING items, set originalQuote to null and include a focused client clarification question.',
  'For UNCLEAR items, include a clear, polite client clarification question.',
  'Return strictly valid JSON matching the requested schema.',
].join(' ');

const SUGGESTION_SYSTEM_PROMPT = [
  'You are BriefReady, a precise software project analyst.',
  'Given an existing requirement, its clarification question, and the client response, suggest an updated requirement wording, category (CONFIRMED, UNCLEAR, or MISSING), and brief rationale.',
  'Only set suggestedCategory to CONFIRMED when the client response concretely resolves the ambiguity or missing detail.',
  'If the response is still undecided or vague, keep it UNCLEAR or MISSING.',
  'Return strictly valid JSON matching the requested schema.',
].join(' ');

/**
 * Analyze raw client requirements using the configured AI provider
 * (`gemini`, `openai`, `heuristic`, or `auto`).
 * On external AI failure, reports the exact failure reason clearly and labels
 * the fallback explicitly as `heuristic`.
 */
export async function analyzeRequirements({ rawNotes, projectTitle = '', projectType = '' }) {
  const trimmedNotes = (rawNotes || '').trim();
  if (!trimmedNotes) {
    throw new Error('Client notes are required for analysis');
  }

  const requestedProvider = resolveActiveProvider();
  const headerLines = [`Project: ${projectTitle || 'Untitled'}`];
  if (projectType) {
    headerLines.push(`Project Type: ${projectType}`);
  }
  const userPrompt = `${headerLines.join('\n')}\n\nClient Notes:\n${trimmedNotes}`;
  let providerError = null;

  if (requestedProvider === 'gemini') {
    try {
      const rawJson = await callGeminiJson({
        systemInstruction: ANALYSIS_SYSTEM_PROMPT,
        prompt: userPrompt,
        responseSchema: GEMINI_REQUIREMENTS_SCHEMA,
      });
      const requirements = validateAndNormalizeRequirements(rawJson, trimmedNotes);
      return {
        analysisSource: 'gemini',
        requestedProvider,
        model: env.geminiModel,
        fallbackUsed: false,
        providerError: null,
        requirements,
      };
    } catch (error) {
      providerError = classifyProviderError('gemini', error);
      console.warn(
        `[aiAnalysis] Gemini analysis failed (${providerError.code}): ${providerError.message} Falling back to heuristic analyzer.`
      );
    }
  } else if (requestedProvider === 'openai') {
    try {
      const rawJson = await callOpenAIJson(ANALYSIS_SYSTEM_PROMPT, userPrompt);
      const requirements = validateAndNormalizeRequirements(rawJson, trimmedNotes);
      return {
        analysisSource: 'openai',
        requestedProvider,
        model: env.openaiModel,
        fallbackUsed: false,
        providerError: null,
        requirements,
      };
    } catch (error) {
      providerError = classifyProviderError('openai', error);
      console.warn(
        `[aiAnalysis] OpenAI analysis failed (${providerError.code}): ${providerError.message} Falling back to heuristic analyzer.`
      );
    }
  }

  return {
    analysisSource: 'heuristic',
    requestedProvider,
    model: null,
    fallbackUsed: requestedProvider !== 'heuristic',
    providerError,
    requirements: runHeuristicRequirements(trimmedNotes, projectType),
  };
}

/**
 * Stateless analysis for the public homepage tool.
 * Never touches the database. Always returns a usable result (falling back
 * cleanly to heuristic mode with a "Basic mode used" notice on AI failure).
 */
function deriveMissingMeta(text) {
  const lower = String(text || '').toLowerCase();
  if (hasAnyKeyword(lower, ['timeline', 'deadline', 'launch', 'milestone', 'schedule'])) {
    return {
      title: 'Launch timeline & milestones',
      reason: 'No target launch date or delivery window was mentioned in the message.',
      priority: 'HIGH',
    };
  }
  if (hasAnyKeyword(lower, ['budget', 'cost', 'price', 'commercial', 'investment'])) {
    return {
      title: 'Budget & scope constraints',
      reason: 'Without a budget range, scope and technical approach cannot be sized accurately.',
      priority: 'HIGH',
    };
  }
  if (hasAnyKeyword(lower, ['user', 'users', 'audience', 'role', 'roles', 'permission'])) {
    return {
      title: 'Target users & roles',
      reason: 'The message does not define who will use the product or what permissions each role needs.',
      priority: 'HIGH',
    };
  }
  if (hasAnyKeyword(lower, ['integration', 'integrations', 'api', 'system', 'systems', 'payment'])) {
    return {
      title: 'Integrations & existing systems',
      reason: 'Third-party services (payments, CRM, auth, APIs) impact architecture and effort.',
      priority: 'MEDIUM',
    };
  }
  if (hasAnyKeyword(lower, ['metric', 'metrics', 'success', 'kpi', 'goal'])) {
    return {
      title: 'Success criteria',
      reason: 'No measurable outcome was stated to judge whether the launch succeeds.',
      priority: 'MEDIUM',
    };
  }
  if (hasAnyKeyword(lower, ['brand', 'assets', 'tone', 'voice', 'visual', 'reference'])) {
    return {
      title: 'Brand assets & references',
      reason: 'Existing visual identity, tone, or reference brands were not included.',
      priority: 'MEDIUM',
    };
  }
  const cleanTitle = String(text || 'Missing detail')
    .replace(/\s+(are|is)\s+(not (clearly )?(defined|specified)|missing)\.?$/i, '')
    .replace(/\.$/, '')
    .trim();
  return {
    title: cleanTitle.slice(0, 72) || 'Missing detail',
    reason: text || 'This essential project detail was not specified in the client message.',
    priority: 'HIGH',
  };
}

export async function analyzeStatelessRequest({ text, projectType = 'General Software' }) {
  const trimmedText = (text || '').trim();
  const normalizedType = projectType || 'General Software';

  const analysis = await analyzeRequirements({
    rawNotes: trimmedText,
    projectTitle: `${normalizedType} Project`,
    projectType: normalizedType,
  });

  const requirements = analysis.requirements.map((item, idx) => {
    const isMissing = item.category === 'MISSING';
    const verifiedQuote = isMissing
      ? null
      : verifyExactQuote(item.originalQuote, trimmedText);
    const missingMeta = isMissing ? deriveMissingMeta(item.text) : null;

    return {
      id: `req-${idx + 1}`,
      text: item.text,
      originalQuote: verifiedQuote,
      quoteVerified: Boolean(verifiedQuote),
      category: item.category,
      source: item.source,
      question: item.question || null,
      ...(missingMeta
        ? {
            title: missingMeta.title,
            reason: missingMeta.reason,
            priority: missingMeta.priority,
          }
        : {}),
    };
  });

  const confirmedRequirements = requirements.filter((r) => r.category === 'CONFIRMED');
  const unclearRequirements = requirements.filter((r) => r.category === 'UNCLEAR');
  const missingRequirements = requirements.filter((r) => r.category === 'MISSING');
  const unresolvedRequirements = [...unclearRequirements, ...missingRequirements];

  const deliverables = deriveDeliverables(confirmedRequirements, normalizedType);

  const PRIORITY_ORDER = {
    MISSING: { label: 'HIGH', rank: 1 },
    UNCLEAR: { label: 'MEDIUM', rank: 2 },
    CONFIRMED: { label: 'LOW', rank: 3 },
  };

  const seenQuestions = new Set();
  const questions = [];
  for (const req of requirements) {
    if (!req.question || req.category === 'CONFIRMED') continue;
    const normalizedQ = normalizeWhitespace(req.question);
    if (!normalizedQ || seenQuestions.has(normalizedQ)) continue;
    seenQuestions.add(normalizedQ);

    const priorityMeta = PRIORITY_ORDER[req.category] || PRIORITY_ORDER.UNCLEAR;
    questions.push({
      id: `q-${questions.length + 1}`,
      priority: priorityMeta.label,
      priorityRank: priorityMeta.rank,
      category: req.category,
      question: req.question,
      originalQuote: req.originalQuote || null,
      relatedRequirementId: req.id,
      relatedRequirementText: req.text,
    });
  }

  questions.sort((a, b) => a.priorityRank - b.priorityRank);

  const basicMode = analysis.analysisSource === 'heuristic';
  const summaryParts = [];
  if (confirmedRequirements.length > 0) {
    summaryParts.push(
      `${confirmedRequirements.length} confirmed requirement${confirmedRequirements.length === 1 ? '' : 's'} extracted`
    );
  } else {
    summaryParts.push('No concrete requirements confirmed yet');
  }
  if (unclearRequirements.length > 0) {
    summaryParts.push(
      `${unclearRequirements.length} unclear item${unclearRequirements.length === 1 ? '' : 's'} need clarification`
    );
  }
  if (missingRequirements.length > 0) {
    summaryParts.push(
      `${missingRequirements.length} missing detail${missingRequirements.length === 1 ? '' : 's'} identified`
    );
  }

  const publicRequirements = requirements.map(({ question: _q, ...rest }) => rest);

  return {
    projectType: normalizedType,
    analysisSource: analysis.analysisSource,
    model: analysis.model,
    fallbackUsed: analysis.fallbackUsed,
    basicMode,
    notice: basicMode ? 'Basic mode used' : null,
    requirements: publicRequirements,
    counts: {
      confirmed: confirmedRequirements.length,
      unclear: unclearRequirements.length,
      missing: missingRequirements.length,
      total: publicRequirements.length,
    },
    deliverables,
    questions,
    draftBrief: {
      title: `${normalizedType} Project Brief (Draft)`,
      projectType: normalizedType,
      summary: `${summaryParts.join('; ')}.`,
      confirmedRequirements: confirmedRequirements.map(({ question: _q, ...rest }) => rest),
      deliverables,
      unresolvedRequirements: unresolvedRequirements.map(({ question: _q, ...rest }) => rest),
      questions,
      generatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Suggest an updated requirement wording and category from a client response.
 * Requires user review and approval before being applied to the requirement.
 */
export async function suggestRequirementUpdate({
  requirementText,
  originalQuote,
  currentCategory,
  questionText,
  responseText,
}) {
  const cleanResponse = (responseText || '').trim();
  if (!cleanResponse) {
    throw new Error('Client response is required to generate an update suggestion');
  }

  const requestedProvider = resolveActiveProvider();
  const payloadPrompt = JSON.stringify(
    {
      requirementText,
      originalQuote,
      currentCategory,
      questionText,
      responseText: cleanResponse,
    },
    null,
    2
  );
  let providerError = null;

  if (requestedProvider === 'gemini') {
    try {
      const rawJson = await callGeminiJson({
        systemInstruction: SUGGESTION_SYSTEM_PROMPT,
        prompt: payloadPrompt,
        responseSchema: GEMINI_SUGGESTION_SCHEMA,
      });
      const validated = aiSuggestionResponseSchema.parse(rawJson);
      return {
        ...validated,
        analysisSource: 'gemini',
        requestedProvider,
        model: env.geminiModel,
        fallbackUsed: false,
        providerError: null,
      };
    } catch (error) {
      providerError = classifyProviderError('gemini', error);
      console.warn(
        `[aiAnalysis] Gemini suggestion failed (${providerError.code}): ${providerError.message} Falling back to heuristic suggester.`
      );
    }
  } else if (requestedProvider === 'openai') {
    try {
      const rawJson = await callOpenAIJson(SUGGESTION_SYSTEM_PROMPT, payloadPrompt);
      const validated = aiSuggestionResponseSchema.parse(rawJson);
      return {
        ...validated,
        analysisSource: 'openai',
        requestedProvider,
        model: env.openaiModel,
        fallbackUsed: false,
        providerError: null,
      };
    } catch (error) {
      providerError = classifyProviderError('openai', error);
      console.warn(
        `[aiAnalysis] OpenAI suggestion failed (${providerError.code}): ${providerError.message} Falling back to heuristic suggester.`
      );
    }
  }

  const fallback = runHeuristicSuggestion({
    requirementText,
    currentCategory,
    responseText: cleanResponse,
  });

  return {
    ...fallback,
    analysisSource: 'heuristic',
    requestedProvider,
    model: null,
    fallbackUsed: requestedProvider !== 'heuristic',
    providerError,
  };
}
