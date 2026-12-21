import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { computeCoverage } from '../utils/coverage.js';

const STATUS_CHIP_META = {
  Confirmed: {
    icon: CheckCircle2,
    chipClass: 'border border-[#B8DCD8] bg-[#E6F2F1] text-[#055651]',
  },
  Unclear: {
    icon: HelpCircle,
    chipClass: 'border border-amber-300 bg-amber-50 text-amber-900',
  },
  Missing: {
    icon: AlertCircle,
    chipClass: 'border border-rose-300 bg-rose-50 text-rose-800',
  },
};

const READINESS_META = {
  'Ready to scope': {
    icon: CheckCircle2,
    chipClass: 'border border-[#B8DCD8] bg-[#E6F2F1] text-[#055651]',
  },
  'Needs clarification': {
    icon: HelpCircle,
    chipClass: 'border border-amber-300 bg-amber-50 text-amber-900',
  },
  'Not ready to start': {
    icon: AlertCircle,
    chipClass: 'border border-rose-300 bg-rose-50 text-rose-800',
  },
};

function StatusChip({ status }) {
  const meta = STATUS_CHIP_META[status] || STATUS_CHIP_META.Missing;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${meta.chipClass}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

function CoverageSkeletonLoader() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading coverage analysis"
      className="space-y-6"
    >
      <div className="rounded-2xl border border-[#E4DFD5] bg-white p-6 shadow-[0_10px_30px_-14px_rgba(20,33,49,0.12)] sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex-1 space-y-3">
            <div className="h-5 w-48 animate-pulse rounded bg-[#E4DFD5] motion-reduce:animate-none" />
            <div className="h-4 w-full max-w-md animate-pulse rounded bg-[#F5F2EB] motion-reduce:animate-none" />
          </div>
          <div className="h-12 w-36 animate-pulse rounded-xl bg-[#EBE6DC] motion-reduce:animate-none" />
        </div>
        <div className="mt-6 h-4 w-full animate-pulse rounded-full bg-[#F5F2EB] motion-reduce:animate-none" />
        <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#EFEBE3] pt-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-10 animate-pulse rounded-lg bg-[#F5F2EB] motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function CoverageSection({
  requirements = [],
  loading = false,
  error = '',
  onRetry,
  onGoToRequirements,
  onFocusAnalyze,
}) {
  const [showCalculation, setShowCalculation] = useState(false);

  const coverage = computeCoverage(requirements);
  const { counts, percentages, decisions, needsAttention, readinessScore, readinessLabel } =
    coverage;

  const readinessMeta =
    READINESS_META[readinessLabel] || READINESS_META['Not ready to start'];
  const ReadinessIcon = readinessMeta.icon;

  const confirmedWidth = counts.total > 0 ? (counts.confirmed / counts.total) * 100 : 0;
  const unclearWidth = counts.total > 0 ? (counts.unclear / counts.total) * 100 : 0;
  const missingWidth = counts.total > 0 ? (counts.missing / counts.total) * 100 : 0;

  const barAriaLabel =
    counts.total === 0
      ? 'Requirement coverage: 0 requirements recorded'
      : `Requirement coverage across ${counts.total} requirements: ${counts.confirmed} Confirmed (${percentages.confirmed}%), ${counts.unclear} Unclear (${percentages.unclear}%), ${counts.missing} Missing (${percentages.missing}%)`;

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-900"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Unable to load coverage metrics</p>
            <p className="mt-0.5 text-xs text-rose-800">{error}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-900 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        )}
      </div>
    );
  }

  if (loading && requirements.length === 0) {
    return <CoverageSkeletonLoader />;
  }

  if (counts.total === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-14 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DCEAE8] bg-[#E6F2F1] text-[#087F78]">
          <Sparkles className="h-6 w-6" aria-hidden="true" />
        </div>
        <h3 className="font-display text-base font-bold text-[#142131]">
          Analyze project notes to see coverage
        </h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#55606E]">
          Paste client notes into the Client Notes &amp; Requirement Analysis box above or add requirements manually to measure readiness across key scope decisions.
        </p>
        {onFocusAnalyze && (
          <button
            type="button"
            onClick={onFocusAnalyze}
            className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-[10px] bg-[#087F78] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#066963] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Go to client notes analyzer
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Main Readiness & Segmented Bar Panel */}
      <section className="rounded-2xl border border-[#E4DFD5] bg-white p-6 shadow-[0_10px_30px_-14px_rgba(20,33,49,0.14)] sm:p-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 max-w-[65ch]">
            <h3 className="font-display text-lg font-bold text-[#142131]">
              Scope coverage and readiness
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[#55606E]">
              Tracks how many extracted requirements are confirmed versus waiting on client answers across six core project decisions.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-4">
            <div className="text-left md:text-right">
              <p className="font-display text-3xl font-bold tracking-tight tabular-nums text-[#142131] sm:text-4xl">
                {readinessScore}%
              </p>
              <p className="text-xs font-medium tabular-nums text-[#55606E]">
                {coverage.confirmedDecisionsCount}/{coverage.totalDecisionsCount} decisions confirmed
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${readinessMeta.chipClass}`}
            >
              <ReadinessIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{readinessLabel}</span>
            </span>
          </div>
        </div>

        {/* Large Segmented Horizontal Bar */}
        <div className="mt-6">
          <div
            role="img"
            aria-label={barAriaLabel}
            className="flex h-4 w-full overflow-hidden rounded-full bg-[#F5F2EB] ring-1 ring-inset ring-[#E4DFD5]"
          >
            {confirmedWidth > 0 && (
              <div
                style={{ width: `${confirmedWidth}%` }}
                className="h-full bg-[#087F78] transition-[width] duration-500 motion-reduce:transition-none"
                title={`Confirmed: ${counts.confirmed} (${percentages.confirmed}%)`}
              />
            )}
            {unclearWidth > 0 && (
              <div
                style={{ width: `${unclearWidth}%` }}
                className="h-full bg-amber-500 transition-[width] duration-500 motion-reduce:transition-none"
                title={`Unclear: ${counts.unclear} (${percentages.unclear}%)`}
              />
            )}
            {missingWidth > 0 && (
              <div
                style={{ width: `${missingWidth}%` }}
                className="h-full bg-rose-500 transition-[width] duration-500 motion-reduce:transition-none"
                title={`Missing: ${counts.missing} (${percentages.missing}%)`}
              />
            )}
          </div>
        </div>

        {/* Compact Summary Counts in One Row */}
        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#EFEBE3] pt-4 sm:gap-6">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#055651]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#087F78]" aria-hidden="true" />
              <CheckCircle2 className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
              <span>Confirmed</span>
            </span>
            <span className="font-display text-sm font-bold tabular-nums text-[#142131]">
              {counts.confirmed}{' '}
              <span className="font-sans text-xs font-medium text-[#55606E]">
                ({percentages.confirmed}%)
              </span>
            </span>
          </div>

          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
              <HelpCircle className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
              <span>Unclear</span>
            </span>
            <span className="font-display text-sm font-bold tabular-nums text-[#142131]">
              {counts.unclear}{' '}
              <span className="font-sans text-xs font-medium text-[#55606E]">
                ({percentages.unclear}%)
              </span>
            </span>
          </div>

          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500" aria-hidden="true" />
              <AlertCircle className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
              <span>Missing</span>
            </span>
            <span className="font-display text-sm font-bold tabular-nums text-[#142131]">
              {counts.missing}{' '}
              <span className="font-sans text-xs font-medium text-[#55606E]">
                ({percentages.missing}%)
              </span>
            </span>
          </div>
        </div>

        {/* Expandable Readiness Explanation */}
        <div className="mt-4 border-t border-[#EFEBE3] pt-3">
          <button
            type="button"
            aria-expanded={showCalculation}
            onClick={() => setShowCalculation((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] px-2 py-1 text-xs font-semibold text-[#087F78] transition-colors hover:bg-[#E6F2F1]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2"
          >
            {showCalculation ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
            How is this calculated?
          </button>

          {showCalculation && (
            <div className="mt-2 max-w-[72ch] rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] px-4 py-3 text-xs leading-relaxed text-[#55606E]">
              <p>
                <span className="font-semibold text-[#142131]">Formula:</span>{' '}
                Readiness score is the percentage of the six key decisions (Pages, Features, Content owner, Deadline, Budget, and Definition of done) that have at least one Confirmed requirement. Thresholds: under 40% is Not ready to start, 40% to 74% is Needs clarification, and 75% or above is Ready to scope.
              </p>
              <p className="mt-1.5">
                This score is a directional indicator of requirement coverage based on client evidence, not a delivery guarantee.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Key Decisions Ledger Table (flat secondary section) */}
      <section className="rounded-2xl border border-[#E4DFD5] bg-white p-6 sm:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-base font-bold text-[#142131]">
              Key decisions
            </h4>
            <p className="mt-0.5 text-xs text-[#55606E]">
              Evidence check across the six decisions needed before scoping work.
            </p>
          </div>
          <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold tabular-nums text-[#142131]">
            {coverage.confirmedDecisionsCount}/{coverage.totalDecisionsCount} confirmed
          </span>
        </div>

        <table className="w-full border-collapse text-left">
          <thead className="hidden border-b border-[#E4DFD5] text-xs font-semibold text-[#55606E] md:table-header-group">
            <tr>
              <th scope="col" className="py-2.5 pr-4 font-semibold">
                Decision
              </th>
              <th scope="col" className="py-2.5 pr-4 font-semibold">
                Status
              </th>
              <th scope="col" className="py-2.5 font-semibold">
                Client quote
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEBE3]">
            {decisions.map((item) => (
              <tr
                key={item.key}
                className="block py-4 md:table-row md:py-0"
              >
                <td className="block pb-2 font-display text-sm font-semibold text-[#142131] md:table-cell md:w-[190px] md:py-4 md:pr-4 md:align-top">
                  {item.label}
                </td>
                <td className="block pb-2 md:table-cell md:w-[150px] md:py-4 md:pr-4 md:align-top">
                  <StatusChip status={item.status} />
                </td>
                <td className="block md:table-cell md:py-4 md:align-top">
                  {item.quote ? (
                    <blockquote className="max-w-[70ch] border-l-2 border-[#087F78] pl-3 text-xs italic leading-relaxed text-[#55606E]">
                      &ldquo;{item.quote}&rdquo;
                    </blockquote>
                  ) : (
                    <span className="inline-block rounded-full border border-dashed border-amber-300 bg-amber-50/70 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                      To be confirmed
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Needs Attention Plain List */}
      <section className="border-t border-[#E4DFD5] pt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-base font-bold text-[#142131]">
              Needs attention
            </h4>
            <p className="mt-0.5 text-xs text-[#55606E]">
              Unclear and missing requirements that need client follow-up or confirmation.
            </p>
          </div>
          <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold tabular-nums text-[#142131]">
            {needsAttention.length}
          </span>
        </div>

        {needsAttention.length === 0 ? (
          <p className="text-sm font-medium text-[#055651]">
            All requirements are confirmed.
          </p>
        ) : (
          <ul className="divide-y divide-[#EFEBE3] rounded-2xl border border-[#E4DFD5] bg-white px-5 sm:px-6">
            {needsAttention.map((req, idx) => {
              const statusText = req.category === 'MISSING' ? 'Missing' : 'Unclear';
              return (
                <li
                  key={req.id || `${req.category}-${idx}`}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <StatusChip status={statusText} />
                    </div>
                    <p className="max-w-[70ch] text-sm font-medium text-[#142131]">
                      {req.text}
                    </p>
                    {req.originalQuote && (
                      <blockquote className="max-w-[70ch] border-l-2 border-[#087F78] pl-3 text-xs italic leading-relaxed text-[#55606E]">
                        &ldquo;{req.originalQuote}&rdquo;
                      </blockquote>
                    )}
                  </div>

                  {onGoToRequirements && (
                    <button
                      type="button"
                      onClick={onGoToRequirements}
                      className="inline-flex min-h-[40px] shrink-0 items-center self-start rounded-[10px] px-3 py-1.5 text-xs font-semibold text-[#087F78] transition-colors hover:bg-[#E6F2F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2"
                    >
                      Go to requirement
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
