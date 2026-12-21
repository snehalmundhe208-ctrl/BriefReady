import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitCompareArrows,
  HelpCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

const REQUIREMENT_CATEGORY_BADGES = {
  CONFIRMED: {
    label: 'Confirmed',
    className: 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]',
  },
  UNCLEAR: {
    label: 'Unclear',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  MISSING: {
    label: 'Missing',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
  },
};

const CONFLICT_STATUS_META = {
  NEEDS_REVIEW: {
    label: 'Needs Review',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    accentClass: 'border-l-rose-400',
  },
  RESOLVED: {
    label: 'Resolved',
    badgeClass: 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]',
    accentClass: 'border-l-[#087F78]',
  },
};

const SOURCE_LABELS = {
  gemini: 'Gemini AI',
  openai: 'OpenAI',
  heuristic: 'Heuristic',
};

function formatDate(iso) {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return null;
  }
}

function RequirementBox({ label, requirement }) {
  const categoryMeta =
    REQUIREMENT_CATEGORY_BADGES[requirement?.category] ||
    REQUIREMENT_CATEGORY_BADGES.UNCLEAR;

  return (
    <div className="flex flex-col rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#55606E]">
          {label}
        </span>
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${categoryMeta.className}`}
        >
          {categoryMeta.label}
        </span>
      </div>
      <p className="text-sm font-medium leading-relaxed text-[#142131]">
        {requirement?.text || 'Requirement details unavailable.'}
      </p>
      {requirement?.originalQuote && (
        <p className="mt-2 text-xs italic text-[#7B8490]">
          Original quote: &ldquo;{requirement.originalQuote}&rdquo;
        </p>
      )}
    </div>
  );
}

function ConflictCard({ conflict, onUpdateStatus, busyId }) {
  const isBusy = busyId === conflict.id;
  const isResolved = conflict.status === 'RESOLVED';
  const statusMeta =
    CONFLICT_STATUS_META[conflict.status] || CONFLICT_STATUS_META.NEEDS_REVIEW;
  const sourceLabel = SOURCE_LABELS[conflict.analysisSource] || 'Heuristic';

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-[#E4DFD5] border-l-4 bg-white shadow-[0_1px_3px_rgba(20,33,49,0.03)] ${statusMeta.accentClass}`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE3] bg-[#F5F2EB]/45 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
          >
            {isResolved ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {statusMeta.label}
          </span>

          <span
            title={`Conflict ID: ${conflict.id}`}
            className="rounded-full border border-[#E4DFD5] bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#55606E]"
          >
            ID: {conflict.id}
          </span>

          <span className="rounded-full border border-[#E4DFD5] bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#55606E]">
            {sourceLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUpdateStatus(conflict.id, 'NEEDS_REVIEW')}
            disabled={isBusy || !isResolved}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
              !isResolved
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-[#D7D1C5] bg-white text-[#55606E] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60'
            }`}
          >
            {isBusy && isResolved && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            Needs Review
          </button>

          <button
            type="button"
            onClick={() => onUpdateStatus(conflict.id, 'RESOLVED')}
            disabled={isBusy || isResolved}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
              isResolved
                ? 'border border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]'
                : 'bg-[#087F78] text-white hover:bg-[#066963] disabled:opacity-60'
            }`}
          >
            {isBusy && !isResolved && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            Resolved
          </button>
        </div>
      </div>

      {/* Card Body */}
      <div className="space-y-4 p-5">
        {/* Both conflicting requirements (unchanged original text) */}
        <div className="grid gap-3 md:grid-cols-2">
          <RequirementBox
            label="First Requirement"
            requirement={conflict.firstRequirement}
          />
          <RequirementBox
            label="Second Requirement"
            requirement={conflict.secondRequirement}
          />
        </div>

        {/* Conflict Explanation */}
        <div className="rounded-xl border border-rose-200/80 bg-rose-50/55 px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-rose-700">
            Why These May Conflict
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[#142131]">
            {conflict.explanation}
          </p>
        </div>

        {/* Suggested Clarification Question */}
        <div className="rounded-xl border border-[#CBE4E1] bg-[#F2F9F8] px-4 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#066963]">
            <HelpCircle className="h-3.5 w-3.5 text-[#087F78]" />
            Suggested Clarification Question for Client
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[#142131]">
            {conflict.clarificationQuestion}
          </p>
        </div>

        {isResolved && conflict.resolvedAt && (
          <p className="text-[11px] text-[#7B8490]">
            Marked resolved on {formatDate(conflict.resolvedAt)}. Original requirements remain unchanged.
          </p>
        )}
      </div>
    </article>
  );
}

export function ConflictsSection({
  conflicts = [],
  requirements = [],
  detecting = false,
  error = '',
  lastMeta = null,
  onDetectConflicts,
  onUpdateConflictStatus,
  onDismissError,
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busyId, setBusyId] = useState(null);

  const eligibleRequirementsCount = requirements.filter(
    (r) => r.category !== 'MISSING'
  ).length;
  const needsReviewCount = conflicts.filter(
    (c) => c.status === 'NEEDS_REVIEW'
  ).length;
  const resolvedCount = conflicts.filter((c) => c.status === 'RESOLVED').length;

  const filteredConflicts = conflicts.filter((c) => {
    if (statusFilter === 'ALL') return true;
    return c.status === statusFilter;
  });

  const handleStatusChange = async (conflictId, status) => {
    setBusyId(conflictId);
    try {
      await onUpdateConflictStatus(conflictId, status);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header card in BriefReady Navy/Paper style */}
      <section className="overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-[0_1px_3px_rgba(20,33,49,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#087F78] bg-[#142131] px-6 py-4 text-white">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#7FD3CD]">
              <GitCompareArrows className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7FD3CD]">
                Quality Check
              </p>
              <h3 className="font-display text-lg font-bold tracking-tight">
                Requirement Conflict Detector
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {lastMeta && (
              <span
                title={lastMeta.providerError?.message || undefined}
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  lastMeta.fallbackUsed
                    ? 'border-amber-300/60 bg-amber-100/15 text-amber-200'
                    : 'border-white/20 bg-white/10 text-[#D7F1EE]'
                }`}
              >
                {lastMeta.fallbackUsed
                  ? 'Last check: Heuristic fallback'
                  : `Last check: ${SOURCE_LABELS[lastMeta.analysisSource] || 'Heuristic'}${
                      lastMeta.model ? ` (${lastMeta.model})` : ''
                    }`}
              </span>
            )}

            <button
              type="button"
              onClick={onDetectConflicts}
              disabled={detecting || eligibleRequirementsCount < 2}
              title={
                eligibleRequirementsCount < 2
                  ? 'Add or analyze at least 2 Confirmed or Unclear requirements to run conflict detection'
                  : 'Compare extracted project requirements for potential contradictions'
              }
              className="inline-flex items-center gap-2 rounded-xl bg-[#087F78] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066963] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {detecting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {detecting ? 'Checking Conflicts…' : 'Check for Conflicts'}
            </button>
          </div>
        </div>

        {/* Summary & explanation */}
        <div className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-[#55606E]">
            Compares your extracted project requirements to surface possible contradictions.{' '}
            <span className="font-semibold text-[#142131]">
              A flagged item is a potential conflict requiring verification
            </span>
            , not a confirmed error. Original requirement descriptions and their{' '}
            <span className="font-medium text-[#142131]">Confirmed / Unclear / Missing</span>{' '}
            classifications are never modified automatically.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] px-4 py-3">
              <p className="font-display text-xl font-bold text-[#142131]">
                {conflicts.length}
              </p>
              <p className="text-xs font-medium text-[#55606E]">
                Total Flagged
              </p>
            </div>
            <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 px-4 py-3">
              <p className="font-display text-xl font-bold text-rose-700">
                {needsReviewCount}
              </p>
              <p className="text-xs font-medium text-rose-700/90">
                Needs Review
              </p>
            </div>
            <div className="rounded-xl border border-[#CBE4E1] bg-[#E6F2F1] px-4 py-3">
              <p className="font-display text-xl font-bold text-[#066963]">
                {resolvedCount}
              </p>
              <p className="text-xs font-medium text-[#087F78]">
                Resolved
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Conflict detection error</p>
              <p className="text-xs text-rose-700">{error}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDetectConflicts}
              disabled={detecting || eligibleRequirementsCount < 2}
              className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              Retry
            </button>
            {onDismissError && (
              <button
                type="button"
                onClick={onDismissError}
                className="text-xs font-semibold opacity-75 hover:opacity-100"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter Pills */}
      {conflicts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: `All (${conflicts.length})` },
            { id: 'NEEDS_REVIEW', label: `Needs Review (${needsReviewCount})` },
            { id: 'RESOLVED', label: `Resolved (${resolvedCount})` },
          ].map((filter) => {
            const isActive = statusFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setStatusFilter(filter.id)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'border-[#142131] bg-[#142131] text-white'
                    : 'border-[#E4DFD5] bg-white text-[#55606E] hover:bg-[#F5F2EB] hover:text-[#142131]'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Loading State */}
      {detecting ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E4DFD5] bg-white px-6 py-16 text-center">
          <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#087F78]" />
          <h4 className="font-display text-base font-bold text-[#142131]">
            Comparing requirements for potential conflicts…
          </h4>
          <p className="mt-1 max-w-md text-xs text-[#55606E]">
            Reviewing {eligibleRequirementsCount} project requirement
            {eligibleRequirementsCount === 1 ? '' : 's'} without modifying your original descriptions.
          </p>
        </div>
      ) : conflicts.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#CBE4E1] bg-[#E6F2F1] text-[#087F78]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          {eligibleRequirementsCount < 2 ? (
            <>
              <h4 className="font-display text-base font-bold text-[#142131]">
                Need at least two requirements to compare
              </h4>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#55606E]">
                Analyze client notes or add at least two Confirmed or Unclear requirements, then click{' '}
                <span className="font-semibold text-[#142131]">Check for Conflicts</span>{' '}
                to detect potential contradictions.
              </p>
            </>
          ) : (
            <>
              <h4 className="font-display text-base font-bold text-[#142131]">
                No potential conflicts detected
              </h4>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#55606E]">
                No contradictory requirements are currently flagged for this project.
                Run <span className="font-semibold text-[#142131]">Check for Conflicts</span>{' '}
                anytime after adding or editing requirements.
              </p>
            </>
          )}
        </div>
      ) : filteredConflicts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-10 text-center text-xs text-[#55606E]">
          No conflicts match the selected filter ({statusFilter === 'NEEDS_REVIEW' ? 'Needs Review' : 'Resolved'}).
        </div>
      ) : (
        <div className="space-y-4">
          {filteredConflicts.map((conflict) => (
            <ConflictCard
              key={conflict.id}
              conflict={conflict}
              onUpdateStatus={handleStatusChange}
              busyId={busyId}
            />
          ))}
        </div>
      )}
    </div>
  );
}
