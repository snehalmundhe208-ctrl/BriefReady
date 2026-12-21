/**
 * Displays a real, data-driven brief clarity / readiness score computed
 * strictly from Confirmed, Unclear, and Missing requirement counts.
 */
export function BriefClarityBar({ confirmed = 0, unclear = 0, missing = 0, compact = false }) {
  const total = confirmed + unclear + missing;
  if (total === 0) return null;

  const clarityPct = Math.round((confirmed / total) * 100);
  const confirmedPct = (confirmed / total) * 100;
  const unclearPct = (unclear / total) * 100;
  const missingPct = (missing / total) * 100;

  const tone =
    clarityPct >= 75
      ? { label: 'Ready for brief', text: 'text-green-700', badge: 'border-green-200 bg-green-50 text-green-800' }
      : clarityPct >= 40
      ? { label: 'Needs follow-up', text: 'text-amber-700', badge: 'border-amber-200 bg-amber-50 text-amber-800' }
      : { label: 'Early draft', text: 'text-red-700', badge: 'border-red-200 bg-red-50 text-red-700' };

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#55606E]">
            Brief Clarity
          </span>
          <span className={`font-display text-sm font-bold tabular-nums ${tone.text}`}>
            {clarityPct}%
          </span>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tone.badge}`}>
          {tone.label}
        </span>
      </div>

      <div
        role="img"
        aria-label={`${confirmed} confirmed, ${unclear} unclear, ${missing} missing`}
        className="flex h-2 w-full overflow-hidden rounded-full bg-[#EFEBE3]"
      >
        {confirmedPct > 0 && (
          <div
            className="h-full bg-green-600 transition-all duration-300"
            style={{ width: `${confirmedPct}%` }}
          />
        )}
        {unclearPct > 0 && (
          <div
            className="h-full bg-amber-400 transition-all duration-300"
            style={{ width: `${unclearPct}%` }}
          />
        )}
        {missingPct > 0 && (
          <div
            className="h-full bg-red-500 transition-all duration-300"
            style={{ width: `${missingPct}%` }}
          />
        )}
      </div>
    </div>
  );
}
