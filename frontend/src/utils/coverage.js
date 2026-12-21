/**
 * Pure, dependency-free ESM utility for computing requirement coverage,
 * key scope decisions, and project readiness indicators.
 */

export const KEY_DECISIONS = [
  {
    key: 'pages',
    label: 'Pages',
    pattern:
      /\b(pages?|homepage|home\s*page|home|about|contact|faq|sitemap|screens?|views?|landing\s*pages?)\b/i,
  },
  {
    key: 'features',
    label: 'Features',
    pattern:
      /\b(features?|functionalit(?:y|ies)|upload|export|search|filter|auth(?:entication)?|login|roles?|permissions?|notifications?|dashboard|portal|workflow|integrat(?:e|ion)|api|payment|report|analytics|forms?|attachments?)\b/i,
  },
  {
    key: 'contentOwner',
    label: 'Content owner',
    pattern:
      /\b(content|copy|copywriting|images|imagery|photos|photography|logo|logos|assets|media|brand kit|videos?|provided by|supplied by)\b/i,
  },
  {
    key: 'deadline',
    label: 'Deadline',
    pattern:
      /\b(timeline|deadline|deadlines|launch|launching|due|weeks?|months?|days?|quarter|date|schedule|go-?live)\b|\bby\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d)/i,
  },
  {
    key: 'budget',
    label: 'Budget',
    pattern:
      /\b(budget|cost|costs|fixed price|price range|tier|investment|spend|fee|fees|usd|inr|eur|gbp|dollars|rupees)\b|(?:^|\s)\$\s*\d|\brs\.?\s*\d/i,
  },
  {
    key: 'definitionOfDone',
    label: 'Definition of done',
    pattern:
      /\b(done when|definition of done|acceptance criteria|success criteria|complete when|sign-?off|launch criteria|ready when|metrics?|kpi|goal|measure|conversion|qa)\b/i,
  },
];

export function getReadinessLabel(score) {
  const numeric = Number.isFinite(score) ? score : 0;
  if (numeric < 40) return 'Not ready to start';
  if (numeric < 75) return 'Needs clarification';
  return 'Ready to scope';
}

export function computeReadinessFromCounts(requirementCounts) {
  if (!requirementCounts) return null;
  const confirmed = Number(requirementCounts.confirmed) || 0;
  const unclear = Number(requirementCounts.unclear) || 0;
  const missing = Number(requirementCounts.missing) || 0;
  const total = confirmed + unclear + missing;
  if (total === 0) return null;
  const score = Math.round((confirmed / total) * 100);
  return {
    score,
    label: getReadinessLabel(score),
  };
}

function findMatchingQuote(items) {
  for (const item of items) {
    const quote = typeof item?.originalQuote === 'string' ? item.originalQuote.trim() : '';
    if (quote) return quote;
  }
  return null;
}

export function computeCoverage(requirements = []) {
  const list = Array.isArray(requirements) ? requirements.filter(Boolean) : [];
  const total = list.length;

  let confirmedCount = 0;
  let unclearCount = 0;
  let missingCount = 0;
  const needsAttention = [];

  for (const req of list) {
    if (req.category === 'CONFIRMED') {
      confirmedCount += 1;
    } else if (req.category === 'UNCLEAR') {
      unclearCount += 1;
      needsAttention.push({
        id: req.id ?? null,
        text: req.text || '',
        category: req.category,
        originalQuote: req.originalQuote ?? null,
      });
    } else if (req.category === 'MISSING') {
      missingCount += 1;
      needsAttention.push({
        id: req.id ?? null,
        text: req.text || '',
        category: req.category,
        originalQuote: req.originalQuote ?? null,
      });
    }
  }

  const confirmedPct = total > 0 ? Math.round((confirmedCount / total) * 100) : 0;
  const unclearPct = total > 0 ? Math.round((unclearCount / total) * 100) : 0;
  const missingPct = total > 0 ? Math.round((missingCount / total) * 100) : 0;

  const decisions = KEY_DECISIONS.map((decision) => {
    const matches = list.filter((req) => {
      const combined = `${req.text || ''} ${req.originalQuote || ''}`.trim();
      return combined.length > 0 && decision.pattern.test(combined);
    });

    const confirmedMatches = matches.filter((r) => r.category === 'CONFIRMED');
    const unclearMatches = matches.filter((r) => r.category === 'UNCLEAR');
    const missingMatches = matches.filter((r) => r.category === 'MISSING');

    if (confirmedMatches.length > 0) {
      return {
        key: decision.key,
        label: decision.label,
        status: 'Confirmed',
        quote: findMatchingQuote(confirmedMatches),
      };
    }

    if (unclearMatches.length > 0) {
      return {
        key: decision.key,
        label: decision.label,
        status: 'Unclear',
        quote: findMatchingQuote(unclearMatches),
      };
    }

    return {
      key: decision.key,
      label: decision.label,
      status: 'Missing',
      quote: findMatchingQuote(missingMatches),
    };
  });

  const confirmedDecisionsCount = decisions.filter(
    (d) => d.status === 'Confirmed'
  ).length;
  const readinessScore =
    KEY_DECISIONS.length > 0
      ? Math.round((confirmedDecisionsCount / KEY_DECISIONS.length) * 100)
      : 0;
  const readinessLabel = getReadinessLabel(readinessScore);

  return {
    total,
    counts: {
      confirmed: confirmedCount,
      unclear: unclearCount,
      missing: missingCount,
      total,
    },
    percentages: {
      confirmed: confirmedPct,
      unclear: unclearPct,
      missing: missingPct,
    },
    decisions,
    needsAttention,
    confirmedDecisionsCount,
    totalDecisionsCount: KEY_DECISIONS.length,
    readinessScore,
    readinessLabel,
  };
}
