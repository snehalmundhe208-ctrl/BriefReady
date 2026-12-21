import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  HelpCircle,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {
  buildBriefMarkdown,
  buildChecklistMarkdown,
} from '../utils/briefMarkdown.js';

function formatTimestamp(iso) {
  if (!iso) return 'Not yet recorded';
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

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

const FIELD_STATUS_META = {
  'From client request': {
    icon: CheckCircle2,
    chipClass: 'border border-[#B8DCD8] bg-[#E6F2F1] text-[#055651]',
  },
  'Edited by you': {
    icon: Pencil,
    chipClass: 'border border-[#CBD5E1] bg-[#EEF2F6] text-[#142131]',
  },
  'To be confirmed': {
    icon: HelpCircle,
    chipClass: 'border border-dashed border-amber-400 bg-amber-50 text-amber-900',
  },
};

const OPEN_POINT_META = {
  UNCLEAR: {
    label: 'Unclear',
    icon: HelpCircle,
    chipClass: 'border border-amber-300 bg-amber-50 text-amber-900',
  },
  MISSING: {
    label: 'Missing',
    icon: AlertCircle,
    chipClass: 'border border-rose-300 bg-rose-50 text-rose-800',
  },
};

function FieldStatusChip({ status }) {
  const meta = FIELD_STATUS_META[status] || FIELD_STATUS_META['To be confirmed'];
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

function QuoteMarginNotes({ quotes }) {
  if (!Array.isArray(quotes) || quotes.length === 0) return null;
  return (
    <div className="mt-2.5 space-y-1.5">
      {quotes.map((quote, idx) => (
        <blockquote
          key={`${idx}-${quote.slice(0, 24)}`}
          className="max-w-[70ch] border-l-2 border-[#087F78] pl-3 text-xs italic leading-relaxed text-[#55606E]"
        >
          &ldquo;{quote}&rdquo;
        </blockquote>
      ))}
    </div>
  );
}

function EditableBriefFieldRow({ field, onSaveField, onAnnounce }) {
  const inputId = useId();
  const currentValue = field.effectiveValue || field.displayValue || 'To be confirmed';
  const [draft, setDraft] = useState(currentValue);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const skipBlurSaveRef = useRef(false);

  useEffect(() => {
    setDraft(currentValue);
    setFieldError('');
  }, [currentValue]);

  useEffect(() => {
    if (!justSaved) return undefined;
    const timer = setTimeout(() => setJustSaved(false), 1800);
    return () => clearTimeout(timer);
  }, [justSaved]);

  const trimmedDraft = draft.trim();
  const isDirty = trimmedDraft !== currentValue.trim();
  const isUnconfirmed = currentValue === 'To be confirmed' && !field.isEdited;
  const quotes = Array.isArray(field.values)
    ? field.values.map((v) => v.quote).filter(Boolean)
    : [];

  const lineCount = draft.split('\n').length;
  const estimatedRows = Math.max(
    1,
    Math.min(8, lineCount + Math.floor(draft.length / 72))
  );

  const commitSave = async (nextValue) => {
    if (saving) return;
    if (nextValue && nextValue.length > 2000) {
      setFieldError('Field text must be 2000 characters or fewer.');
      return;
    }

    setSaving(true);
    setFieldError('');
    try {
      await onSaveField(field.key, nextValue);
      setJustSaved(true);
      onAnnounce?.(nextValue === null ? `${field.label} reset` : `${field.label} saved`);
    } catch (err) {
      setFieldError(err?.message || `Could not save ${field.label}.`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClick = async () => {
    if (!isDirty) return;
    const payloadValue =
      trimmedDraft.length === 0 || trimmedDraft === field.displayValue
        ? null
        : trimmedDraft;
    await commitSave(payloadValue);
  };

  const handleBlur = async () => {
    if (skipBlurSaveRef.current) {
      skipBlurSaveRef.current = false;
      return;
    }
    if (!isDirty) return;
    const payloadValue =
      trimmedDraft.length === 0 || trimmedDraft === field.displayValue
        ? null
        : trimmedDraft;
    await commitSave(payloadValue);
  };

  const handleReset = async () => {
    skipBlurSaveRef.current = false;
    setDraft(field.displayValue || 'To be confirmed');
    await commitSave(null);
  };

  return (
    <div
      className={`grid grid-cols-1 gap-3 py-5 transition-colors duration-300 md:grid-cols-[220px_1fr] md:gap-6 ${
        justSaved ? 'bg-[#E6F2F1]/45' : ''
      }`}
    >
      <div className="space-y-2 md:pt-1.5">
        <label
          htmlFor={inputId}
          className="block font-display text-sm font-semibold text-[#142131]"
        >
          {field.label}
        </label>
        <FieldStatusChip status={field.status} />
      </div>

      <div className="min-w-0">
        <textarea
          id={inputId}
          rows={estimatedRows}
          maxLength={2000}
          value={draft}
          disabled={saving}
          onChange={(e) => {
            setDraft(e.target.value);
            if (fieldError) setFieldError('');
          }}
          onBlur={handleBlur}
          aria-describedby={fieldError ? `${inputId}-error` : undefined}
          className={`w-full max-w-[70ch] resize-y rounded-[10px] px-3 py-2 text-sm leading-relaxed transition-colors focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:opacity-70 ${
            isUnconfirmed
              ? 'border border-dashed border-amber-300 bg-amber-50/45 text-amber-900 hover:border-amber-400 hover:bg-amber-50/75 focus:border-solid focus:border-[#087F78] focus:text-[#142131]'
              : 'border border-transparent bg-transparent text-[#142131] hover:border-[#D7D1C5] hover:bg-[#FAF8F4] focus:border-[#087F78]'
          }`}
        />

        {(isDirty || field.isEdited || saving || justSaved) && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {isDirty && (
              <button
                type="button"
                onMouseDown={() => {
                  skipBlurSaveRef.current = true;
                }}
                onClick={handleSaveClick}
                disabled={saving}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-[#087F78] bg-[#E6F2F1] px-3 py-1.5 text-xs font-semibold text-[#055651] transition-colors hover:bg-[#d4ebe9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {saving ? 'Saving' : 'Save'}
              </button>
            )}

            {(field.isEdited || isDirty) && (
              <button
                type="button"
                onMouseDown={() => {
                  skipBlurSaveRef.current = true;
                }}
                onClick={handleReset}
                disabled={saving}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-xs font-medium text-[#55606E] transition-colors hover:bg-[#F5F2EB] hover:text-[#142131] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset field
              </button>
            )}

            {justSaved && !isDirty && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#066963]">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Saved
              </span>
            )}
          </div>
        )}

        {fieldError && (
          <div
            id={`${inputId}-error`}
            role="alert"
            className="mt-2 flex flex-wrap items-center gap-3 rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
          >
            <span>{fieldError}</span>
            <button
              type="button"
              onClick={handleSaveClick}
              className="font-semibold underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
            >
              Retry
            </button>
          </div>
        )}

        <QuoteMarginNotes quotes={quotes} />
      </div>
    </div>
  );
}

function BriefSkeletonLoader() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading project brief"
      className="space-y-6 rounded-2xl border border-[#E4DFD5] bg-white p-6 shadow-[0_10px_30px_-14px_rgba(20,33,49,0.12)] sm:p-8"
    >
      <div className="space-y-3 border-b border-[#EFEBE3] pb-6">
        <div className="h-4 w-32 animate-pulse rounded bg-[#EBE6DC] motion-reduce:animate-none" />
        <div className="h-7 w-64 max-w-full animate-pulse rounded bg-[#E4DFD5] motion-reduce:animate-none" />
        <div className="h-4 w-48 animate-pulse rounded bg-[#F5F2EB] motion-reduce:animate-none" />
      </div>
      <div className="space-y-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="grid grid-cols-1 gap-3 border-b border-[#EFEBE3] pb-5 md:grid-cols-[220px_1fr] md:gap-6"
          >
            <div className="space-y-2">
              <div className="h-4 w-28 animate-pulse rounded bg-[#E4DFD5] motion-reduce:animate-none" />
              <div className="h-6 w-36 animate-pulse rounded-full bg-[#F5F2EB] motion-reduce:animate-none" />
            </div>
            <div className="space-y-2">
              <div className="h-12 w-full max-w-[60ch] animate-pulse rounded-[10px] bg-[#F5F2EB] motion-reduce:animate-none" />
              <div className="h-3 w-48 animate-pulse rounded bg-[#EBE6DC] motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FinalBriefSection({
  project,
  brief,
  hasRequirements,
  loading = false,
  error = '',
  generating,
  exporting,
  onGenerateBrief,
  onExportPdf,
  onSaveField,
  onRetry,
  onNotify,
}) {
  const [copiedAction, setCopiedAction] = useState('');
  const [liveMessage, setLiveMessage] = useState('');

  useEffect(() => {
    if (!copiedAction) return undefined;
    const timer = setTimeout(() => setCopiedAction(''), 2000);
    return () => clearTimeout(timer);
  }, [copiedAction]);

  const announce = (msg) => {
    setLiveMessage(msg);
  };

  const handleCopyBrief = async () => {
    if (!brief) return;
    const markdown = buildBriefMarkdown({ project, brief });
    const ok = await copyTextWithFallback(markdown);
    if (ok) {
      setCopiedAction('brief');
      announce('Brief copied');
      onNotify?.('success', 'Brief copied');
    } else {
      onNotify?.('error', 'Clipboard access was blocked by the browser. Copy manually from the brief.');
    }
  };

  const handleCopyChecklist = async () => {
    if (!brief) return;
    const markdown = buildChecklistMarkdown({ project, brief });
    const ok = await copyTextWithFallback(markdown);
    if (ok) {
      setCopiedAction('checklist');
      announce('Checklist copied');
      onNotify?.('success', 'Checklist copied');
    } else {
      onNotify?.('error', 'Clipboard access was blocked by the browser. Copy manually from the checklist.');
    }
  };

  const fields = Array.isArray(brief?.structuredFields?.fields)
    ? brief.structuredFields.fields
    : [];
  const deliverables = Array.isArray(brief?.deliverables)
    ? brief.deliverables
    : Array.isArray(brief?.structuredFields?.deliverablesChecklist)
    ? brief.structuredFields.deliverablesChecklist
    : [];
  const openPoints = Array.isArray(brief?.structuredFields?.openPoints)
    ? brief.structuredFields.openPoints
    : Array.isArray(brief?.unresolvedRequirements)
    ? brief.unresolvedRequirements
    : [];
  const questions = Array.isArray(brief?.clientQuestions)
    ? brief.clientQuestions
    : [];
  const answeredQuestionsCount = questions.filter((q) => q.response?.responseText).length;

  return (
    <div className="space-y-6">
      <div className="sr-only" aria-live="polite">
        {liveMessage}
      </div>

      {/* Header & right-aligned toolbar */}
      <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:justify-between">
        <div className="min-w-0 max-w-[70ch]">
          <h3 className="font-display text-lg font-bold text-[#142131]">
            Final project brief
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-[#55606E]">
            This brief contains only details stated by the client. Fields marked To be confirmed need the client&apos;s answer.
          </p>
        </div>

        {brief && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 justify-start md:justify-end">
            <button
              type="button"
              onClick={handleCopyBrief}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#142131] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2"
            >
              {copiedAction === 'brief' ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              Copy brief
            </button>

            <button
              type="button"
              onClick={handleCopyChecklist}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2"
            >
              {copiedAction === 'checklist' ? (
                <Check className="h-4 w-4 text-[#087F78]" aria-hidden="true" />
              ) : (
                <ClipboardCheck className="h-4 w-4 text-[#087F78]" aria-hidden="true" />
              )}
              Copy checklist
            </button>

            <button
              type="button"
              onClick={onExportPdf}
              disabled={exporting}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4 text-[#087F78]" aria-hidden="true" />
              )}
              {exporting ? 'Exporting PDF' : 'Export PDF'}
            </button>

            <button
              type="button"
              onClick={onGenerateBrief}
              disabled={generating || !hasRequirements}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4 text-[#55606E]" aria-hidden="true" />
              )}
              Regenerate brief
            </button>
          </div>
        )}
      </div>

      {/* Error state */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">Unable to complete the brief request</p>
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
      )}

      {/* Loading skeleton */}
      {loading ? (
        <BriefSkeletonLoader />
      ) : !brief ? (
        /* Empty brief state */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-14 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DCEAE8] bg-[#E6F2F1] text-[#087F78]">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
          <h4 className="font-display text-base font-bold text-[#142131]">
            No final brief generated yet
          </h4>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#55606E]">
            {hasRequirements
              ? 'Generate a structured brief from your confirmed requirements. Unclear and missing items stay in open points until the client answers.'
              : 'Add or analyze client requirements first, then generate a structured brief backed by client quotes.'}
          </p>
          <button
            type="button"
            onClick={onGenerateBrief}
            disabled={generating || !hasRequirements}
            className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-[10px] bg-[#087F78] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#066963] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileText className="h-4 w-4" aria-hidden="true" />
            )}
            Generate final brief
          </button>
        </div>
      ) : (
        /* One-page proposal document */
        <article className="overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-[0_10px_30px_-14px_rgba(20,33,49,0.14)]">
          {/* Document Header Block */}
          <header className="border-b-4 border-[#087F78] bg-[#142131] px-6 py-6 text-white sm:px-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#8EDBD5]">
                  Structured project proposal
                </p>
                <h4 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                  {brief.title}
                </h4>
                <p className="mt-1.5 text-sm text-slate-200">
                  Client: {project?.clientName || 'Not specified'}
                </p>
              </div>

              <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-left sm:text-right">
                <p className="text-xs font-semibold tabular-nums text-white">
                  Version {brief.version}
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-slate-300">
                  {formatTimestamp(brief.generatedFromSnapshotAt || brief.updatedAt)}
                </p>
              </div>
            </div>
          </header>

          <div className="space-y-8 p-6 sm:p-8">
            {/* Project overview */}
            <section className="border-b border-[#EFEBE3] pb-6">
              <h5 className="font-display text-sm font-bold text-[#142131]">
                Project overview
              </h5>
              <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-[#384352]">
                {brief.description}
              </p>
            </section>

            {/* Structured editable two-column field list */}
            <section>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DFD5] pb-3">
                <div>
                  <h5 className="font-display text-base font-bold text-[#142131]">
                    Brief specification
                  </h5>
                  <p className="mt-0.5 text-xs text-[#55606E]">
                    Click any value to edit. Edits save automatically when you leave the field.
                  </p>
                </div>
                <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold tabular-nums text-[#142131]">
                  {fields.filter((f) => f.effectiveValue !== 'To be confirmed').length}/{fields.length} filled
                </span>
              </div>

              <div className="divide-y divide-[#EFEBE3]">
                {fields.map((field) => (
                  <EditableBriefFieldRow
                    key={field.key}
                    field={field}
                    onSaveField={onSaveField}
                    onAnnounce={announce}
                  />
                ))}
              </div>
            </section>

            {/* Deliverables checklist (flat divider section) */}
            <section className="border-t border-[#E4DFD5] pt-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h5 className="font-display text-base font-bold text-[#142131]">
                    Deliverables checklist
                  </h5>
                  <p className="mt-0.5 text-xs text-[#55606E]">
                    Confirmed items from Deliverable and Features in the client&apos;s own wording.
                  </p>
                </div>
                <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold tabular-nums text-[#142131]">
                  {deliverables.length}
                </span>
              </div>

              {deliverables.length === 0 ? (
                <p className="text-sm italic text-[#55606E]">
                  To be confirmed — confirm Deliverable or Features requirements to populate this checklist.
                </p>
              ) : (
                <ul className="divide-y divide-[#EFEBE3]">
                  {deliverables.map((item, idx) => {
                    const text =
                      typeof item === 'string' ? item : item.text || item.title || '';
                    const quote =
                      typeof item === 'object' && item
                        ? item.quote || item.originalQuote
                        : null;
                    return (
                      <li
                        key={item?.requirementId || `${text}-${idx}`}
                        className="flex items-start gap-3 py-3.5"
                      >
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E6F2F1] text-xs font-bold tabular-nums text-[#055651]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="max-w-[70ch] text-sm font-medium text-[#142131]">
                            {text}
                          </p>
                          {quote && <QuoteMarginNotes quotes={[quote]} />}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Open points / Unresolved requirements (flat divider section) */}
            <section className="border-t border-[#E4DFD5] pt-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h5 className="font-display text-base font-bold text-[#142131]">
                    Open points
                  </h5>
                  <p className="mt-0.5 text-xs text-[#55606E]">
                    Unclear and missing requirements that need confirmation before work starts.
                  </p>
                </div>
                <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold tabular-nums text-[#142131]">
                  {openPoints.length}
                </span>
              </div>

              {openPoints.length === 0 ? (
                <p className="text-sm font-medium text-[#055651]">
                  All identified requirements are confirmed.
                </p>
              ) : (
                <ul className="divide-y divide-[#EFEBE3]">
                  {openPoints.map((req, idx) => {
                    const meta =
                      OPEN_POINT_META[req.category] || OPEN_POINT_META.UNCLEAR;
                    const Icon = meta.icon;
                    const quote = req.quote || req.originalQuote || null;
                    return (
                      <li
                        key={req.requirementId || req.id || idx}
                        className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-start sm:gap-4"
                      >
                        <span
                          className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${meta.chipClass}`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="max-w-[70ch] text-sm text-[#142131]">
                            {req.text}
                          </p>
                          {quote && <QuoteMarginNotes quotes={[quote]} />}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Client questions & responses (flat divider section) */}
            <section className="border-t border-[#E4DFD5] pt-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h5 className="font-display text-base font-bold text-[#142131]">
                    Client questions and responses
                  </h5>
                  <p className="mt-0.5 text-xs text-[#55606E]">
                    Follow-up questions sent to the client and their recorded answers.
                  </p>
                </div>
                <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold tabular-nums text-[#142131]">
                  {answeredQuestionsCount}/{questions.length} answered
                </span>
              </div>

              {questions.length === 0 ? (
                <p className="text-sm italic text-[#55606E]">
                  No client questions recorded.
                </p>
              ) : (
                <ul className="divide-y divide-[#EFEBE3]">
                  {questions.map((q, idx) => (
                    <li key={q.id || idx} className="py-4">
                      <p className="max-w-[70ch] text-sm font-semibold text-[#142131]">
                        {idx + 1}. {q.questionText}
                      </p>
                      {q.requirementText && (
                        <p className="mt-1 max-w-[70ch] text-xs text-[#55606E]">
                          Related requirement: {q.requirementText}
                        </p>
                      )}
                      <div className="mt-2 max-w-[70ch] border-l-2 border-[#E4DFD5] pl-3 text-sm text-[#384352]">
                        {q.response?.responseText ? (
                          q.response.responseText
                        ) : (
                          <span className="italic text-[#55606E]">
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
