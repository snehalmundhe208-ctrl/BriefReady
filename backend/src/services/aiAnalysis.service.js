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

const aiConflictItemSchema = z.object({
  firstRequirementId: z.string().trim().min(1),
  secondRequirementId: z.string().trim().min(1),
  explanation: z.string().trim().min(10).max(1000),
  clarificationQuestion: z.string().trim().min(10).max(1000),
});

const aiConflictsResponseSchema = z.object({
  conflicts: z.array(aiConflictItemSchema).max(25),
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

const GEMINI_CONFLICTS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    conflicts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          firstRequirementId: { type: Type.STRING },
          secondRequirementId: { type: Type.STRING },
          explanation: { type: Type.STRING },
          clarificationQuestion: { type: Type.STRING },
        },
        required: [
          'firstRequirementId',
          'secondRequirementId',
          'explanation',
          'clarificationQuestion',
        ],
      },
    },
  },
  required: ['conflicts'],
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

// === Requirement Conflict Detection (AI + High-Precision Heuristic Fallback) ===

const CONFLICT_SYSTEM_PROMPT = [
  'You are BriefReady, a careful software requirements analyst.',
  'Review the provided list of project requirements and identify ONLY meaningful potential contradictions or tensions between pairs of requirements.',
  'Do NOT flag compatible, complementary, or unrelated requirements.',
  'Do NOT flag requirements that clearly apply to different scoped areas (for example, a public marketing page and a private admin panel, or a free tier with an optional paid tier, or offline drafting with eventual sync when reconnected).',
  'Treat every finding as a POTENTIAL conflict that needs client verification, not a confirmed error. Use calm, tentative phrasing such as "may conflict", "may not work together", or "describes potentially contradictory expectations".',
  'Use the exact requirement id strings provided in the input for firstRequirementId and secondRequirementId.',
  'Never rewrite, delete, or alter the original requirements.',
  'For each potential conflict, provide a clear explanation and one focused, polite clarification question for the client.',
  'If no meaningful potential conflicts exist, return { "conflicts": [] }.',
  'Return strictly valid JSON matching the requested schema.',
].join(' ');

const CONFLICT_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'are', 'was',
  'were', 'will', 'would', 'could', 'should', 'must', 'have', 'has', 'had',
  'not', 'but', 'all', 'any', 'can', 'may', 'its', 'our', 'their', 'they',
  'them', 'then', 'than', 'also', 'only', 'able', 'need', 'needs', 'required',
  'application', 'app', 'system', 'website', 'platform', 'product', 'software',
  'project', 'service', 'feature', 'allow', 'allowed', 'support', 'work', 'works',
  'use', 'used', 'using', 'via', 'per', 'when', 'where', 'which', 'who', 'what',
  'does', 'don', 'doesn', 'never', 'always', 'completely', 'fully', 'being',
  'been', 'both', 'each', 'every', 'other', 'such', 'more', 'most', 'very',
  'about', 'after', 'before', 'without', 'within', 'through', 'between',
]);

function normalizeConflictPair(firstId, secondId) {
  return firstId < secondId ? [firstId, secondId] : [secondId, firstId];
}

function validateAndNormalizeConflicts(rawPayload, validIdSet) {
  const parsed = aiConflictsResponseSchema.parse(rawPayload);
  const seenPairs = new Set();
  const normalized = [];

  for (const item of parsed.conflicts) {
    if (
      !validIdSet.has(item.firstRequirementId) ||
      !validIdSet.has(item.secondRequirementId) ||
      item.firstRequirementId === item.secondRequirementId
    ) {
      continue;
    }

    const [firstRequirementId, secondRequirementId] = normalizeConflictPair(
      item.firstRequirementId,
      item.secondRequirementId
    );
    const pairKey = `${firstRequirementId}::${secondRequirementId}`;
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);

    normalized.push({
      firstRequirementId,
      secondRequirementId,
      explanation: item.explanation,
      clarificationQuestion: item.clarificationQuestion,
    });
  }

  return normalized;
}

function extractDomainTokens(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length >= 3 && !CONFLICT_STOPWORDS.has(word))
  );
}

function hasScopedSeparation(textA, textB) {
  const a = textA.toLowerCase();
  const b = textB.toLowerCase();
  const publicScopes = ['landing page', 'marketing site', 'marketing page', 'homepage', 'home page', 'public page', 'catalog', 'brochure', 'help center', 'docs', 'documentation'];
  const privateScopes = ['admin', 'dashboard', 'back office', 'backoffice', 'staff portal', 'internal portal', 'settings', 'billing panel', 'management console'];

  const aPublicScope = publicScopes.some((s) => a.includes(s));
  const bPublicScope = publicScopes.some((s) => b.includes(s));
  const aPrivateScope = privateScopes.some((s) => a.includes(s));
  const bPrivateScope = privateScopes.some((s) => b.includes(s));

  return (aPublicScope && bPrivateScope) || (bPublicScope && aPrivateScope);
}

function detectDataStorageConflict(a, b) {
  const storeVerb = '(store|save|persist|retain|keep|collect|record|log|storing|saving|persisting|retaining|keeping|collecting|recording|logging)';
  const dataSubjects = [
    { key: 'user', terms: ['user', 'users', 'account', 'accounts', 'profile', 'profiles', 'customer', 'customers', 'client', 'clients', 'personal', 'pii', 'member', 'members'] },
    { key: 'payment', terms: ['payment', 'payments', 'card', 'credit card', 'billing', 'transaction', 'transactions', 'bank'] },
    { key: 'activity', terms: ['activity', 'history', 'usage', 'analytics', 'behavior', 'tracking', 'session', 'sessions', 'audit', 'logs'] },
  ];

  const negativeRegex = new RegExp(
    `\\b(must\\s+not|should\\s+not|shall\\s+not|cannot|can'?t|never|do\\s+not|don'?t|does\\s+not|doesn'?t|will\\s+not|won'?t|no|without|avoid|prohibit(ed)?\\s+from)\\s+(be\\s+)?${storeVerb}\\b`,
    'i'
  );
  const positiveRegex = new RegExp(
    `\\b(must|should|shall|will|need(s)?\\s+to|required\\s+to|has\\s+to|have\\s+to)\\s+${storeVerb}\\b`,
    'i'
  );

  const checkDirection = (posText, negText) => {
    const posLower = posText.toLowerCase();
    const negLower = negText.toLowerCase();
    if (!positiveRegex.test(posText) || positiveRegex.test(negText) || !negativeRegex.test(negText)) {
      return null;
    }
    if (negativeRegex.test(posText)) {
      return null;
    }

    const posHasGeneric = /\b(information|data|details|records|entries)\b/i.test(posLower);
    const negHasGeneric = /\b(information|data|details|records|entries)\b/i.test(negLower);

    for (const group of dataSubjects) {
      const posHit = group.terms.some((t) => new RegExp(`\\b${t}\\b`, 'i').test(posLower));
      const negHit = group.terms.some((t) => new RegExp(`\\b${t}\\b`, 'i').test(negLower));
      if (posHit && negHit) {
        return {
          explanation: `These requirements describe potentially contradictory expectations around whether ${group.key} data or information should be stored and retained.`,
          clarificationQuestion: `Should the application store any ${group.key} information, or are only specific fields prohibited from being persisted (for example, storing account emails while excluding sensitive details)?`,
        };
      }
    }

    if (posHasGeneric && negHasGeneric) {
      const tokensA = extractDomainTokens(posLower);
      const tokensB = extractDomainTokens(negLower);
      const shared = [...tokensA].filter((t) => tokensB.has(t));
      if (shared.length >= 2) {
        return {
          explanation: 'One requirement calls for storing information while another states that information must not be stored, creating a potential data-persistence contradiction.',
          clarificationQuestion: 'Which specific data elements must be stored versus excluded from storage to satisfy both functional and privacy expectations?',
        };
      }
    }

    return null;
  };

  return checkDirection(a, b) || checkDirection(b, a);
}

function detectPairwiseConflict(reqA, reqB) {
  const a = reqA.text || '';
  const b = reqB.text || '';
  const aLower = a.toLowerCase();
  const bLower = b.toLowerCase();

  // 1. Offline vs. online / real-time network dependency
  const offlineRegex = /\b(completely\s+offline|fully\s+offline|offline[\s-]only|work(s|ing)?\s+(entirely\s+|completely\s+|fully\s+)?offline|without\s+(an?\s+)?internet(\s+connection)?|no\s+internet(\s+connection)?|zero\s+connectivity|disconnected\s+mode)\b/i;
  const eventualSyncGuard = /\b(sync(s|ing)?\s+(later|when(\s+back)?\s+online|once\s+connected)|eventual(ly)?\s+sync|queue(d)?\s+offline|cache(d)?\s+for\s+offline)\b/i;
  const onlineRealtimeRegex = /\b(real[\s-]?time\s+[^.]{0,40}(online|payment|payments|verify|verification|sync|cloud|api|server|stream|live)|verify\s+[^.]{0,30}online|online\s+payments?|always[\s-]?online|continuous\s+internet|requires?\s+(an?\s+)?(active\s+)?internet|live\s+(payment|verification|server|cloud|api))\b/i;

  const isOfflineOnline =
    (offlineRegex.test(a) && onlineRealtimeRegex.test(b) && !eventualSyncGuard.test(b)) ||
    (offlineRegex.test(b) && onlineRealtimeRegex.test(a) && !eventualSyncGuard.test(a));

  if (isOfflineOnline) {
    return {
      explanation:
        'A feature requiring real-time online connectivity or live external verification may not function if the application must operate completely offline without an internet connection.',
      clarificationQuestion:
        'Which workflows must work offline versus online, and should online-only actions (such as live payment verification) be queued until connectivity returns or require an active internet connection?',
    };
  }

  // 2. Public / unrestricted access vs. restricted / approved-only access
  const publicAccessRegex = /\b(accessible\s+to\s+everyone|open\s+to\s+(everyone|all|the\s+public)|public(ly)?\s+accessible|anyone\s+can\s+access|unrestricted\s+access|all\s+users?\s+can\s+access|available\s+to\s+(everyone|anyone|the\s+public)|no\s+access\s+restrictions?)\b/i;
  const restrictedAccessRegex = /\b(only\s+(approved|authorized|registered|invited|verified|authenticated|logged[\s-]?in|paying|admin|internal|selected|specific)\s+(users?|members?|people|clients?|staff|employees|personnel)|approval[\s-]?only|invite[\s-]?only|restricted\s+to\s+(approved|authorized|registered|invited|internal|admin)|must\s+be\s+(approved|invited|authorized)|not\s+(be\s+)?(public|accessible\s+to\s+everyone))\b/i;

  if (
    !hasScopedSeparation(aLower, bLower) &&
    ((publicAccessRegex.test(a) && restrictedAccessRegex.test(b)) ||
      (publicAccessRegex.test(b) && restrictedAccessRegex.test(a)))
  ) {
    return {
      explanation:
        'The access restriction limiting use to approved or authorized users may contradict the requirement for open, unrestricted access for everyone.',
      clarificationQuestion:
        'Should the entire application be restricted to approved users, or should specific pages remain publicly accessible while core features require approval?',
    };
  }

  // 3. Authentication / account required vs. anonymous / no account
  const requiresAuthRegex = /\b(must|should|shall|need(s)?\s+to|required\s+to)\s+(create\s+an?\s+account|register|sign\s+up|log\s*in|authenticate)|mandatory\s+(login|account|registration|sign[\s-]?in|authentication)|require(s|d)?\s+(a\s+)?(user\s+)?(account|login|registration|authentication)\b/i;
  const noAuthRegex = /\b(no\s+(account|login|registration|sign[\s-]?up|authentication)(\s+required)?|without\s+(creating\s+an?\s+account|registering|logging\s+in|signing\s+in|authentication|login)|completely\s+anonymous|anonymous[\s-]?only|guest[\s-]?only|must\s+not\s+require\s+(login|an?\s+account|registration|authentication))\b/i;

  if (
    !hasScopedSeparation(aLower, bLower) &&
    ((requiresAuthRegex.test(a) && noAuthRegex.test(b)) ||
      (requiresAuthRegex.test(b) && noAuthRegex.test(a)))
  ) {
    return {
      explanation:
        'Requiring user accounts or authentication may conflict with allowing anonymous or account-free access across the same workflow.',
      clarificationQuestion:
        'Which actions must allow anonymous guest access without an account, and which actions strictly require users to sign in?',
    };
  }

  // 4. Data storage vs. no data storage
  const storageConflict = detectDataStorageConflict(a, b);
  if (storageConflict) {
    return storageConflict;
  }

  // 5. Completely free vs. paid / subscription required
  const freeRegex = /\b(completely\s+free|100%\s+free|free\s+for\s+(all|everyone)|no\s+cost|no\s+fees?|free\s+of\s+charge|zero\s+cost|never\s+charge|must\s+not\s+charge)\b/i;
  const paidRegex = /\b(paid\s+(subscription|plan|tier|only|access|membership)|monthly\s+(fee|subscription|charge)|annual\s+(fee|subscription)|charge\s+(users?|customers?)|subscription\s+fee|paywall|must\s+pay|require(s|d)?\s+(a\s+)?paid\s+|checkout\s+and\s+billing)\b/i;
  const freemiumGuard = /\b(free\s+tier|freemium|optional\s+paid|upgrade\s+to|free\s+trial|free\s+version)\b/i;

  if (
    !freemiumGuard.test(aLower) &&
    !freemiumGuard.test(bLower) &&
    ((freeRegex.test(a) && paidRegex.test(b)) ||
      (freeRegex.test(b) && paidRegex.test(a)))
  ) {
    return {
      explanation:
        'Stating that the product must be completely free may conflict with requiring paid subscriptions, fees, or paywalled access.',
      clarificationQuestion:
        'Is the product intended to be completely free, paid-only, or a freemium model with a free tier and optional paid features?',
    };
  }

  // 6. Platform exclusivity conflicts (web-only vs native mobile, desktop-only vs mobile, iOS-only vs Android)
  const webOnly = /\b(web[\s-]?only|no\s+mobile\s+app|desktop[\s-]?only|browser[\s-]?only)\b/i;
  const mobileNative = /\b(native\s+(ios|android|mobile)|ios\s+and\s+android\s+app|mobile\s+app\s+(required|must)|dedicated\s+mobile\s+app)\b/i;
  if ((webOnly.test(a) && mobileNative.test(b)) || (webOnly.test(b) && mobileNative.test(a))) {
    return {
      explanation:
        'A web-only or desktop-only constraint may conflict with building a dedicated native mobile application.',
      clarificationQuestion:
        'Should the initial release target web browsers only, or are dedicated mobile applications required in scope?',
    };
  }

  const iosOnly = /\bios[\s-]?only\b/i;
  const androidReq = /\b(android\s+(app|support|required|users?|devices?)|must\s+support\s+android|both\s+ios\s+and\s+android)\b/i;
  const androidOnly = /\bandroid[\s-]?only\b/i;
  const iosReq = /\b(ios\s+(app|support|required|users?|devices?)|must\s+support\s+ios|both\s+ios\s+and\s+android)\b/i;
  if (
    (iosOnly.test(a) && androidReq.test(b)) ||
    (iosOnly.test(b) && androidReq.test(a)) ||
    (androidOnly.test(a) && iosReq.test(b)) ||
    (androidOnly.test(b) && iosReq.test(a))
  ) {
    return {
      explanation:
        'A single-platform exclusivity requirement may conflict with the requirement to support the other mobile operating system.',
      clarificationQuestion:
        'Should the application launch on a single platform first, or must both iOS and Android be supported together?',
    };
  }

  // 7. Manual approval vs. fully automated without human review
  const manualOnly = /\b(manual(ly)?\s+(review|approve|approved|approval|verification|check)|every\s+[^.]{0,30}\bhuman\s+(review|approval)|staff\s+must\s+(manually\s+)?approve)\b/i;
  const autoOnly = /\b(fully\s+automat(ed|ic)|auto[\s-]?approve\s+all|automatically\s+approve(d)?\s+(all|every)|without\s+(any\s+)?(human|manual)\s+(review|approval|intervention)|no\s+manual\s+(review|approval|intervention))\b/i;
  if ((manualOnly.test(a) && autoOnly.test(b)) || (manualOnly.test(b) && autoOnly.test(a))) {
    return {
      explanation:
        'Requiring manual human review or approval may conflict with a requirement for fully automated processing without human intervention.',
      clarificationQuestion:
        'Which cases should be approved automatically versus routed for manual review by staff?',
    };
  }

  // 8. Careful direct-polarity contradiction check (high token overlap required to avoid false positives)
  const negPattern = /\b(must\s+not|should\s+not|shall\s+not|cannot|can'?t|never|do\s+not|don'?t|will\s+not|won'?t)\b/i;
  const posPattern = /\b(must|should|shall|will|required\s+to|needs?\s+to)\b/i;
  const aIsNeg = negPattern.test(a);
  const bIsNeg = negPattern.test(b);

  if (aIsNeg !== bIsNeg && posPattern.test(a) && posPattern.test(b)) {
    const tokensA = extractDomainTokens(a);
    const tokensB = extractDomainTokens(b);
    const shared = [...tokensA].filter((t) => tokensB.has(t));
    const minSize = Math.min(tokensA.size, tokensB.size);
    const overlapRatio = minSize > 0 ? shared.length / minSize : 0;

    if (shared.length >= 2 && overlapRatio >= 0.6) {
      return {
        explanation:
          `These two requirements reference the same topic (${shared.slice(0, 4).join(', ')}) with opposite expectations (one requires it while the other prohibits it).`,
        clarificationQuestion:
          `Could you clarify which expectation should take precedence regarding ${shared.slice(0, 3).join(', ')}, or whether different conditions apply to each requirement?`,
      };
    }
  }

  return null;
}

function runHeuristicConflictDetection(requirements) {
  const conflicts = [];
  for (let i = 0; i < requirements.length; i += 1) {
    for (let j = i + 1; j < requirements.length; j += 1) {
      const reqA = requirements[i];
      const reqB = requirements[j];
      const match = detectPairwiseConflict(reqA, reqB);
      if (match) {
        const [firstRequirementId, secondRequirementId] = normalizeConflictPair(
          reqA.id,
          reqB.id
        );
        conflicts.push({
          firstRequirementId,
          secondRequirementId,
          explanation: match.explanation,
          clarificationQuestion: match.clarificationQuestion,
        });
      }
    }
  }
  return conflicts;
}

/**
 * Detect meaningful potential contradictions among actual project requirements
 * using the configured AI provider (`gemini`, `openai`, `heuristic`, or `auto`).
 * Never modifies the input requirements.
 */
export async function detectRequirementConflicts({ requirements, projectTitle = '' }) {
  // Exclude MISSING placeholders (absence-of-info prompts) to prevent false positives
  const candidates = (requirements || []).filter(
    (req) => req && req.id && req.text && req.category !== 'MISSING'
  );

  if (candidates.length < 2) {
    return {
      analysisSource: 'heuristic',
      requestedProvider: resolveActiveProvider(),
      model: null,
      fallbackUsed: false,
      providerError: null,
      conflicts: [],
      evaluatedCount: candidates.length,
    };
  }

  const validIdSet = new Set(candidates.map((r) => r.id));
  const requestedProvider = resolveActiveProvider();
  const payloadPrompt = JSON.stringify(
    {
      projectTitle: projectTitle || 'Untitled',
      requirements: candidates.map((r) => ({
        id: r.id,
        category: r.category,
        text: r.text,
      })),
    },
    null,
    2
  );
  let providerError = null;

  if (requestedProvider === 'gemini') {
    try {
      const rawJson = await callGeminiJson({
        systemInstruction: CONFLICT_SYSTEM_PROMPT,
        prompt: payloadPrompt,
        responseSchema: GEMINI_CONFLICTS_SCHEMA,
      });
      const conflicts = validateAndNormalizeConflicts(rawJson, validIdSet);
      return {
        analysisSource: 'gemini',
        requestedProvider,
        model: env.geminiModel,
        fallbackUsed: false,
        providerError: null,
        conflicts,
        evaluatedCount: candidates.length,
      };
    } catch (error) {
      providerError = classifyProviderError('gemini', error);
      console.warn(
        `[aiAnalysis] Gemini conflict detection failed (${providerError.code}): ${providerError.message} Falling back to heuristic conflict detector.`
      );
    }
  } else if (requestedProvider === 'openai') {
    try {
      const rawJson = await callOpenAIJson(CONFLICT_SYSTEM_PROMPT, payloadPrompt);
      const conflicts = validateAndNormalizeConflicts(rawJson, validIdSet);
      return {
        analysisSource: 'openai',
        requestedProvider,
        model: env.openaiModel,
        fallbackUsed: false,
        providerError: null,
        conflicts,
        evaluatedCount: candidates.length,
      };
    } catch (error) {
      providerError = classifyProviderError('openai', error);
      console.warn(
        `[aiAnalysis] OpenAI conflict detection failed (${providerError.code}): ${providerError.message} Falling back to heuristic conflict detector.`
      );
    }
  }

  return {
    analysisSource: 'heuristic',
    requestedProvider,
    model: null,
    fallbackUsed: requestedProvider !== 'heuristic',
    providerError,
    conflicts: runHeuristicConflictDetection(candidates),
    evaluatedCount: candidates.length,
  };
}

// === Requirement Priority Classification (AI + Heuristic Fallback) ===

const aiPriorityItemSchema = z.object({
  requirementId: z.string().trim().min(1),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  reason: z.string().trim().min(8).max(600),
});

const aiPrioritiesResponseSchema = z.object({
  priorities: z.array(aiPriorityItemSchema).max(60),
});

const GEMINI_PRIORITIES_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    priorities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          requirementId: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            enum: ['HIGH', 'MEDIUM', 'LOW'],
          },
          reason: { type: Type.STRING },
        },
        required: ['requirementId', 'priority', 'reason'],
      },
    },
  },
  required: ['priorities'],
};

const PRIORITY_SYSTEM_PROMPT = [
  'You are BriefReady, a careful software product and delivery analyst.',
  'Classify each provided project requirement into exactly one priority level: HIGH, MEDIUM, or LOW.',
  'Criteria:',
  '- HIGH: Essential for core project functionality, required for the application to work correctly, critical security/privacy/access-control/payment needs, blocks other key requirements, or vital to the main objective. Note: a MISSING requirement can still be HIGH priority if it is essential.',
  '- MEDIUM: Important supporting functionality, improves user experience, supports main features, or provides useful capabilities without blocking the core launch.',
  '- LOW: Optional or nice-to-have features, minor visual/cosmetic improvements, future-phase enhancements, or items not needed for the first working version.',
  'Keep Confirmed / Unclear / Missing categories completely separate from priority.',
  'Analyze the actual description and context of each requirement; do not classify randomly.',
  'Use the exact requirement id strings provided in the input.',
  'Provide one concise, clear reason (1 sentence) explaining why the assigned priority fits that requirement.',
  'Return strictly valid JSON matching the requested schema.',
].join(' ');

function classifySingleRequirementPriorityHeuristic(req) {
  const text = String(req?.text || '').trim();
  const lower = text.toLowerCase();
  const isMissing = req?.category === 'MISSING';

  // Explicit optional / future-phase / cosmetic cues => LOW
  const lowOptionalRegex =
    /\b(optional|nice[\s-]to[\s-]have|maybe\s+(add|include|support)?|if\s+time|bonus|phase\s*2|version\s*2|\bv2\b|future\s+(phase|release|enhancement)|eventually|later\s+(on|release|phase)?|low\s+priority|extra\s+feature|additional\s+perk|would\s+be\s+nice)\b/i;
  const lowCosmeticRegex =
    /\b(dark\s+mode|light\s+mode|color\s+scheme|colour\s+scheme|font\s+choice|typography\s+tweak|animation|animations|micro[\s-]?interaction|hover\s+effect|confetti|emoji|sound\s+effect|favicon|splash\s+screen|cosmetic|visual\s+polish|minor\s+ui|minor\s+visual|decorative|look\s+nice|aesthetic)\b/i;

  // Critical security, privacy, payments, auth, core architecture => HIGH
  const highSecurityPrivacyRegex =
    /\b(security|secure|encrypt|encryption|https|ssl|tls|authentication|authenticate|login|log\s+in|sign\s+in|password|mfa|2fa|oauth|sso|permission|permissions|access\s+control|role[\s-]based|rbac|approved\s+users?|privacy|gdpr|hipaa|pci|compliance|audit\s+log|data\s+protection|must\s+not\s+store|store\s+user|personal\s+data|personal\s+information|backup|disaster\s+recovery)\b/i;
  const highCoreBusinessRegex =
    /\b(core\s+feature|core\s+functionality|essential|critical|main\s+objective|primary\s+goal|must\s+work|completely\s+offline|offline[\s-]only|real[\s-]?time|payment|payments|checkout|billing|subscription|invoice|stripe|verify\s+online|database|data\s+integrity|block(s|er|ing)|required\s+for\s+launch|mvp|without\s+this|project\s+scope|target\s+users?|user\s+roles?|timeline|deadline|launch\s+date|delivery\s+milestones?|budget)\b/i;

  // Supporting UX / workflow features => MEDIUM
  const mediumSupportRegex =
    /\b(report|reports|reporting|export|pdf|csv|excel|dashboard|analytics|metric|metrics|kpi|success\s+criteria|search|filter|filters|sort|sorting|pagination|notification|notifications|email\s+alert|slack|webhook|integration|integrations|third[\s-]party|api|crm|onboarding|tutorial|tooltip|responsive|mobile[\s-]friendly|accessibility|performance|fast|speed|upload|download|share|comment|feedback|history|template|settings|preferences|profile|modern|clean|ui|ux|user\s+experience|workflow|support)\b/i;

  // Missing essential project definition items
  if (isMissing) {
    if (
      /\b(scope|core|feature|functionality|target\s+user|user\s+role|role|security|privacy|auth|payment|timeline|deadline|milestone|budget|compliance)\b/i.test(
        lower
      )
    ) {
      return {
        priority: 'HIGH',
        reason:
          'Essential missing detail that blocks accurate scoping, planning, or core implementation.',
      };
    }
    if (/\b(integration|api|metric|kpi|success|analytics|report|platform)\b/i.test(lower)) {
      return {
        priority: 'MEDIUM',
        reason:
          'Important supporting specification needed to complete planning without blocking core functionality.',
      };
    }
  }

  // Security / privacy / payments take precedence over cosmetic/supporting wording
  if (highSecurityPrivacyRegex.test(lower)) {
    return {
      priority: 'HIGH',
      reason:
        'Relates to security, privacy, authentication, or access control critical for safe operation.',
    };
  }

  // Explicit optional/cosmetic items (unless also strongly critical/security)
  if (lowCosmeticRegex.test(lower)) {
    return {
      priority: 'LOW',
      reason:
        'Represents a visual or cosmetic enhancement that is not essential for the first working version.',
    };
  }

  if (lowOptionalRegex.test(lower) && !/\b(critical|security|payment|launch\s+blocker|essential)\b/i.test(lower)) {
    return {
      priority: 'LOW',
      reason:
        'Described as optional or deferred for a later phase and does not block core delivery.',
    };
  }

  if (highCoreBusinessRegex.test(lower)) {
    return {
      priority: 'HIGH',
      reason:
        'Essential to core project functionality, delivery scope, or a primary operational requirement.',
    };
  }

  if (mediumSupportRegex.test(lower)) {
    return {
      priority: 'MEDIUM',
      reason:
        'Provides important supporting functionality or improves user experience without blocking core workflows.',
    };
  }

  if (/\b(must|shall|required|necessary|need(s)?\s+to)\b/i.test(lower)) {
    return {
      priority: 'HIGH',
      reason:
        'Stated as a mandatory requirement needed for the application to meet its main objective.',
    };
  }

  return {
    priority: 'MEDIUM',
    reason:
      'Supports the project goals and should be planned alongside core features once scope is reviewed.',
  };
}

function runHeuristicPriorityClassification(requirements) {
  return requirements.map((req) => {
    const result = classifySingleRequirementPriorityHeuristic(req);
    return {
      requirementId: req.id,
      priority: result.priority,
      reason: result.reason,
      prioritySource: 'HEURISTIC',
    };
  });
}

function normalizeAiPriorities(rawPayload, requirements, aiSourceEnum) {
  const parsed = aiPrioritiesResponseSchema.parse(rawPayload);
  const byId = new Map();
  for (const item of parsed.priorities) {
    if (!byId.has(item.requirementId)) {
      byId.set(item.requirementId, item);
    }
  }

  return requirements.map((req) => {
    const match = byId.get(req.id);
    if (match) {
      return {
        requirementId: req.id,
        priority: match.priority,
        reason: match.reason,
        prioritySource: aiSourceEnum,
      };
    }
    const fallback = classifySingleRequirementPriorityHeuristic(req);
    return {
      requirementId: req.id,
      priority: fallback.priority,
      reason: fallback.reason,
      prioritySource: 'HEURISTIC',
    };
  });
}

/**
 * Classify actual extracted project requirements into HIGH, MEDIUM, or LOW priority
 * using the configured AI provider (`gemini`, `openai`, `heuristic`, or `auto`).
 * Never alters requirement text or Confirmed/Unclear/Missing category.
 */
export async function classifyRequirementPriorities({ requirements, projectTitle = '' }) {
  const validRequirements = (requirements || []).filter(
    (req) => req && req.id && req.text
  );

  if (validRequirements.length === 0) {
    return {
      analysisSource: 'heuristic',
      requestedProvider: resolveActiveProvider(),
      model: null,
      fallbackUsed: false,
      providerError: null,
      priorities: [],
      evaluatedCount: 0,
    };
  }

  const requestedProvider = resolveActiveProvider();
  const payloadPrompt = JSON.stringify(
    {
      projectTitle: projectTitle || 'Untitled',
      requirements: validRequirements.map((r) => ({
        id: r.id,
        category: r.category,
        text: r.text,
      })),
    },
    null,
    2
  );
  let providerError = null;

  if (requestedProvider === 'gemini') {
    try {
      const rawJson = await callGeminiJson({
        systemInstruction: PRIORITY_SYSTEM_PROMPT,
        prompt: payloadPrompt,
        responseSchema: GEMINI_PRIORITIES_SCHEMA,
      });
      const priorities = normalizeAiPriorities(rawJson, validRequirements, 'AI');
      return {
        analysisSource: 'gemini',
        requestedProvider,
        model: env.geminiModel,
        fallbackUsed: false,
        providerError: null,
        priorities,
        evaluatedCount: validRequirements.length,
      };
    } catch (error) {
      providerError = classifyProviderError('gemini', error);
      console.warn(
        `[aiAnalysis] Gemini priority classification failed (${providerError.code}): ${providerError.message} Falling back to heuristic priority classifier.`
      );
    }
  } else if (requestedProvider === 'openai') {
    try {
      const rawJson = await callOpenAIJson(PRIORITY_SYSTEM_PROMPT, payloadPrompt);
      const priorities = normalizeAiPriorities(rawJson, validRequirements, 'AI');
      return {
        analysisSource: 'openai',
        requestedProvider,
        model: env.openaiModel,
        fallbackUsed: false,
        providerError: null,
        priorities,
        evaluatedCount: validRequirements.length,
      };
    } catch (error) {
      providerError = classifyProviderError('openai', error);
      console.warn(
        `[aiAnalysis] OpenAI priority classification failed (${providerError.code}): ${providerError.message} Falling back to heuristic priority classifier.`
      );
    }
  }

  return {
    analysisSource: 'heuristic',
    requestedProvider,
    model: null,
    fallbackUsed: requestedProvider !== 'heuristic',
    providerError,
    priorities: runHeuristicPriorityClassification(validRequirements),
    evaluatedCount: validRequirements.length,
  };
}
