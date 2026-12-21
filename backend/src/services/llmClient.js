import { env } from '../config/env.js';

const SHARED_DEADLINE_MS = 40000;
const ATTEMPT_TIMEOUT_MS = 25000;
const RETRY_DELAYS_MS = [1000, 2000];
const RETRYABLE_STATUSES = new Set([503, 429]);

function stripJsonFences(rawText) {
  const trimmed = String(rawText || '').trim();
  return trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runSingleAttempt({
  model,
  attemptLabel,
  apiKey,
  systemPrompt,
  userText,
  maxTokens,
  temperature,
  timeoutMs,
}) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: String(systemPrompt || '') }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: String(userText || '') }],
          },
        ],
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
          responseMimeType: 'application/json',
        },
      }),
      signal: controller.signal,
    });

    const durationMs = Date.now() - startedAt;

    if (!response.ok) {
      console.warn('[Gemini] attempt non-OK', {
        model,
        attempt: attemptLabel,
        status: response.status,
        durationMs,
      });
      const err = new Error(`Gemini API request failed with status ${response.status}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();

    if (data?.promptFeedback?.blockReason) {
      throw new Error(`Gemini API blocked the request (${data.promptFeedback.blockReason})`);
    }

    if (!Array.isArray(data?.candidates) || data.candidates.length === 0) {
      throw new Error('Gemini API returned no candidates');
    }

    const parts = data.candidates[0]?.content?.parts;
    if (!Array.isArray(parts)) {
      throw new Error('Gemini API returned an unexpected response shape');
    }

    console.log('[Gemini] attempt succeeded', {
      model,
      attempt: attemptLabel,
      status: response.status,
      durationMs,
    });

    const combined = parts
      .filter((part) => part?.thought !== true && typeof part?.text === 'string')
      .map((part) => part.text)
      .join('');

    return stripJsonFences(combined);
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    if (!error?.status) {
      console.warn('[Gemini] attempt error', {
        model,
        attempt: attemptLabel,
        status: null,
        durationMs,
        error: error?.name === 'AbortError' ? `Timeout after ${timeoutMs}ms` : error?.message,
      });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function callLLM(systemPrompt, userText, maxTokens = 1024, options = {}) {
  const temperature =
    typeof options?.temperature === 'number' && Number.isFinite(options.temperature)
      ? options.temperature
      : 0;
  const apiKey = (process.env.GEMINI_API_KEY || env.geminiApiKey || '').trim();
  const primaryModel = (process.env.GEMINI_MODEL || env.geminiModel || '').trim();
  const fallbackModel = (process.env.GEMINI_FALLBACK_MODEL || '').trim();

  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY environment variable');
  }
  if (!primaryModel) {
    throw new Error('Missing GEMINI_MODEL environment variable');
  }

  const deadlineMs =
    typeof options?.deadlineMs === 'number' && options.deadlineMs > 0
      ? options.deadlineMs
      : SHARED_DEADLINE_MS;
  const attemptTimeoutMs =
    typeof options?.attemptTimeoutMs === 'number' && options.attemptTimeoutMs > 0
      ? options.attemptTimeoutMs
      : ATTEMPT_TIMEOUT_MS;
  const retryDelays = Array.isArray(options?.retryDelaysMs)
    ? options.retryDelaysMs
    : RETRY_DELAYS_MS;

  const deadlineAt = Date.now() + deadlineMs;
  const getRemainingMs = () => deadlineAt - Date.now();

  let lastError = null;

  for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
    const remaining = getRemainingMs();
    if (remaining <= 0) {
      throw lastError || new Error('Gemini API request deadline exceeded');
    }

    const timeoutMs = Math.min(attemptTimeoutMs, remaining);
    try {
      return await runSingleAttempt({
        model: primaryModel,
        attemptLabel: attempt + 1,
        apiKey,
        systemPrompt,
        userText,
        maxTokens,
        temperature,
        timeoutMs,
      });
    } catch (error) {
      lastError = error;
      const status = error?.status;
      const canRetry = RETRYABLE_STATUSES.has(status) && attempt < retryDelays.length;

      if (!canRetry) {
        break;
      }

      const waitMs = Math.min(retryDelays[attempt], getRemainingMs());
      if (waitMs <= 0) {
        throw error;
      }
      console.warn(`gemini retry ${attempt + 1} (${status})`);
      await sleep(waitMs);
    }
  }

  const shouldTryFallback =
    fallbackModel &&
    fallbackModel !== primaryModel &&
    (lastError?.status === 503 ||
      lastError?.status === 404 ||
      lastError?.name === 'AbortError');

  if (shouldTryFallback) {
    const remaining = getRemainingMs();
    if (remaining <= 0) {
      throw lastError;
    }
    console.warn('gemini fallback model used');
    const timeoutMs = Math.min(attemptTimeoutMs, remaining);
    return runSingleAttempt({
      model: fallbackModel,
      attemptLabel: 'fallback',
      apiKey,
      systemPrompt,
      userText,
      maxTokens,
      temperature,
      timeoutMs,
    });
  }

  throw lastError;
}
