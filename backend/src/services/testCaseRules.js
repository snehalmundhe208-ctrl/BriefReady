/**
 * Pure, dependency-free ESM rules for sanitizing, capping, flagging, and
 * building fallback draft test cases from CONFIRMED requirements only.
 */

export const ALLOWED_TEST_CASE_TYPES = ['functional', 'negative', 'edge'];
export const MAX_CASES_PER_REQUIREMENT = 3;
export const MAX_TOTAL_TEST_CASES = 20;
export const MAX_TITLE_LENGTH = 160;
export const MAX_ITEM_LENGTH = 300;
export const MAX_ARRAY_LENGTH = 8;
export const MAX_EXPECTED_LENGTH = 500;
export const MAX_NOTE_LENGTH = 240;

const ALLOWED_TYPE_SET = new Set(ALLOWED_TEST_CASE_TYPES);

function truncateText(value, maxLength) {
  return String(value || '')
    .trim()
    .slice(0, maxLength);
}

function sanitizeStringArray(rawList, maxItems = MAX_ARRAY_LENGTH, maxItemLength = MAX_ITEM_LENGTH) {
  if (!Array.isArray(rawList)) return [];
  const cleaned = [];
  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const text = truncateText(item, maxItemLength);
    if (text) cleaned.push(text);
    if (cleaned.length >= maxItems) break;
  }
  return cleaned;
}

export function findInventedNumbers(steps, expectedResult, requirementText) {
  const reqDigits = new Set(String(requirementText || '').match(/\d+/g) || []);
  const targets = [
    ...(Array.isArray(steps) ? steps : []),
    String(expectedResult || ''),
  ];

  const invented = [];
  const seen = new Set();

  for (const entry of targets) {
    const matches = String(entry || '').match(/\d+/g) || [];
    for (const num of matches) {
      if (!reqDigits.has(num) && !seen.has(num)) {
        seen.add(num);
        invented.push(num);
      }
    }
  }

  return invented;
}

export function sanitizeTestCases(rawItems, confirmedRequirements = []) {
  if (!Array.isArray(rawItems) || !Array.isArray(confirmedRequirements)) {
    return [];
  }

  const confirmedById = new Map();
  for (const req of confirmedRequirements) {
    if (req && typeof req.id === 'string' && req.id) {
      confirmedById.set(req.id, req);
    }
  }

  const perRequirementCount = new Map();
  const sanitized = [];

  for (const item of rawItems) {
    if (sanitized.length >= MAX_TOTAL_TEST_CASES) break;
    if (!item || typeof item !== 'object') continue;

    const requirementId =
      typeof item.requirementId === 'string' ? item.requirementId.trim() : '';
    const requirement = confirmedById.get(requirementId);
    if (!requirement) continue;

    const countForReq = perRequirementCount.get(requirementId) || 0;
    if (countForReq >= MAX_CASES_PER_REQUIREMENT) continue;

    const title = truncateText(item.title, MAX_TITLE_LENGTH);
    const expectedResult = truncateText(item.expectedResult, MAX_EXPECTED_LENGTH);
    const steps = sanitizeStringArray(item.steps);

    if (!title || !expectedResult || steps.length === 0) continue;

    const rawType = typeof item.type === 'string' ? item.type.trim().toLowerCase() : '';
    const type = ALLOWED_TYPE_SET.has(rawType) ? rawType : 'functional';
    const preconditions = sanitizeStringArray(item.preconditions);

    const inventedNumbers = findInventedNumbers(steps, expectedResult, requirement.text);
    const needsConfirmation = Boolean(item.needsConfirmation) || inventedNumbers.length > 0;

    let confirmationNote = null;
    if (needsConfirmation) {
      const providedNote =
        typeof item.confirmationNote === 'string'
          ? truncateText(item.confirmationNote, MAX_NOTE_LENGTH)
          : '';
      if (providedNote) {
        confirmationNote = providedNote;
      } else if (inventedNumbers.length > 0) {
        confirmationNote = `Contains numeric specifics (${inventedNumbers.join(', ')}) not stated in the requirement; confirm with client.`;
      } else {
        confirmationNote = 'Confirm expected specifics with the client.';
      }
    }

    perRequirementCount.set(requirementId, countForReq + 1);
    sanitized.push({
      requirementId,
      title,
      type,
      preconditions,
      steps,
      expectedResult,
      needsConfirmation,
      confirmationNote,
    });
  }

  return sanitized;
}

export function buildFallbackTestCases(confirmedRequirements = []) {
  if (!Array.isArray(confirmedRequirements)) return [];

  return confirmedRequirements.slice(0, MAX_TOTAL_TEST_CASES).map((req) => {
    const reqText = truncateText(req?.text, MAX_ITEM_LENGTH);
    return {
      requirementId: req.id,
      title: truncateText(`Verify that ${reqText}`, MAX_TITLE_LENGTH),
      type: 'functional',
      preconditions: ['Relevant project area is accessible'],
      steps: [
        'Open the relevant area of the application',
        truncateText(`Perform the described action: ${reqText}`, MAX_ITEM_LENGTH),
      ],
      expectedResult: "The behaviour matches the client's stated requirement.",
      needsConfirmation: false,
      confirmationNote: null,
    };
  });
}
