import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
} from 'lucide-react';

function formatTimestamp(iso) {
  if (!iso) return 'N/A';
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function FinalBriefSection({
  project,
  brief,
  hasRequirements,
  generating,
  exporting,
  onGenerateBrief,
  onExportPdf,
}) {
  const confirmed = Array.isArray(brief?.confirmedRequirements)
    ? brief.confirmedRequirements
    : [];
  const deliverables = Array.isArray(brief?.deliverables)
    ? brief.deliverables
    : [];
  const unresolved = Array.isArray(brief?.unresolvedRequirements)
    ? brief.unresolvedRequirements
    : [];
  const questions = Array.isArray(brief?.clientQuestions)
    ? brief.clientQuestions
    : [];

  return (
    <div className="space-y-5">
      {/* Action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#142131]">
            Final Project Brief
          </h3>
          <p className="text-xs text-[#55606E]">
            Generated strictly from your latest saved requirements and approved client responses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onGenerateBrief}
            disabled={generating || !hasRequirements}
            title={
              !hasRequirements
                ? 'Add or analyze requirements before generating a brief'
                : 'Generate brief from latest saved requirements'
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[#142131] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            {brief ? 'Regenerate Brief' : 'Generate Final Brief'}
          </button>

          <button
            type="button"
            onClick={onExportPdf}
            disabled={!brief || exporting}
            title={
              !brief
                ? 'Generate the final brief first to enable PDF export'
                : 'Download shareable PDF document'
            }
            className="inline-flex items-center gap-2 rounded-xl border border-[#087F78] bg-[#087F78] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066963] disabled:cursor-not-allowed disabled:border-[#D7D1C5] disabled:bg-[#EBE6DC] disabled:text-[#7B8490]"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {exporting ? 'Exporting PDF…' : 'Export PDF'}
          </button>
        </div>
      </div>

      {/* Empty brief state */}
      {!brief ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-16 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DCEAE8] bg-[#E6F2F1] text-[#087F78]">
            <FileText className="h-6 w-6" />
          </div>
          <h4 className="font-display text-base font-bold text-[#142131]">
            No final brief generated yet
          </h4>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#55606E]">
            Review your requirements and client responses, then click{' '}
            <span className="font-semibold text-[#142131]">Generate Final Brief</span>.
            Once generated, the <span className="font-semibold text-[#142131]">Export PDF</span>{' '}
            button will be enabled.
          </p>
        </div>
      ) : (
        /* Document-style brief preview */
        <article className="overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-[0_6px_24px_-12px_rgba(20,33,49,0.12)]">
          {/* Document Header */}
          <div className="border-b-4 border-[#087F78] bg-[#142131] px-6 py-6 text-white sm:px-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7FD3CD]">
                  BriefReady &middot; Structured Project Brief
                </p>
                <h4 className="mt-1.5 font-display text-2xl font-bold tracking-tight">
                  {brief.title}
                </h4>
                {project?.clientName && (
                  <p className="mt-1 text-xs text-slate-300">
                    Client: {project.clientName}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-right text-xs">
                <p className="font-semibold text-white">Version {brief.version}</p>
                <p className="text-[11px] text-slate-300">
                  {formatTimestamp(brief.generatedFromSnapshotAt || brief.updatedAt)}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-8 p-6 sm:p-8">
            {/* Project Description */}
            <section>
              <h5 className="text-xs font-bold uppercase tracking-[0.12em] text-[#087F78]">
                Project Overview
              </h5>
              <p className="mt-2 text-sm leading-relaxed text-[#384352]">
                {brief.description}
              </p>
            </section>

            {/* Confirmed Requirements */}
            <section>
              <div className="mb-3 flex items-center justify-between border-b border-[#EFEBE3] pb-2">
                <h5 className="flex items-center gap-2 font-display text-sm font-bold text-[#142131]">
                  <CheckCircle2 className="h-4 w-4 text-[#087F78]" />
                  Confirmed Requirements
                </h5>
                <span className="text-xs font-semibold text-[#55606E]">
                  {confirmed.length}
                </span>
              </div>

              {confirmed.length === 0 ? (
                <p className="text-xs italic text-[#7B8490]">
                  No confirmed requirements yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {confirmed.map((req, idx) => (
                    <li
                      key={req.id || idx}
                      className="rounded-xl border border-[#E4DFD5] border-l-4 border-l-[#087F78] bg-[#FAFDFD] px-4 py-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm text-[#142131]">{req.text}</p>
                        {req.isEdited && (
                          <span className="rounded-full border border-[#CBE4E1] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#087F78]">
                            Edited
                          </span>
                        )}
                      </div>
                      {req.originalQuote && (
                        <p className="mt-1.5 text-xs italic text-[#6B7685]">
                          Original quote: &ldquo;{req.originalQuote}&rdquo;
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Deliverables */}
            <section>
              <div className="mb-3 flex items-center justify-between border-b border-[#EFEBE3] pb-2">
                <h5 className="flex items-center gap-2 font-display text-sm font-bold text-[#142131]">
                  <Layers className="h-4 w-4 text-[#087F78]" />
                  Deliverables
                </h5>
                <span className="text-xs font-semibold text-[#55606E]">
                  {deliverables.length}
                </span>
              </div>

              {deliverables.length === 0 ? (
                <p className="text-xs italic text-[#7B8490]">
                  Deliverables will populate once confirmed requirements exist.
                </p>
              ) : (
                <ul className="grid gap-2.5 sm:grid-cols-2">
                  {deliverables.map((item, idx) => (
                    <li
                      key={`${typeof item === 'string' ? item : item.title}-${idx}`}
                      className="flex items-center gap-2.5 rounded-xl border border-[#E4DFD5] bg-[#F5F2EB]/60 px-3.5 py-2.5 text-sm font-medium text-[#142131]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#E6F2F1] text-[11px] font-bold text-[#087F78]">
                        {idx + 1}
                      </span>
                      {typeof item === 'string' ? item : item.title}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Unresolved Requirements */}
            <section>
              <div className="mb-3 flex items-center justify-between border-b border-[#EFEBE3] pb-2">
                <h5 className="flex items-center gap-2 font-display text-sm font-bold text-[#142131]">
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  Unresolved Requirements
                </h5>
                <span className="text-xs font-semibold text-[#55606E]">
                  {unresolved.length}
                </span>
              </div>

              {unresolved.length === 0 ? (
                <p className="text-xs font-medium text-[#087F78]">
                  All requirements are resolved and confirmed.
                </p>
              ) : (
                <ul className="space-y-2">
                  {unresolved.map((req, idx) => (
                    <li
                      key={req.id || idx}
                      className="flex flex-wrap items-start gap-2.5 rounded-xl border border-[#E4DFD5] bg-white px-4 py-3"
                    >
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          req.category === 'MISSING'
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {req.category}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-[#142131]">{req.text}</p>
                        {req.originalQuote && (
                          <p className="mt-1 text-xs italic text-[#7B8490]">
                            Original quote: &ldquo;{req.originalQuote}&rdquo;
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Client Questions & Responses */}
            <section>
              <div className="mb-3 flex items-center justify-between border-b border-[#EFEBE3] pb-2">
                <h5 className="font-display text-sm font-bold text-[#142131]">
                  Client Questions &amp; Responses
                </h5>
                <span className="text-xs font-semibold text-[#55606E]">
                  {questions.filter((q) => q.response?.responseText).length}/{questions.length} answered
                </span>
              </div>

              {questions.length === 0 ? (
                <p className="text-xs italic text-[#7B8490]">
                  No client questions recorded.
                </p>
              ) : (
                <ul className="space-y-3">
                  {questions.map((q, idx) => (
                    <li
                      key={q.id || idx}
                      className="rounded-xl border border-[#E4DFD5] bg-[#F5F2EB]/55 p-4"
                    >
                      <p className="text-sm font-semibold text-[#142131]">
                        Q{idx + 1}. {q.questionText}
                      </p>
                      {q.requirementText && (
                        <p className="mt-1 text-[11px] text-[#7B8490]">
                          Related: {q.requirementText}
                        </p>
                      )}
                      <div className="mt-2.5 rounded-lg border border-[#E4DFD5] bg-white px-3.5 py-2 text-sm text-[#384352]">
                        {q.response?.responseText ? (
                          q.response.responseText
                        ) : (
                          <span className="italic text-[#7B8490]">
                            Awaiting client response.
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </article>
      )}
    </div>
  );
}
