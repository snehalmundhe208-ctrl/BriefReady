export const TBC_TEXT = 'To be confirmed';

export const BRIEF_SECTIONS = [
  { key: 'overview', label: 'Overview' },
  { key: 'deliverables', label: 'Deliverables' },
  { key: 'pagesScope', label: 'Pages/Scope' },
  { key: 'features', label: 'Features' },
  { key: 'design', label: 'Design' },
  { key: 'content', label: 'Content' },
  { key: 'tech', label: 'Tech' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'budget', label: 'Budget' },
  { key: 'hosting', label: 'Hosting' },
  { key: 'revisions', label: 'Revisions' },
  { key: 'doneCriteria', label: 'Done criteria' },
];

const SECTION_MATCHERS = [
  {
    key: 'timeline',
    pattern: /\b(timeline|deadline|launch|week|weeks|month|months|quarter|date|schedule|milestone|milestones|days|day|phase)\b/i,
  },
  {
    key: 'budget',
    pattern: /(\bbudget\b|\bcost\b|\bprice\b|\bpricing\b|\binvestment\b|\blakh\b|\blakhs\b|\brupee\b|\brupees\b|\binr\b|\busd\b|\beur\b|\bgbp\b|\brs\b|\$\s?\d|₹\s?\d|€\s?\d|£\s?\d)/i,
  },
  {
    key: 'hosting',
    pattern: /\b(host|hosting|domain|server|servers|cloud|aws|vercel|render|netlify|deployment|deploy|ssl|cdn)\b/i,
  },
  {
    key: 'revisions',
    pattern: /\b(revision|revisions|feedback|rounds|iteration|iterations|approval|approvals|sign-off|signoff)\b/i,
  },
  {
    key: 'doneCriteria',
    pattern: /\b(success|metric|metrics|kpi|kpis|goal|goals|target|targets|conversion|conversions|measure|acceptance|criteria|done|reduce|increase)\b/i,
  },
  {
    key: 'design',
    pattern: /\b(design|ui|ux|wireframe|wireframes|layout|theme|brand|branding|logo|palette|color|colors|font|fonts|typography|style|visual|look|mobile-friendly|responsive)\b/i,
  },
  {
    key: 'content',
    pattern: /\b(content|copy|copywriting|photo|photos|image|images|video|videos|blog|catalog|catalogue|menu|text|descriptions|media)\b/i,
  },
  {
    key: 'tech',
    pattern: /\b(api|apis|integrat\w*|payment|payments|stripe|razorpay|upi|whatsapp|crm|slack|database|postgres|react|node|shopify|wordpress|stack|tech|sso|email|sms|auth|authentication|security|receipts)\b/i,
  },
  {
    key: 'pagesScope',
    pattern: /\b(page|pages|screen|screens|portal|website|site|store|storefront|dashboard|section|sections|scope|phase\s*\d+|home|about|contact)\b/i,
  },
  {
    key: 'features',
    pattern: /\b(feature|features|cart|checkout|order|orders|ordering|booking|bookings|login|signup|account|search|searchable|filter|inventory|report|reports|history|warranty|notification|notifications|tracking|role|roles|admin|staff)\b/i,
  },
];

export function buildInitialBriefSections({
  projectType = 'General Software',
  confirmedItems = [],
  deliverables = [],
}) {
  const buckets = Object.fromEntries(BRIEF_SECTIONS.map((s) => [s.key, []]));

  // Confirmed lines populate matching sections strictly from user/verified data
  for (const item of confirmedItems) {
    const line = String(item.briefText || item.text || '').trim();
    if (!line) continue;

    let matchedAny = false;
    for (const rule of SECTION_MATCHERS) {
      if (rule.pattern.test(line)) {
        buckets[rule.key].push(line);
        matchedAny = true;
      }
    }
    if (!matchedAny) {
      buckets.features.push(line);
    }
  }

  // Overview summarizes strictly confirmed items
  if (confirmedItems.length > 0) {
    buckets.overview.push(
      `${projectType} brief drafted from ${confirmedItems.length} confirmed requirement${
        confirmedItems.length === 1 ? '' : 's'
      }. Unresolved items are listed separately below.`
    );
  }

  // Deliverables section fills from confirmed deliverables only
  for (const d of deliverables) {
    if (d.status === 'CONFIRMED' && d.title?.trim()) {
      buckets.deliverables.push(d.title.trim());
    }
  }

  const values = {};
  for (const section of BRIEF_SECTIONS) {
    const lines = buckets[section.key];
    if (lines.length === 0) {
      values[section.key] = TBC_TEXT;
    } else if (section.key === 'overview' && lines.length === 1) {
      values[section.key] = lines[0];
    } else {
      values[section.key] = lines.map((l) => `- ${l}`).join('\n');
    }
  }
  return values;
}

export function formatBriefPlainText({
  title,
  sectionValues,
  unclearItems = [],
  missingItems = [],
}) {
  const lines = [title.toUpperCase(), '='.repeat(Math.min(title.length, 48)), ''];

  for (const section of BRIEF_SECTIONS) {
    const val = (sectionValues[section.key] || '').trim() || TBC_TEXT;
    lines.push(`${section.label.toUpperCase()}`);
    lines.push(val);
    lines.push('');
  }

  lines.push('UNCLEAR (NEEDS CLARIFICATION)');
  if (unclearItems.length === 0) {
    lines.push('None.');
  } else {
    unclearItems.forEach((item) => lines.push(`- ${item.text}`));
  }
  lines.push('');

  lines.push('MISSING DETAILS');
  if (missingItems.length === 0) {
    lines.push('None.');
  } else {
    missingItems.forEach((item) => {
      const label = item.title || item.text;
      lines.push(`- ${label}${item.reason ? `: ${item.reason}` : ''}`);
    });
  }

  return lines.join('\n').trim();
}

export function formatBriefMarkdown({
  title,
  sectionValues,
  unclearItems = [],
  missingItems = [],
}) {
  const lines = [`# ${title}`, ''];

  for (const section of BRIEF_SECTIONS) {
    const val = (sectionValues[section.key] || '').trim() || TBC_TEXT;
    lines.push(`## ${section.label}`);
    lines.push(val);
    lines.push('');
  }

  lines.push('## Unclear (Needs Clarification)');
  if (unclearItems.length === 0) {
    lines.push('_None._');
  } else {
    unclearItems.forEach((item) => lines.push(`- ${item.text}`));
  }
  lines.push('');

  lines.push('## Missing Details');
  if (missingItems.length === 0) {
    lines.push('_None._');
  } else {
    missingItems.forEach((item) => {
      const label = item.title || item.text;
      lines.push(`- **${label}**${item.reason ? ` — ${item.reason}` : ''}`);
    });
  }

  return lines.join('\n').trim();
}

export function formatChecklistMarkdown(checklistItems) {
  if (!checklistItems.length) return '- [ ] No deliverables added yet';
  return checklistItems
    .map((item) => {
      const box = item.checked ? '[x]' : '[ ]';
      const suffix = item.status === 'TBC' ? ' (to be confirmed)' : '';
      return `- ${box} ${item.title.trim()}${suffix}`;
    })
    .join('\n');
}

export function buildClientMessage(questions, projectType = 'project') {
  const included = questions.filter((q) => q.included && q.question.trim());
  if (included.length === 0) {
    return `Hi,\n\nThanks for sharing the details for your ${projectType}. Everything looks clear for now — I'll follow up with the next steps shortly.\n\nBest,`;
  }

  const numbered = included
    .map((q, idx) => `${idx + 1}. ${q.question.trim()}`)
    .join('\n');

  return [
    'Hi,',
    '',
    `Thanks for sharing the details for your ${projectType}! Before I finalize the brief and timeline, could you please confirm a few quick questions?`,
    '',
    numbered,
    '',
    'Once I have these details, I can send over the final scope and next steps.',
    '',
    'Thanks!',
  ].join('\n');
}

export const QUESTION_PRIORITY_GROUPS = [
  { key: 'HIGH', label: 'Must answer first', badge: 'border-red-200 bg-red-50 text-red-700' },
  { key: 'MEDIUM', label: 'Should answer', badge: 'border-amber-200 bg-amber-50 text-amber-800' },
  { key: 'LOW', label: 'Can wait', badge: 'border-green-200 bg-green-50 text-green-800' },
];
