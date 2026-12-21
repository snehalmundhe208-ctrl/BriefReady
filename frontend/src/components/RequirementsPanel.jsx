import { useId } from 'react';
import { AlertTriangle, CheckSquare, Loader2, Sparkles } from 'lucide-react';

const MAX_LENGTH = 5000;

const GROUPS = [
  {
    type: 'functional',
    label: 'Functional',
    description: 'What the system must do',
    badgeClass: 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]',
  },
  {
    type: 'non_functional',
    label: 'Non-functional',
    description: 'Quality, style, speed, or limits',
    badgeClass: 'border-[#D7D1C5] bg-[#F5F2EB] text-[#142131]',
  },
  {
    type: 'other',
    label: 'Other',
    description: 'Content, hosting, languages, or extras',
    badgeClass: 'border-[#E4DFD5] bg-white text-[#55606E]',
  },
];

export function RequirementsPanel({
  text,
  onTextChange,
  requirements,
  loading,
  error,
  hasAnalyzed,
  onAnalyze,
}) {
  const textareaId = useId();
  const helpId = useId();
  const trimmedLength = text.length;
  const overLimit = trimmedLength > MAX_LENGTH;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!loading && !overLimit && text.trim()) {
      onAnalyze();
    }
  };

  return (
    <section
      aria-labelledby="req-analyzer-heading"
      className="rounded-2xl border border-[#E4DFD5] bg-white p-5 shadow-[0_1px_3px_rgba(20,33,49,0.03)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3
            id="req-analyzer-heading"
            className="flex items-center gap-2 font-display text-base font-bold text-[#142131]"
          >
            <CheckSquare className="h-4 w-4 text-[#087F78]" aria-hidden="true" />
            AI Requirement Analyzer
          </h3>
          <p className="mt-1 text-xs text-[#55606E]">
            Paste a project description to list functional, non-functional, and other requirements. Session only—nothing is saved.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3" aria-busy={loading}>
        <div>
          <label
            htmlFor={textareaId}
            className="block text-xs font-semibold text-[#142131]"
          >
            Project description
          </label>
          <textarea
            id={textareaId}
            rows={4}
            value={text}
            onChange={(event) => onTextChange(event.target.value)}
            aria-describedby={helpId}
            placeholder="Example: Build a modern website quickly with a contact form and mobile support."
            className="mt-1.5 w-full rounded-xl border border-[#D7D1C5] bg-[#F5F2EB]/40 px-3.5 py-2.5 text-sm text-[#142131] placeholder:text-[#7A8490] focus-visible:border-[#087F78] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]/30"
          />
          <div className="mt-1 flex items-center justify-between gap-2 text-xs">
            <span id={helpId} className="text-[#55606E]">
              Every requirement is checked against your exact wording.
            </span>
            <span
              className={
                overLimit ? 'font-semibold text-rose-700' : 'text-[#55606E]'
              }
            >
              {trimmedLength} / {MAX_LENGTH}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="submit"
            disabled={loading || !text.trim() || overLimit}
            className="inline-flex items-center gap-2 rounded-xl bg-[#087F78] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#066963] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142131] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {loading ? 'Analysing…' : 'Analyse'}
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 flex items-center gap-2 rounded-xl border border-[#E4DFD5] bg-[#F5F2EB]/60 px-4 py-3 text-sm text-[#142131]"
        >
          <Loader2 className="h-4 w-4 animate-spin text-[#087F78]" aria-hidden="true" />
          Reading your project description…
        </div>
      )}

      {!loading && hasAnalyzed && !error && requirements.length === 0 && (
        <p
          role="status"
          aria-live="polite"
          className="mt-4 rounded-xl border border-dashed border-[#D7D1C5] bg-[#F5F2EB]/40 px-4 py-4 text-sm text-[#55606E]"
        >
          No clear requirements were found. Try adding more detail about pages, features, or goals.
        </p>
      )}

      {!loading && requirements.length > 0 && (
        <div className="mt-5 space-y-4" aria-live="polite">
          {GROUPS.map((group) => {
            const items = requirements.filter((item) => item.type === group.type);
            if (items.length === 0) return null;

            return (
              <div key={group.type} className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-bold ${group.badgeClass}`}
                  >
                    {group.label}
                  </span>
                  <span className="text-xs text-[#55606E]">
                    {group.description} ({items.length})
                  </span>
                </div>

                <ul className="space-y-2">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-xl border border-[#E4DFD5] bg-[#F5F2EB]/35 px-3.5 py-2.5"
                    >
                      <p className="text-sm font-medium text-[#142131]">
                        {item.text}
                      </p>
                      <p className="mt-1 text-xs text-[#55606E]">
                        <span className="font-semibold text-[#142131]">Quote:</span>{' '}
                        &ldquo;{item.quote}&rdquo;
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
