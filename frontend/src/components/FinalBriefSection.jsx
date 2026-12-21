import { useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileText,
  IndianRupee,
  Layers,
  Loader2,
  MessageSquareText,
  RefreshCw,
} from 'lucide-react';
import { copyTextToClipboard } from '../utils/clipboard.js';
import { usePreferences } from '../hooks/usePreferences.js';

const money = (value) =>
  `INR ${Number(value || 0).toLocaleString('en-IN')}`;

function formatSavedBrief(brief, estimates, asMarkdown = false) {
  const title = brief?.title || 'Project Brief';
  const confirmed = Array.isArray(brief?.confirmedRequirements) ? brief.confirmedRequirements : [];
  const deliverables = Array.isArray(brief?.deliverables) ? brief.deliverables : [];
  const unresolved = Array.isArray(brief?.unresolvedRequirements) ? brief.unresolvedRequirements : [];
  const unclear = unresolved.filter((r) => r.category === 'UNCLEAR');
  const missing = unresolved.filter((r) => r.category === 'MISSING');
  const questions = Array.isArray(brief?.clientQuestions) ? brief.clientQuestions : [];

  const h1 = asMarkdown ? `# ${title}` : title.toUpperCase();
  const h2 = (label) => (asMarkdown ? `## ${label}` : label.toUpperCase());

  const lines = [h1, '', h2('Executive Summary'), brief?.description || 'N/A', ''];

  lines.push(h2('Deliverables'));
  if (deliverables.length === 0) lines.push(asMarkdown ? '_None yet._' : 'None yet.');
  else deliverables.forEach((d) => lines.push(`- ${typeof d === 'string' ? d : d.title}`));
  lines.push('');

  lines.push(h2('Confirmed Requirements'));
  if (confirmed.length === 0) lines.push(asMarkdown ? '_None yet._' : 'None yet.');
  else confirmed.forEach((r) => lines.push(`- ${r.text}`));
  lines.push('');

  lines.push(h2('Unclear Requirements'));
  if (unclear.length === 0) lines.push(asMarkdown ? '_None._' : 'None.');
  else unclear.forEach((r) => lines.push(`- ${r.text}`));
  lines.push('');

  lines.push(h2('Missing Information'));
  if (missing.length === 0) lines.push(asMarkdown ? '_None._' : 'None.');
  else missing.forEach((r) => lines.push(`- ${r.text}`));
  lines.push('');

  lines.push(h2('Client Responses & Decisions'));
  if (questions.length === 0) lines.push(asMarkdown ? '_None._' : 'None.');
  else {
    questions.forEach((q, idx) => {
      lines.push(`Q${idx + 1}. ${q.questionText}`);
      lines.push(`   Decision: ${q.response?.responseText || 'Pending client response.'}`);
    });
  }
  lines.push('');

  lines.push(h2('Cost & Time Estimates'));
  lines.push(
    estimates?.cost
      ? `Cost: ${money(estimates.cost.minCost)} - ${money(estimates.cost.maxCost)}`
      : 'Cost: Not estimated yet'
  );
  lines.push(
    estimates?.time
      ? `Timeline: ${estimates.time.minDays}-${estimates.time.maxDays} calendar days`
      : 'Timeline: Not estimated yet'
  );

  return lines.join('\n').trim();
}

function formatTimestamp(iso) {
  if (!iso) return 'N/A';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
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
  const { preferences } = usePreferences();
  const [copiedMode, setCopiedMode] = useState(null);

  const estimates = {
    cost: brief?.estimates?.cost || project?.costEstimates?.[0] || null,
    time: brief?.estimates?.time || project?.timeEstimates?.[0] || null,
  };

  const handleCopyBrief = async (asMarkdown) => {
    if (!brief) return;
    const ok = await copyTextToClipboard(formatSavedBrief(brief, estimates, asMarkdown));
    if (ok) {
      setCopiedMode(asMarkdown ? 'md' : 'txt');
      setTimeout(() => setCopiedMode(null), 2000);
    }
  };

  const confirmed = Array.isArray(brief?.confirmedRequirements) ? brief.confirmedRequirements : [];
  const deliverables = Array.isArray(brief?.deliverables) ? brief.deliverables : [];
  const unresolved = Array.isArray(brief?.unresolvedRequirements) ? brief.unresolvedRequirements : [];
  const unclear = unresolved.filter((r) => r.category === 'UNCLEAR');
  const missing = unresolved.filter((r) => r.category === 'MISSING');
  const questions = Array.isArray(brief?.clientQuestions) ? brief.clientQuestions : [];
  const answeredCount = questions.filter((q) => q.response?.responseText).length;

  const nextSteps = [];
  if (unclear.length > 0) {
    nextSteps.push(
      `Clarify ${unclear.length} unclear requirement${unclear.length === 1 ? '' : 's'} with the client before locking final scope.`
    );
  }
  if (missing.length > 0) {
    nextSteps.push(
      `Collect ${missing.length} missing project detail${missing.length === 1 ? '' : 's'} (timeline, budget, roles, or integrations).`
    );
  }
  if (questions.length - answeredCount > 0) {
    nextSteps.push(
      `Follow up on ${questions.length - answeredCount} unanswered client question${
        questions.length - answeredCount === 1 ? '' : 's'
      }.`
    );
  }
  if (!estimates.cost || !estimates.time) {
    nextSteps.push('Generate and review cost and delivery timeline estimates.');
  }
  if (nextSteps.length === 0) {
    nextSteps.push(
      'All identified requirements and questions are resolved. Share this report for final client sign-off and kickoff.'
    );
  }

  return (
    <div className="space-y-5">
      {/* Document Editor Command Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4DFD5] bg-white px-5 py-3.5 shadow-[0_1px_2px_rgba(20,33,49,0.03)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-bold text-[#142131]">
              Project Scoping Report &amp; PDF Preview
            </h3>
            {brief && (
              <span className="rounded-md border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-800">
                v{brief.version}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#55606E]">
            On-screen preview matches the print-ready A4 PDF report structure.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {brief && (
            <>
              <button
                type="button"
                onClick={() => handleCopyBrief(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB]"
              >
                {copiedMode === 'txt' ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedMode === 'txt' ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => handleCopyBrief(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB]"
              >
                {copiedMode === 'md' ? <Check className="h-3.5 w-3.5 text-green-600" /> : <FileCode2 className="h-3.5 w-3.5" />}
                {copiedMode === 'md' ? 'Copied' : 'Markdown'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onGenerateBrief}
            disabled={generating || !hasRequirements}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#142131] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {brief ? 'Regenerate Brief' : 'Generate Brief'}
          </button>

          <button
            type="button"
            onClick={onExportPdf}
            disabled={!brief || exporting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087F78] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#066963] disabled:cursor-not-allowed disabled:bg-[#EBE6DC] disabled:text-[#7B8490]"
          >
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            {exporting ? 'Exporting PDF…' : 'Export A4 PDF'}
          </button>
        </div>
      </div>

      {!brief ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D5CFC2] bg-white px-6 py-16 text-center">
          <FileText className="mb-3 h-7 w-7 text-[#087F78]" />
          <h4 className="font-display text-base font-bold text-[#142131]">
            No scoping report generated yet
          </h4>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#55606E]">
            Review your requirements, client responses, and estimates, then click{' '}
            <span className="font-semibold text-[#142131]">Generate Brief</span> to preview and export the A4 PDF report.
          </p>
        </div>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-12">
          {/* Print-friendly A4 Document Preview */}
          <div className="rounded-xl border border-[#DFD9CC] bg-[#E8E4DA] p-4 sm:p-6 xl:col-span-8">
            <article className="mx-auto max-w-[760px] rounded-md border border-[#CBD5E1] bg-white px-6 py-8 shadow-[0_12px_36px_-18px_rgba(20,33,49,0.22)] sm:px-10 sm:py-10">
              {/* Editorial Letterhead */}
              <header className="border-b-2 border-[#087F78] pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded bg-[#142131] text-[10px] font-bold text-white">
                      BR
                    </span>
                    <span className="font-display text-sm font-bold text-[#142131]">
                      Brief<span className="text-[#087F78]">Ready</span>
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                    Project Scoping &amp; Requirement Report
                  </span>
                </div>
              </header>

              <h4 className="mt-5 font-display text-2xl font-bold tracking-tight text-[#142131]">
                {brief.title}
              </h4>

              {/* 4-Column Metadata Table */}
              <dl className="mt-4 grid grid-cols-2 divide-y divide-[#E2E8F0] border border-[#E2E8F0] bg-[#F8F7F4] text-xs sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-3 py-2.5">
                  <dt className="text-[10px] font-bold uppercase text-[#64748B]">Client</dt>
                  <dd className="mt-0.5 font-semibold text-[#142131]">
                    {project?.clientName || 'Not specified'}
                  </dd>
                </div>
                <div className="px-3 py-2.5">
                  <dt className="text-[10px] font-bold uppercase text-[#64748B]">Status</dt>
                  <dd className="mt-0.5 font-semibold text-[#142131]">
                    {project?.status || 'DRAFT'}
                  </dd>
                </div>
                <div className="px-3 py-2.5">
                  <dt className="text-[10px] font-bold uppercase text-[#64748B]">Report Date</dt>
                  <dd className="mt-0.5 font-semibold text-[#142131]">
                    {formatTimestamp(brief.generatedFromSnapshotAt || brief.updatedAt)}
                  </dd>
                </div>
                <div className="px-3 py-2.5">
                  <dt className="text-[10px] font-bold uppercase text-[#64748B]">Version</dt>
                  <dd className="mt-0.5 font-semibold text-[#142131]">v{brief.version}</dd>
                </div>
              </dl>

              <div className="mt-7 space-y-7">
                {/* 01. Executive Summary */}
                <section>
                  <h5 className="border-b border-[#CBD5E1] pb-1.5 font-display text-sm font-bold text-[#142131]">
                    <span className="mr-2 text-xs text-[#087F78]">01</span>
                    Executive Summary
                  </h5>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#334155]">
                    {project?.description?.trim() || brief.description}
                  </p>
                </section>

                {/* 02. Project Scope & Confirmed Requirements */}
                <section>
                  <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-1.5">
                    <h5 className="font-display text-sm font-bold text-[#142131]">
                      <span className="mr-2 text-xs text-[#087F78]">02</span>
                      Project Scope &amp; Confirmed Requirements
                    </h5>
                    <span className="text-xs text-[#64748B]">
                      {confirmed.length} confirmed &middot; {deliverables.length} deliverables
                    </span>
                  </div>

                  {deliverables.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-bold text-[#142131]">Planned Deliverables</p>
                      <ol className="mt-1.5 space-y-1 text-sm text-[#334155]">
                        {deliverables.map((item, idx) => (
                          <li key={`${typeof item === 'string' ? item : item.title}-${idx}`}>
                            <span className="mr-2 font-semibold text-[#087F78]">{idx + 1}.</span>
                            {typeof item === 'string' ? item : item.title}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  <div className="mt-4">
                    <p className="text-xs font-bold text-[#142131]">Confirmed Requirements</p>
                    {confirmed.length === 0 ? (
                      <p className="mt-1 text-xs italic text-[#64748B]">
                        No requirements marked Confirmed yet.
                      </p>
                    ) : (
                      <div className="mt-1.5 divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                        {confirmed.map((req, idx) => (
                          <div key={req.id || idx} className="py-2.5 text-sm">
                            <p className="text-[#142131]">
                              <span className="mr-2 font-semibold text-[#087F78]">{idx + 1}.</span>
                              {req.text}
                            </p>
                            {preferences.showQuotesInBrief && req.originalQuote && (
                              <p className="mt-1 pl-5 text-xs italic text-[#64748B]">
                                Client quote: &ldquo;{req.originalQuote}&rdquo;
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>

                {/* 03. Unclear & Missing Requirements (Separated) */}
                <section>
                  <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-1.5">
                    <h5 className="font-display text-sm font-bold text-[#142131]">
                      <span className="mr-2 text-xs text-[#087F78]">03</span>
                      Unclear &amp; Missing Requirements
                    </h5>
                    <span className="text-xs text-[#64748B]">
                      {unclear.length} unclear &middot; {missing.length} missing
                    </span>
                  </div>

                  <div className="mt-3 space-y-4">
                    <div>
                      <p className="text-xs font-bold text-amber-800">
                        3A. Unclear Requirements (Needs Clarification)
                      </p>
                      {unclear.length === 0 ? (
                        <p className="mt-1 text-xs italic text-[#64748B]">
                          No unclear requirements remaining.
                        </p>
                      ) : (
                        <ul className="mt-1.5 space-y-2">
                          {unclear.map((req, idx) => (
                            <li
                              key={req.id || idx}
                              className="border-l-2 border-amber-500 pl-3 text-sm text-[#142131]"
                            >
                              <p>{req.text}</p>
                              {preferences.showQuotesInBrief && req.originalQuote && (
                                <p className="mt-0.5 text-xs italic text-[#64748B]">
                                  Client quote: &ldquo;{req.originalQuote}&rdquo;
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <p className="text-xs font-bold text-red-800">
                        3B. Missing Information (Not Provided)
                      </p>
                      {missing.length === 0 ? (
                        <p className="mt-1 text-xs italic text-[#64748B]">
                          No missing project details identified.
                        </p>
                      ) : (
                        <ul className="mt-1.5 space-y-1.5">
                          {missing.map((req, idx) => (
                            <li
                              key={req.id || idx}
                              className="border-l-2 border-red-600 pl-3 text-sm text-[#142131]"
                            >
                              {req.text}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </section>

                {/* 04. Client Responses & Decisions */}
                <section>
                  <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-1.5">
                    <h5 className="font-display text-sm font-bold text-[#142131]">
                      <span className="mr-2 text-xs text-[#087F78]">04</span>
                      Client Responses &amp; Decisions
                    </h5>
                    <span className="text-xs text-[#64748B]">
                      {answeredCount}/{questions.length} answered
                    </span>
                  </div>

                  {questions.length === 0 ? (
                    <p className="mt-2 text-xs italic text-[#64748B]">
                      No client follow-up questions recorded.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {questions.map((q, idx) => (
                        <li
                          key={q.id || idx}
                          className="border border-[#E2E8F0] bg-[#F8F7F4] px-3.5 py-2.5 text-sm"
                        >
                          <p className="font-semibold text-[#142131]">
                            Q{idx + 1}. {q.questionText}
                          </p>
                          <p className="mt-1 text-xs text-[#334155]">
                            {q.response?.responseText ? (
                              <>
                                <strong>Decision / Response:</strong> {q.response.responseText}
                              </>
                            ) : (
                              <span className="italic text-[#64748B]">Pending client response.</span>
                            )}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* 05. Cost & Time Estimates */}
                <section>
                  <h5 className="border-b border-[#CBD5E1] pb-1.5 font-display text-sm font-bold text-[#142131]">
                    <span className="mr-2 text-xs text-[#087F78]">05</span>
                    Cost &amp; Time Estimates
                  </h5>

                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <div className="border border-[#E2E8F0] p-3.5">
                      <p className="text-[11px] font-bold uppercase text-[#64748B]">
                        Cost Estimate (Indicative)
                      </p>
                      {estimates.cost ? (
                        <>
                          <p className="mt-1 font-display text-base font-bold text-[#142131]">
                            {money(estimates.cost.minCost)} – {money(estimates.cost.maxCost)}
                          </p>
                          {estimates.cost.assumptions?.length > 0 && (
                            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-[#475569]">
                              {estimates.cost.assumptions.slice(0, 3).map((a, i) => (
                                <li key={i}>{a}</li>
                              ))}
                            </ul>
                          )}
                        </>
                      ) : (
                        <p className="mt-1 text-xs italic text-[#64748B]">
                          Not estimated yet. Generate in Cost &amp; Time Estimates.
                        </p>
                      )}
                    </div>

                    <div className="border border-[#E2E8F0] p-3.5">
                      <p className="text-[11px] font-bold uppercase text-[#64748B]">
                        Timeline Estimate (Indicative)
                      </p>
                      {estimates.time ? (
                        <>
                          <p className="mt-1 font-display text-base font-bold text-[#087F78]">
                            {estimates.time.minDays}–{estimates.time.maxDays} calendar days
                          </p>
                          {estimates.time.assumptions?.length > 0 && (
                            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-[#475569]">
                              {estimates.time.assumptions.slice(0, 3).map((a, i) => (
                                <li key={i}>{a}</li>
                              ))}
                            </ul>
                          )}
                        </>
                      ) : (
                        <p className="mt-1 text-xs italic text-[#64748B]">
                          Not estimated yet. Generate in Cost &amp; Time Estimates.
                        </p>
                      )}
                    </div>
                  </div>
                </section>

                {/* 06. Next Steps */}
                <section>
                  <h5 className="border-b border-[#CBD5E1] pb-1.5 font-display text-sm font-bold text-[#142131]">
                    <span className="mr-2 text-xs text-[#087F78]">06</span>
                    Next Steps
                  </h5>
                  <ol className="mt-2.5 space-y-1.5 text-sm text-[#334155]">
                    {nextSteps.map((step, idx) => (
                      <li key={idx}>
                        <span className="mr-2 font-bold text-[#087F78]">{idx + 1}.</span>
                        {step}
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            </article>
          </div>

          {/* Right Action & Report Summary Panel */}
          <aside className="space-y-4 xl:sticky xl:top-20 xl:col-span-4">
            <div className="rounded-xl border border-[#E4DFD5] bg-white p-5 shadow-[0_1px_2px_rgba(20,33,49,0.03)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#087F78]">
                Report Inspector
              </p>
              <h5 className="mt-1 font-display text-base font-bold text-[#142131]">
                Export Summary
              </h5>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-green-200 bg-green-50/70 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-green-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirmed
                  </div>
                  <p className="mt-1 font-display text-lg font-bold text-green-700">
                    {confirmed.length}
                  </p>
                </div>

                <div className="rounded-lg border border-[#CBE4E1] bg-[#E6F2F1]/70 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#066963]">
                    <Layers className="h-3.5 w-3.5" />
                    Deliverables
                  </div>
                  <p className="mt-1 font-display text-lg font-bold text-[#087F78]">
                    {deliverables.length}
                  </p>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Unclear / Missing
                  </div>
                  <p className="mt-1 font-display text-lg font-bold text-amber-700">
                    {unclear.length} / {missing.length}
                  </p>
                </div>

                <div className="rounded-lg border border-[#E4DFD5] bg-[#FAF9F6] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#55606E]">
                    <MessageSquareText className="h-3.5 w-3.5" />
                    Answered
                  </div>
                  <p className="mt-1 font-display text-lg font-bold text-[#142131]">
                    {answeredCount}/{questions.length}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-[#EFEBE3] pt-3 text-xs text-[#4C5866]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <IndianRupee className="h-3.5 w-3.5 text-[#087F78]" />
                    Cost Estimate
                  </span>
                  <span className="font-semibold text-[#142131]">
                    {estimates.cost ? 'Included' : 'Not set'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-[#087F78]" />
                    Time Estimate
                  </span>
                  <span className="font-semibold text-[#142131]">
                    {estimates.time ? 'Included' : 'Not set'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onExportPdf}
                disabled={exporting}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#087F78] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#066963] disabled:opacity-60"
              >
                {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {exporting ? 'Exporting PDF…' : 'Download A4 PDF Report'}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
