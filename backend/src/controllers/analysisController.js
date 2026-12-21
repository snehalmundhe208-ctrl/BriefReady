import { analyzeRequirements } from '../services/requirementAnalyzer.js';
import { generateQuestions } from '../services/questionGenerator.js';

const MAX_TEXT_LENGTH = 5000;

function createValidationError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function validateTextInput(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw createValidationError('Project description text is required.');
  }
  if (text.length > MAX_TEXT_LENGTH) {
    throw createValidationError(`Project description must be ${MAX_TEXT_LENGTH} characters or fewer.`);
  }
}

export async function analyzeRequirementsHandler(req, res, next) {
  try {
    const { text } = req.body || {};
    validateTextInput(text);

    const result = await analyzeRequirements(text);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

const MAX_PREVIOUS_QUESTIONS = 20;
const MAX_ANSWERS = 10;
const MAX_ANSWER_LENGTH = 500;

function sanitizeAnswers(answers) {
  if (!Array.isArray(answers)) {
    return [];
  }
  const valid = [];
  for (const entry of answers) {
    if (!entry || typeof entry !== 'object') continue;
    if (typeof entry.question !== 'string' || typeof entry.answer !== 'string') continue;
    const question = entry.question.trim();
    const answer = entry.answer.trim().slice(0, MAX_ANSWER_LENGTH);
    if (!question || !answer) continue;
    valid.push({ question, answer });
    if (valid.length >= MAX_ANSWERS) break;
  }
  return valid;
}

export async function generateQuestionsHandler(req, res, next) {
  try {
    const { text, requirements, previousQuestions, attempt, answers } = req.body || {};
    validateTextInput(text);

    if (requirements !== undefined && !Array.isArray(requirements)) {
      throw createValidationError('Requirements must be an array.');
    }

    if (previousQuestions !== undefined) {
      if (
        !Array.isArray(previousQuestions) ||
        previousQuestions.length > MAX_PREVIOUS_QUESTIONS ||
        previousQuestions.some((item) => typeof item !== 'string')
      ) {
        throw createValidationError(
          `previousQuestions must be an array of at most ${MAX_PREVIOUS_QUESTIONS} strings.`
        );
      }
    }

    if (
      attempt !== undefined &&
      (typeof attempt !== 'number' || !Number.isFinite(attempt))
    ) {
      throw createValidationError('attempt must be a valid number.');
    }

    if (answers !== undefined && !Array.isArray(answers)) {
      throw createValidationError('answers must be an array.');
    }

    const result = await generateQuestions({
      text,
      requirements: requirements || [],
      previousQuestions: previousQuestions || [],
      attempt: attempt ?? 0,
      answers: sanitizeAnswers(answers),
    });
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}
