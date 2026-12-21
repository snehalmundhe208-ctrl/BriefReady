import { useState } from 'react';
import {
  AlertTriangle,
  Flag,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';

const PRIORITY_ORDER = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

const PRIORITY_META = {
  HIGH: {
    label: 'High',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    accentClass: 'border-l-rose-400',
    activeBtnClass: 'border-rose-300 bg-rose-50 text-rose-700',
  },
  MEDIUM: {
    label: 'Medium',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    accentClass: 'border-l-amber-400',
    activeBtnClass: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  LOW: {
    label: 'Low',
    badgeClass: 'border-[#E4DFD5] bg-[#F5F2EB] text-[#55606E]',
    accentClass: 'border-l-[#9AA3AE]',
    activeBtnClass: 'border-[#142131] bg-[#142131] text-white',
  },
};

const CATEGORY_BADGES = {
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

const PRIORITY_SOURCE_META = {
  AI: {
    label: 'AI Suggested',
    className: 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]',
  },
  HEURISTIC: {
    label: 'AI Suggested (Heuristic)',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  MANUAL: {
    label: 'Manually Updated',
    className: 'border-[#D7D1C5] bg-white text-[#142131]',
  },
};

const ANALYSIS_SOURCE_LABELS = {
  gemini: 'Gemini AI',
  openai: 'OpenAI',
  heuristic: 'Heuristic',
};

function PriorityCard({ requirement, onUpdatePriority, busyId }) {
  const isBusy = busyId === requirement.id;
  const currentPriority = requirement.priority;
  const priorityMeta = currentPriority ? PRIORITY_META[currentPriority] : null;
  const categoryMeta =
    CATEGORY_BADGES[requirement.category] || CATEGORY_BADGES.UNCLEAR;
  const sourceMeta = requirement.prioritySource
    ? PRIORITY_SOURCE_META[requirement.prioritySource]
    : null;

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-[#E4DFD5] border-l-4 bg-white shadow-[0_1px_3px_rgba(20,33,49,0.03)] ${
        priorityMeta ? priorityMeta.accentClass : 'border-l-[#D7D1C5]'
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE3] bg-[#F5F2EB]/45 px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Assigned Priority Badge */}
          {priorityMeta ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${priorityMeta.badgeClass}`}
            >
              <Flag className="h-3 w-3" />
              {priorityMeta.label} Priority
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-[#D7D1C5] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#7B8490]">
              Not Classified
            </span>
          )}

          {/* Preserved Confirmed / Unclear / Missing Status */}
          <span
            title="Requirement status remains separate from priority"
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${categoryMeta.className}`}
          >
            {categoryMeta.label}
          </span>

          {/* Priority Source */}
          {sourceMeta && (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sourceMeta.className}`}
            >
              {sourceMeta.label}
            </span>
          )}

          {/* Requirement ID */}
          <span
            title={`Requirement ID: ${requirement.id}`}
            className="rounded-full border border-[#E4DFD5] bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#55606E]"
          >
            ID: {requirement.id}
          </span>
        </div>

        {/* Manual priority switcher */}
        <div
          className="flex items-center gap-1.5"
          role="group"
          aria-label={`Change priority for requirement ${requirement.id}`}
        >
          {isBusy && (
            <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin text-[#087F78]" />
          )}
          {['HIGH', 'MEDIUM', 'LOW'].map((level) => {
            const meta = PRIORITY_META[level];
            const isSelected = currentPriority === level;
            return (
              <button
                key={level}
                type="button"
                disabled={isBusy || isSelected}
                onClick={() => onUpdatePriority(requirement.id, level)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                  isSelected
                    ? meta.activeBtnClass
                    : 'border-[#D7D1C5] bg-white text-[#55606E] hover:border-[#087F78] hover:bg-[#E6F2F1]/60 hover:text-[#066963] disabled:opacity-60'
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Card Body */}
      <div className="space-y-3 p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#55606E]">
            Requirement Description
          </p>
          <p className="mt-1 text-sm font-medium leading-relaxed text-[#142131]">
            {requirement.text}
          </p>
          {requirement.originalQuote && (
            <p className="mt-1.5 text-xs italic text-[#7B8490]">
              Original quote: &ldquo;{requirement.originalQuote}&rdquo;
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[#CBE4E1] bg-[#F2F9F8] px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#066963]">
            Reason for Priority
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[#142131]">
            {requirement.priorityReason ||
              'Click Classify Priorities above to generate a priority suggestion and explanation.'}
          </p>
        </div>
      </div>
    </article>
  );
}

export function PrioritySection({
  requirements = [],
  classifying = false,
  error = '',
  lastMeta = null,
  onClassifyPriorities,
  onUpdatePriority,
  onDismissError,
}) {
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [preserveManual, setPreserveManual] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const highCount = requirements.filter((r) => r.priority === 'HIGH').length;
  const mediumCount = requirements.filter((r) => r.priority === 'MEDIUM').length;
  const lowCount = requirements.filter((r) => r.priority === 'LOW').length;
  const unclassifiedCount = requirements.filter((r) => !r.priority).length;

  const sortedAndFiltered = [...requirements]
    .filter((r) => {
      if (priorityFilter === 'ALL') return true;
      return r.priority === priorityFilter;
    })
    .sort((a, b) => {
      const orderA = a.priority ? PRIORITY_ORDER[a.priority] : 3;
      const orderB = b.priority ? PRIORITY_ORDER[b.priority] : 3;
      if (orderA !== orderB) return orderA - orderB;
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    });

  const handlePriorityChange = async (requirementId, priority) => {
    setBusyId(requirementId);
    try {
      await onUpdatePriority(requirementId, priority);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header card in BriefReady Navy/Teal/Paper style */}
      <section className="overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-[0_1px_3px_rgba(20,33,49,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#087F78] bg-[#142131] px-6 py-4 text-white">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#7FD3CD]">
              <Flag className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7FD3CD]">
                Planning &amp; Delivery
              </p>
              <h3 className="font-display text-lg font-bold tracking-tight">
                Requirement Priority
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
                  ? 'Last run: Heuristic fallback'
                  : `Last run: ${ANALYSIS_SOURCE_LABELS[lastMeta.analysisSource] || 'Heuristic'}${
                      lastMeta.model ? ` (${lastMeta.model})` : ''
                    }`}
              </span>
            )}

            <button
              type="button"
              onClick={() => onClassifyPriorities(preserveManual)}
              disabled={classifying || requirements.length === 0}
              title={
                requirements.length === 0
                  ? 'Add or analyze requirements before classifying priorities'
                  : 'Classify extracted project requirements into High, Medium, and Low priority'
              }
              className="inline-flex items-center gap-2 rounded-xl bg-[#087F78] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066963] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {classifying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {classifying ? 'Classifying…' : 'Classify Priorities'}
            </button>
          </div>
        </div>

        {/* Description & summary metrics */}
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-3xl text-xs leading-relaxed text-[#55606E]">
              Classifies extracted project requirements into{' '}
              <span className="font-semibold text-[#142131]">High</span>,{' '}
              <span className="font-semibold text-[#142131]">Medium</span>, and{' '}
              <span className="font-semibold text-[#142131]">Low</span> priority to guide delivery order.
              Requirement statuses (<span className="font-medium text-[#142131]">Confirmed / Unclear / Missing</span>)
              and original descriptions remain unchanged.
            </p>

            <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs text-[#55606E]">
              <input
                type="checkbox"
                checked={preserveManual}
                onChange={(e) => setPreserveManual(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#D7D1C5] text-[#087F78] focus:ring-[#087F78]"
              />
              Preserve manual overrides
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] px-4 py-3">
              <p className="font-display text-xl font-bold text-[#142131]">
                {requirements.length}
              </p>
              <p className="text-xs font-medium text-[#55606E]">
                Total{unclassifiedCount > 0 ? ` (${unclassifiedCount} pending)` : ''}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 px-4 py-3">
              <p className="font-display text-xl font-bold text-rose-700">
                {highCount}
              </p>
              <p className="text-xs font-medium text-rose-700/90">
                High Priority
              </p>
            </div>
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3">
              <p className="font-display text-xl font-bold text-amber-800">
                {mediumCount}
              </p>
              <p className="text-xs font-medium text-amber-800/90">
                Medium Priority
              </p>
            </div>
            <div className="rounded-xl border border-[#E4DFD5] bg-[#F5F2EB] px-4 py-3">
              <p className="font-display text-xl font-bold text-[#55606E]">
                {lowCount}
              </p>
              <p className="text-xs font-medium text-[#55606E]">
                Low Priority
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
              <p className="font-semibold">Priority classification error</p>
              <p className="text-xs text-rose-700">{error}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onClassifyPriorities(preserveManual)}
              disabled={classifying || requirements.length === 0}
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
      {requirements.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: `All (${requirements.length})` },
            { id: 'HIGH', label: `High (${highCount})` },
            { id: 'MEDIUM', label: `Medium (${mediumCount})` },
            { id: 'LOW', label: `Low (${lowCount})` },
          ].map((filter) => {
            const isActive = priorityFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setPriorityFilter(filter.id)}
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
      {classifying ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E4DFD5] bg-white px-6 py-16 text-center">
          <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#087F78]" />
          <h4 className="font-display text-base font-bold text-[#142131]">
            Classifying requirement priorities…
          </h4>
          <p className="mt-1 max-w-md text-xs text-[#55606E]">
            Evaluating {requirements.length} project requirement
            {requirements.length === 1 ? '' : 's'} without modifying original descriptions or Confirmed / Unclear / Missing statuses.
          </p>
        </div>
      ) : requirements.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#CBE4E1] bg-[#E6F2F1] text-[#087F78]">
            <Sparkles className="h-6 w-6" />
          </div>
          <h4 className="font-display text-base font-bold text-[#142131]">
            No requirements to prioritize yet
          </h4>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#55606E]">
            Analyze client notes or add requirements manually, then priorities will be classified into{' '}
            <span className="font-semibold text-[#142131]">High</span>,{' '}
            <span className="font-semibold text-[#142131]">Medium</span>, and{' '}
            <span className="font-semibold text-[#142131]">Low</span>.
          </p>
        </div>
      ) : sortedAndFiltered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-10 text-center text-xs text-[#55606E]">
          No requirements match the selected priority filter (
          {priorityFilter.charAt(0) + priorityFilter.slice(1).toLowerCase()}).
        </div>
      ) : (
        <div className="space-y-4">
          {sortedAndFiltered.map((req) => (
            <PriorityCard
              key={req.id}
              requirement={req}
              onUpdatePriority={handlePriorityChange}
              busyId={busyId}
            />
          ))}
        </div>
      )}
    </div>
  );
}
