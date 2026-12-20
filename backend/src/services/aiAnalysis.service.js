import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';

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
];

const MISSING_CHECKS = [
  {
    key: 'timeline',
    keywords: ['timeline', 'deadline', 'launch', 'week', 'month', 'quarter', 'date', 'schedule', 'by '],
    text: 'Target launch timeline and key delivery milestones are not specified.',
    question: 'What is your target launch date and are there any fixed milestones or deadlines?',
  },
  {
    key: 'audience',
    keywords: ['user', 'customer', 'client', 'audience', 'admin', 'team', 'staff', 'member', 'role', 'buyer'],
    text: 'Primary target users and user roles are not clearly defined.',
    question: 'Who are the primary users of this product, and do different user roles need different permissions?',
  },
  {
    key: 'budget',
    keywords: ['budget', 'cost', 'price', 'pricing', 'tier', 'investment', '$', 'usd', 'inr', 'eur'],
    text: 'Project budget range or commercial constraints are not specified.',
    question: 'Do you have an estimated budget range or scope constraint for the initial release?',
  },
  {
    key: 'success_metrics',
    keywords: ['metric', 'kpi', 'goal', 'measure', 'success', 'conversion', 'reduce', 'increase', 'target'],
    text: 'Measurable success criteria for the launch are missing.',
    question: 'How will you measure the success of this project after launch?',
  },
  {
    key: 'integrations',
    keywords: ['integrate', 'integration', 'api', 'crm', 'slack', 'stripe', 'payment', 'email', 'sso', 'google', 'salesforce', 'hubspot'],
    text: 'Required third-party integrations or existing systems are not specified.',
    question: 'Does this project need to integrate with any existing tools, APIs, or authentication systems?',
  },
];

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
function verifyExactQuote(quote, rawNotes) {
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
  const lower = clause.toLowerCase();
  const hasQuestion = clause.includes('?');
  const hasUncertainty = UNCERTAIN_TERMS.some((term) => lower.includes(term));

  if (hasQuestion || hasUncertainty) {
    return 'UNCLEAR';
  }
  return 'CONFIRMED';
}

function buildClarifyingQuestion(clause) {
  const lower = clause.toLowerCase();
  if (lower.includes('fast') || lower.includes('performance')) {
    return 'What specific performance targets or load expectations should we design for?';
  }
  if (lower.includes('modern') || lower.includes('clean') || lower.includes('nice')) {
    return 'Can you share reference products, brand guidelines, or specific UI expectations?';
  }
  if (lower.includes('soon') || lower.includes('asap') || lower.includes('later')) {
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

function runHeuristicRequirements(trimmedNotes) {
  const clauses = splitIntoClauses(trimmedNotes);
  const requirements = [];

  for (const clause of clauses) {
    const category = classifyClause(clause);
    requirements.push({
      text: cleanRequirementText(clause),
      originalQuote: clause,
      category,
      question: category === 'UNCLEAR' ? buildClarifyingQuestion(clause) : null,
      source: 'HEURISTIC',
    });
  }

  const lowerNotes = trimmedNotes.toLowerCase();
  for (const check of MISSING_CHECKS) {
    const covered = check.keywords.some((kw) => lowerNotes.includes(kw));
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
      originalQuote: trimmedNotes,
      category: 'UNCLEAR',
      question: 'Could you provide more detail on the expected scope, users, and deliverables?',
      source: 'HEURISTIC',
    });
  }

  return requirements;
}

function runHeuristicSuggestion({ requirementText, currentCategory, responseText }) {
  const cleanResponse = responseText.trim();
  const lower = cleanResponse.toLowerCase();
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
    stillVaguePatterns.some((pattern) => lower.includes(pattern));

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
export async function analyzeRequirements({ rawNotes, projectTitle = '' }) {
  const trimmedNotes = (rawNotes || '').trim();
  if (!trimmedNotes) {
    throw new Error('Client notes are required for analysis');
  }

  const requestedProvider = resolveActiveProvider();
  const userPrompt = `Project: ${projectTitle || 'Untitled'}\n\nClient Notes:\n${trimmedNotes}`;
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
    requirements: runHeuristicRequirements(trimmedNotes),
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
