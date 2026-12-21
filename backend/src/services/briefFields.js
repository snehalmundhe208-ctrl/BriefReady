/**
 * Pure, dependency-free ESM utility for structuring project brief fields
 * strictly from CONFIRMED requirements and preserving manual field overrides.
 */

export const TO_BE_CONFIRMED = 'To be confirmed';
export const STATUS_FROM_CLIENT = 'From client request';
export const STATUS_TO_BE_CONFIRMED = 'To be confirmed';
export const STATUS_EDITED = 'Edited by you';

export const BRIEF_FIELD_DEFINITIONS = [
  { key: 'deliverable', label: 'Deliverable' },
  { key: 'style', label: 'Style' },
  { key: 'deadline', label: 'Deadline' },
  { key: 'pages', label: 'Pages' },
  { key: 'features', label: 'Features' },
  { key: 'contentProvidedBy', label: 'Content provided by' },
  { key: 'budget', label: 'Budget' },
  { key: 'constraints', label: 'Constraints' },
  { key: 'responsibilities', label: 'Responsibilities' },
  { key: 'doneWhen', label: 'Done when' },
];

export const BRIEF_FIELD_KEYS = BRIEF_FIELD_DEFINITIONS.map((field) => field.key);

const FIELD_KEY_SET = new Set(BRIEF_FIELD_KEYS);

const CLASSIFICATION_RULES = [
  {
    key: 'deadline',
    pattern:
      /\b(deadline|deadlines|launch|launching|launched|due|timeline|schedule|go-?live|weeks?|months?|days?)\b|\bby\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|q[1-4]|monday|tuesday|wednesday|thursday|friday|saturday|sunday|end of)\b/i,
  },
  {
    key: 'budget',
    pattern:
      /\b(budget|inr|usd|eur|gbp|cost|costs|spend|fee|fees|retainer|rupees|dollars)\b|(?:^|\s)\$\s*\d|\brs\.?\s*\d/i,
  },
  {
    key: 'contentProvidedBy',
    pattern:
      /\b(content|copy|copywriting|images|imagery|photos|photography|logo|logos|assets|media|brand kit|videos?)\b/i,
  },
  {
    key: 'pages',
    pattern:
      /\b(pages?|homepage|home\s*page|home|about|contact|faq|sitemap|screens?|landing\s*pages?)\b/i,
  },
  {
    key: 'style',
    pattern:
      /\b(design|style|styling|theme|brand|branding|look|aesthetic|visual|colou?rs?|palette|typography|fonts?|ui|ux|wireframes?|figma|dark mode|light mode)\b/i,
  },
  {
    key: 'doneWhen',
    pattern:
      /\b(done when|acceptance criteria|success criteria|definition of done|complete when|sign-?off criteria|launch criteria|accepted when|ready when)\b/i,
  },
  {
    key: 'responsibilities',
    pattern:
      /\b(responsibilit(?:y|ies)|owner(?:ship)?|handled by|managed by|maintained by|client will|agency will|vendor will|we will handle|stakeholder|sign-?off|approval)\b/i,
  },
  {
    key: 'constraints',
    pattern:
      /\b(constraints?|limitations?|must not|cannot|can't|won't|never|restrict(?:ed|ion)?|compliance|compliant|gdpr|hipaa|pci|wcag|accessibility|browser support|offline|latency|hosted on|deploy(?:ed)? on|only support|no third-party|responsive|mobile-?friendly|security|encrypted|sla|uptime)\b/i,
  },
  {
    key: 'deliverable',
    pattern:
      /\b(deliverables?|website|web\s*app|webapp|web application|mobile app|ios app|android app|portal|platform|storefront|e-?commerce|ecommerce|prototype|mvp|microsite|site|application)\b/i,
  },
];

const FALLBACK_CONSTRAINT_PATTERN =
  /\b(must|limit|max|maximum|min|minimum|compatible|without)\b/i;

export function classifyConfirmedRequirement(requirement) {
  const combined = `${requirement?.text || ''} ${requirement?.originalQuote || requirement?.quote || ''}`.trim();

  for (const rule of CLASSIFICATION_RULES) {
    if (rule.pattern.test(combined)) {
      return rule.key;
    }
  }

  if (FALLBACK_CONSTRAINT_PATTERN.test(combined)) {
    return 'constraints';
  }

  return 'features';
}

export function buildStructuredFields(requirements = []) {
  const list = Array.isArray(requirements) ? requirements : [];
  const buckets = Object.fromEntries(BRIEF_FIELD_KEYS.map((key) => [key, []]));
  const openPoints = [];

  for (const req of list) {
    if (!req) continue;
    const text = String(req.text || '').trim();
    if (!text) continue;
    const quote = req.originalQuote ?? req.quote ?? null;
    const requirementId = req.id ?? null;

    if (req.category === 'CONFIRMED') {
      const targetKey = classifyConfirmedRequirement(req);
      buckets[targetKey].push({
        text,
        quote,
        requirementId,
      });
    } else if (req.category === 'UNCLEAR' || req.category === 'MISSING') {
      openPoints.push({
        requirementId,
        text,
        category: req.category,
        quote,
      });
    }
  }

  const fields = BRIEF_FIELD_DEFINITIONS.map((def) => {
    const values = buckets[def.key];
    const hasValues = values.length > 0;
    return {
      key: def.key,
      label: def.label,
      status: hasValues ? STATUS_FROM_CLIENT : STATUS_TO_BE_CONFIRMED,
      displayValue: hasValues
        ? values.map((item) => item.text).join('\n')
        : TO_BE_CONFIRMED,
      values,
    };
  });

  const deliverablesChecklist = fields
    .filter((field) => field.key === 'deliverable' || field.key === 'features')
    .flatMap((field) =>
      field.values.map((item) => ({
        requirementId: item.requirementId,
        text: item.text,
        quote: item.quote,
        fieldKey: field.key,
        fieldLabel: field.label,
      }))
    );

  return {
    fields,
    openPoints,
    deliverablesChecklist,
  };
}

export function normalizeFieldOverrides(rawOverrides) {
  if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) {
    return {};
  }

  const normalized = {};
  for (const key of BRIEF_FIELD_KEYS) {
    const value = rawOverrides[key];
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length > 0) {
        normalized[key] = trimmed;
      }
    }
  }
  return normalized;
}

export function applyFieldOverrideUpdates(existingOverrides, updates) {
  const next = normalizeFieldOverrides(existingOverrides);
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    return next;
  }

  for (const [key, value] of Object.entries(updates)) {
    if (!FIELD_KEY_SET.has(key)) continue;
    if (value === null || value === undefined) {
      delete next[key];
      continue;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length === 0) {
        delete next[key];
      } else {
        next[key] = trimmed;
      }
    }
  }

  return next;
}

export function areFieldOverridesEqual(left, right) {
  const a = normalizeFieldOverrides(left);
  const b = normalizeFieldOverrides(right);
  return BRIEF_FIELD_KEYS.every((key) => a[key] === b[key]);
}

export function mergeFieldOverrides(structuredBrief, rawOverrides) {
  const base =
    structuredBrief && Array.isArray(structuredBrief.fields)
      ? structuredBrief
      : buildStructuredFields([]);
  const overrides = normalizeFieldOverrides(rawOverrides);

  const fields = base.fields.map((field) => {
    const overrideValue = overrides[field.key] ?? null;
    const isEdited = Boolean(overrideValue);
    return {
      ...field,
      baseStatus: field.status,
      status: isEdited ? STATUS_EDITED : field.status,
      overrideValue,
      effectiveValue: isEdited ? overrideValue : field.displayValue,
      isEdited,
    };
  });

  return {
    ...base,
    fields,
    fieldOverrides: overrides,
  };
}
