import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  FlaskConical,
  HelpCircle,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  buildAllTestCasesMarkdown,
  buildSingleTestCaseMarkdown,
} from '../utils/testCasesMarkdown.js';

const TYPE_CHIP_META = {
  functional: {
    label: 'functional',
    icon: CheckCircle2,
    chipClass: 'border border-[#B8DCD8] bg-[#E6F2F1] text-[#055651]',
  },
  negative: {
    label: 'negative',
    icon: ShieldAlert,
    chipClass: 'border border-rose-300 bg-rose-50 text-rose-800',
  },
  edge: {
    label: 'edge',
    icon: AlertCircle,
    chipClass: 'border border-[#CBD5E1] bg-[#EEF2F6] text-[#142131]',
  },
};

async function copyTextWithFallback(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

function TypeChip({ type }) {
  const meta = TYPE_CHIP_META[type] || TYPE_CHIP_META.functional;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.chipClass}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

function TestCasesSkeletonLoader() {
  return (
    <div
      aria-busy="true"
      aria-label="Generating draft test cases"
      className="space-y-6"
    >
      <div className="rounded-2xl border border-[#E4DFD5] bg-white p-6 shadow-[0_10px_30px_-14px_rgba(20,33,49,0.12)]">
        <div className="space-y-2 border-b border-[#EFEBE3] pb-4">
          <div className="h-5 w-72 max-w-full animate-pulse rounded bg-[#E4DFD5] motion-reduce:animate-none" />
          <div className="h-3.5 w-52 animate-pulse rounded bg-[#F5F2EB] motion-reduce:animate-none" />
        </div>
        <div className="divide-y divide-[#EFEBE3]">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 py-4">
              <div className="h-4 w-64 max-w-full animate-pulse rounded bg-[#F5F2EB] motion-reduce:animate-none" />
              <div className="h-6 w-24 animate-pulse rounded-full bg-[#EBE6DC] motion-reduce:animate-none" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TestCaseRow({
  testCase,
  requirement,
  expanded,
  onToggleExpand,
  onChange,
  onDelete,
  onCopyOne,
}) {
  const baseId = useId();
  const [copiedOne, setCopiedOne] = useState(false);

  useEffect(() => {
    if (!copiedOne) return undefined;
    const timer = setTimeout(() => setCopiedOne(false), 1800);
    return () => clearTimeout(timer);
  }, [copiedOne]);

  const handleCopyClick = async () => {
    const ok = await onCopyOne(testCase, requirement);
    if (ok) setCopiedOne(true);
  };

  const preconditionsText = Array.isArray(testCase.preconditions)
    ? testCase.preconditions.join('\n')
    : '';
  const steps = Array.isArray(testCase.steps) && testCase.steps.length > 0
    ? testCase.steps
    : [''];

  const handleStepChange = (stepIdx, nextValue) => {
    const updated = [...steps];
    updated[stepIdx] = nextValue;
    onChange({ ...testCase, steps: updated });
  };

  const handleAddStep = () => {
    onChange({ ...testCase, steps: [...steps, ''] });
  };

  const handleRemoveStep = (stepIdx) => {
    if (steps.length <= 1) return;
    onChange({
      ...testCase,
      steps: steps.filter((_, idx) => idx !== stepIdx),
    });
  };

  return (
    <div className="transition-colors">
      {/* Row Summary */}
      <div className="flex flex-col gap-2.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onToggleExpand}
          className="flex min-h-[40px] min-w-0 flex-1 items-start gap-2.5 rounded-[10px] py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 sm:items-center"
        >
          {expanded ? (
            <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-[#087F78] sm:mt-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-[#55606E] sm:mt-0" aria-hidden="true" />
          )}

          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className="max-w-[65ch] text-sm font-medium text-[#142131]">
              {testCase.title || 'Untitled test case'}
            </span>
            <TypeChip type={testCase.type} />
            {testCase.needsConfirmation && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Needs client confirmation</span>
              </span>
            )}
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5 pl-6 sm:pl-0">
          <button
            type="button"
            onClick={handleCopyClick}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-[#E4DFD5] bg-white px-3 py-1.5 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2"
          >
            {copiedOne ? (
              <Check className="h-3.5 w-3.5 text-[#087F78]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#55606E]" aria-hidden="true" />
            )}
            <span>{copiedOne ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete test case ${testCase.title || ''}`}
            title="Delete test case"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[10px] text-[#55606E] transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Inline Expanded QA Editor */}
      {expanded && (
        <div className="space-y-4 border-t border-[#EFEBE3] bg-[#FAF9F6]/70 px-5 py-5 sm:px-7">
          {testCase.needsConfirmation && (
            <div className="flex flex-col gap-2 rounded-xl border border-dashed border-amber-300 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-2">
                <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="font-semibold">Needs client confirmation</p>
                  <label htmlFor={`${baseId}-note`} className="sr-only">
                    Confirmation note
                  </label>
                  <input
                    id={`${baseId}-note`}
                    type="text"
                    value={testCase.confirmationNote || ''}
                    onChange={(e) =>
                      onChange({ ...testCase, confirmationNote: e.target.value })
                    }
                    placeholder="What needs client confirmation?"
                    className="w-full rounded-[10px] border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-[#142131] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...testCase,
                    needsConfirmation: false,
                    confirmationNote: null,
                  })
                }
                className="inline-flex min-h-[40px] items-center rounded-[10px] px-2.5 py-1 text-xs font-semibold text-amber-900 underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
              >
                Mark confirmed
              </button>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <div>
              <label
                htmlFor={`${baseId}-title`}
                className="mb-1.5 block text-xs font-semibold text-[#142131]"
              >
                Title
              </label>
              <input
                id={`${baseId}-title`}
                type="text"
                value={testCase.title || ''}
                onChange={(e) => onChange({ ...testCase, title: e.target.value })}
                className="w-full rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-1"
              />
            </div>

            <div>
              <label
                htmlFor={`${baseId}-type`}
                className="mb-1.5 block text-xs font-semibold text-[#142131]"
              >
                Type
              </label>
              <select
                id={`${baseId}-type`}
                value={testCase.type || 'functional'}
                onChange={(e) => onChange({ ...testCase, type: e.target.value })}
                className="w-full min-h-[40px] rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-1"
              >
                <option value="functional">functional</option>
                <option value="negative">negative</option>
                <option value="edge">edge</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor={`${baseId}-preconditions`}
              className="mb-1.5 block text-xs font-semibold text-[#142131]"
            >
              Preconditions <span className="font-normal text-[#55606E]">(one per line)</span>
            </label>
            <textarea
              id={`${baseId}-preconditions`}
              rows={Math.max(2, Math.min(5, preconditionsText.split('\n').length))}
              value={preconditionsText}
              onChange={(e) =>
                onChange({
                  ...testCase,
                  preconditions: e.target.value.split('\n'),
                })
              }
              placeholder="Optional preconditions..."
              className="w-full max-w-[72ch] rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-1"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#142131]">Steps</span>
              <button
                type="button"
                onClick={handleAddStep}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-[10px] px-2.5 py-1 text-xs font-semibold text-[#087F78] hover:bg-[#E6F2F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add step
              </button>
            </div>

            <ol className="space-y-2">
              {steps.map((step, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E6F2F1] text-xs font-bold tabular-nums text-[#055651]">
                    {idx + 1}
                  </span>
                  <label htmlFor={`${baseId}-step-${idx}`} className="sr-only">
                    Step {idx + 1}
                  </label>
                  <input
                    id={`${baseId}-step-${idx}`}
                    type="text"
                    value={step}
                    onChange={(e) => handleStepChange(idx, e.target.value)}
                    placeholder={`Step ${idx + 1}`}
                    className="min-w-0 flex-1 rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-1"
                  />
                  {steps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveStep(idx)}
                      aria-label={`Remove step ${idx + 1}`}
                      className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-[10px] text-[#55606E] hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </div>

          <div>
            <label
              htmlFor={`${baseId}-expected`}
              className="mb-1.5 block text-xs font-semibold text-[#142131]"
            >
              Expected result
            </label>
            <textarea
              id={`${baseId}-expected`}
              rows={2}
              value={testCase.expectedResult || ''}
              onChange={(e) =>
                onChange({ ...testCase, expectedResult: e.target.value })
              }
              className="w-full max-w-[72ch] rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-1"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function TestCasesSection({
  projectTitle = 'Project',
  confirmedRequirements = [],
  testCaseData = null,
  loading = false,
  error = '',
  onGenerate,
  onChangeTestCases,
  onNotify,
}) {
  const [expandedIds, setExpandedIds] = useState({});
  const [copiedAll, setCopiedAll] = useState(false);
  const [liveMessage, setLiveMessage] = useState('');

  useEffect(() => {
    if (!copiedAll) return undefined;
    const timer = setTimeout(() => setCopiedAll(false), 2000);
    return () => clearTimeout(timer);
  }, [copiedAll]);

  const hasConfirmed = confirmedRequirements.length > 0;
  const testCases = Array.isArray(testCaseData?.testCases) ? testCaseData.testCases : [];
  const requirementsList =
    Array.isArray(testCaseData?.requirements) && testCaseData.requirements.length > 0
      ? testCaseData.requirements
      : confirmedRequirements.map((r) => ({
          id: r.id,
          text: r.text,
          originalQuote: r.originalQuote || null,
        }));
  const source = testCaseData?.source || null;
  const hasGenerated = Boolean(testCaseData);

  const toggleExpand = (localId) => {
    setExpandedIds((prev) => ({
      ...prev,
      [localId]: !prev[localId],
    }));
  };

  const handleCopyAll = async () => {
    if (testCases.length === 0) return;
    const md = buildAllTestCasesMarkdown({
      projectTitle,
      testCases,
      requirements: requirementsList,
    });
    const ok = await copyTextWithFallback(md);
    if (ok) {
      setCopiedAll(true);
      setLiveMessage('All test cases copied');
      onNotify?.('success', 'All test cases copied');
    } else {
      onNotify?.('error', 'Clipboard access was blocked by the browser.');
    }
  };

  const handleCopyOne = async (tc, req) => {
    const md = buildSingleTestCaseMarkdown(tc, req);
    const ok = await copyTextWithFallback(md);
    if (ok) {
      setLiveMessage('Test case copied');
      onNotify?.('success', 'Test case copied');
    } else {
      onNotify?.('error', 'Clipboard access was blocked by the browser.');
    }
    return ok;
  };

  const handleUpdateCase = (targetLocalId, updatedCase) => {
    onChangeTestCases(
      testCases.map((tc) => (tc.localId === targetLocalId ? updatedCase : tc))
    );
  };

  const handleDeleteCase = (targetLocalId) => {
    onChangeTestCases(testCases.filter((tc) => tc.localId !== targetLocalId));
    setLiveMessage('Test case deleted');
  };

  const handleAddCaseForRequirement = (requirementId) => {
    const newId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newCase = {
      localId: newId,
      requirementId,
      title: 'New draft test case',
      type: 'functional',
      preconditions: [],
      steps: ['Open the relevant area', 'Perform the action'],
      expectedResult: 'Behaviour matches confirmed requirement.',
      needsConfirmation: false,
      confirmationNote: null,
    };
    onChangeTestCases([...testCases, newCase]);
    setExpandedIds((prev) => ({ ...prev, [newId]: true }));
  };

  // Group test cases by requirement
  const grouped = requirementsList.map((req) => ({
    requirement: req,
    cases: testCases.filter((tc) => tc.requirementId === req.id),
  }));

  return (
    <div className="space-y-5">
      <div className="sr-only" aria-live="polite">
        {liveMessage}
      </div>

      {/* Header & Action Toolbar */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 max-w-[68ch]">
          <h3 className="font-display text-lg font-bold text-[#142131]">
            Draft test cases
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-[#55606E]">
            Generated strictly from Confirmed requirements so QA and stakeholders can review coverage before execution.
          </p>
        </div>

        {hasGenerated && (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5 md:justify-end">
            <button
              type="button"
              onClick={handleCopyAll}
              disabled={testCases.length === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#142131] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {copiedAll ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              Copy all
            </button>

            <button
              type="button"
              onClick={onGenerate}
              disabled={loading || !hasConfirmed}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#D7D1C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4 text-[#087F78]" aria-hidden="true" />
              )}
              Generate test cases
            </button>
          </div>
        )}
      </div>

      {/* Slim Draft Banner + Fallback Notice */}
      {hasGenerated && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] px-4 py-2.5 text-xs text-[#142131]">
            <span>Draft test cases for team review. Check them before use.</span>
            <span className="font-semibold tabular-nums text-[#55606E]">
              {testCases.length} {testCases.length === 1 ? 'case' : 'cases'}
            </span>
          </div>

          {source === 'fallback' && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
              <span>AI was unavailable. Basic template test cases were generated.</span>
            </div>
          )}
        </div>
      )}

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">Unable to generate draft test cases</p>
              <p className="mt-0.5 text-xs text-rose-800">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGenerate}
            disabled={!hasConfirmed || loading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-900 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <TestCasesSkeletonLoader />
      ) : !hasGenerated ? (
        /* Empty State */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-14 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DCEAE8] bg-[#E6F2F1] text-[#087F78]">
            <FlaskConical className="h-6 w-6" aria-hidden="true" />
          </div>
          <h4 className="font-display text-base font-bold text-[#142131]">
            No draft test cases generated yet
          </h4>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#55606E]">
            {hasConfirmed
              ? `Generate editable QA test cases for your ${confirmedRequirements.length} Confirmed requirement${confirmedRequirements.length === 1 ? '' : 's'}.`
              : 'Test cases are generated from Confirmed requirements only. Confirm at least one requirement in the Requirements tab first.'}
          </p>
          <button
            type="button"
            onClick={onGenerate}
            disabled={!hasConfirmed || loading}
            className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-[10px] bg-[#087F78] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#066963] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Generate test cases
          </button>
        </div>
      ) : (
        /* QA Sheet Grouped by Requirement */
        <div className="space-y-6">
          {grouped.map(({ requirement, cases }) => (
            <section
              key={requirement.id}
              className="overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-[0_8px_24px_-14px_rgba(20,33,49,0.1)]"
            >
              {/* Sticky Requirement Header */}
              <header className="sticky top-0 z-10 flex flex-col gap-3 border-b border-[#E4DFD5] bg-[#FAF9F6]/95 px-5 py-3.5 backdrop-blur-sm sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="max-w-[70ch] font-display text-sm font-semibold text-[#142131]">
                      {requirement.text}
                    </h4>
                    <span className="rounded-full border border-[#E4DFD5] bg-white px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#55606E]">
                      {cases.length}
                    </span>
                  </div>
                  {requirement.originalQuote && (
                    <blockquote className="max-w-[70ch] border-l-2 border-[#087F78] pl-3 text-xs italic leading-relaxed text-[#55606E]">
                      &ldquo;{requirement.originalQuote}&rdquo;
                    </blockquote>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleAddCaseForRequirement(requirement.id)}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 self-start rounded-[10px] px-3 py-1.5 text-xs font-semibold text-[#087F78] transition-colors hover:bg-[#E6F2F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add test case
                </button>
              </header>

              {/* Expandable Inline Rows */}
              {cases.length === 0 ? (
                <div className="px-5 py-5 text-xs italic text-[#55606E]">
                  No test cases in this group yet. Use Add test case to create one.
                </div>
              ) : (
                <div className="divide-y divide-[#EFEBE3]">
                  {cases.map((tc) => (
                    <TestCaseRow
                      key={tc.localId}
                      testCase={tc}
                      requirement={requirement}
                      expanded={Boolean(expandedIds[tc.localId])}
                      onToggleExpand={() => toggleExpand(tc.localId)}
                      onChange={(updated) => handleUpdateCase(tc.localId, updated)}
                      onDelete={() => handleDeleteCase(tc.localId)}
                      onCopyOne={handleCopyOne}
                    />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
