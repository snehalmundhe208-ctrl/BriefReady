/**
 * Pure, dependency-free ESM Markdown builders for draft QA test cases.
 */

export function buildSingleTestCaseMarkdown(testCase, requirement = null) {
  if (!testCase) return '';

  const lines = [];
  const title = testCase.title || 'Untitled test case';
  const typeLabel = testCase.type || 'functional';
  lines.push(`### ${title}`);
  lines.push(`- **Type:** ${typeLabel}`);

  if (requirement?.text) {
    lines.push(`- **Requirement:** ${requirement.text}`);
  }

  if (testCase.needsConfirmation) {
    const note = testCase.confirmationNote
      ? ` — ${testCase.confirmationNote}`
      : '';
    lines.push(`- **Needs client confirmation:** Yes${note}`);
  }

  const preconditions = Array.isArray(testCase.preconditions)
    ? testCase.preconditions.filter(Boolean)
    : [];
  if (preconditions.length > 0) {
    lines.push('');
    lines.push('**Preconditions:**');
    for (const item of preconditions) {
      lines.push(`- ${item}`);
    }
  }

  const steps = Array.isArray(testCase.steps)
    ? testCase.steps.filter(Boolean)
    : [];
  if (steps.length > 0) {
    lines.push('');
    lines.push('**Steps:**');
    steps.forEach((step, idx) => {
      lines.push(`${idx + 1}. ${step}`);
    });
  }

  lines.push('');
  lines.push(`**Expected result:** ${testCase.expectedResult || 'To be confirmed'}`);

  return lines.join('\n');
}

export function buildAllTestCasesMarkdown({
  projectTitle = 'Project',
  testCases = [],
  requirements = [],
}) {
  const lines = [
    `# ${projectTitle} — Draft test cases`,
    '',
    '> Draft test cases for team review. Check them before use.',
  ];

  const cases = Array.isArray(testCases) ? testCases : [];
  const reqs = Array.isArray(requirements) ? requirements : [];

  if (cases.length === 0) {
    lines.push('');
    lines.push('_No draft test cases generated yet._');
    return lines.join('\n');
  }

  const byReqId = new Map();
  for (const tc of cases) {
    const key = tc.requirementId || '__unassigned__';
    if (!byReqId.has(key)) byReqId.set(key, []);
    byReqId.get(key).push(tc);
  }

  const reqOrder = [];
  const seenReqIds = new Set();
  for (const req of reqs) {
    if (req?.id && byReqId.has(req.id)) {
      reqOrder.push(req);
      seenReqIds.add(req.id);
    }
  }
  for (const [reqId] of byReqId.entries()) {
    if (!seenReqIds.has(reqId)) {
      reqOrder.push({ id: reqId, text: 'Confirmed requirement', originalQuote: null });
    }
  }

  for (const req of reqOrder) {
    const groupCases = byReqId.get(req.id) || [];
    if (groupCases.length === 0) continue;

    lines.push('');
    lines.push(`## ${req.text}`);
    if (req.originalQuote) {
      lines.push(`> "${req.originalQuote}"`);
    }

    for (const tc of groupCases) {
      lines.push('');
      lines.push(buildSingleTestCaseMarkdown(tc, null));
    }
  }

  return lines.join('\n');
}
