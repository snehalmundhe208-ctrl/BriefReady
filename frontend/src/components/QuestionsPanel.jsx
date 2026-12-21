import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  HelpCircle,
  Loader2,
} from 'lucide-react';
import { formatQuestions } from '../utils/formatQuestions.js';

const PRIORITY_LABELS = {
  1: {
    text: 'Priority 1: Conflict',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  2: {
    text: 'Priority 2: Missing',
    className: 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]',
  },
  3: {
    text: 'Priority 3: Unclear',
    className: 'border-[#D7D1C5] bg-[#F5F2EB] text-[#142131]',
  },
};

const TONE_OPTIONS = [
  { id: 'formal', label: 'Formal' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'whatsapp_short', label: 'WhatsApp-short' },
];

const FORMAT_OPTIONS = [
  { id: 'plain', label: 'Plain list' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'email', label: 'Email' },
];

const MAX_ANSWER_LENGTH = 500;
const LETTERS = ['a', 'b', 'c', 'd', 'e'];

export function QuestionsPanel({
  questions,
  source,
  fallbackReason,
  answers = {},
  onAnswerChange,
  loading,
  error,
  canGenerate,
  hasGenerated,
  onGenerate,
}) {
  const [copied, setCopied] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [tone, setTone] = useState('friendly');
  const [format, setFormat] = useState('plain');

  const categories = useMemo(() => {
    const counts = new Map();
    for (const item of questions) {
      const cat =
        typeof item?.category === 'string' && item.category.trim()
          ? item.category.trim()
          : 'Other';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return [
      { name: 'All', count: questions.length },
      ...Array.from(counts.entries()).map(([name, count]) => ({ name, count })),
    ];
  }, [questions]);

  const activeCategory = useMemo(() => {
    if (selectedCategory === 'All') return 'All';
    return categories.some((c) => c.name === selectedCategory)
      ? selectedCategory
      : 'All';
  }, [categories, selectedCategory]);

  const filteredQuestions = useMemo(() => {
    if (activeCategory === 'All') return questions;
    return questions.filter((item) => {
      const cat =
        typeof item?.category === 'string' && item.category.trim()
          ? item.category.trim()
          : 'Other';
      return cat === activeCategory;
    });
  }, [questions, activeCategory]);

  const answeredQuestions = useMemo(
    () =>
      questions.filter(
        (item) => typeof answers[item.id] === 'string' && answers[item.id].trim().length > 0
      ),
    [questions, answers]
  );

  const handleCopyAll = async () => {
    if (!filteredQuestions.length) return;
    setCopyError('');
    const formatted = formatQuestions(filteredQuestions, { tone, format });

    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError('Could not copy automatically. Please select and copy the list.');
    }
  };

  const handleCopyAnsweredSummary = async () => {
    if (!answeredQuestions.length) return;
    setCopyError('');
    const summary = answeredQuestions
      .map((item) => `Q: ${item.question}\nA: ${answers[item.id].trim()}`)
      .join('\n\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      setCopyError('Could not copy automatically. Please select and copy the list.');
    }
  };

  return (
    <section
      aria-labelledby="smart-questions-heading"
      className="rounded-2xl border border-[#E4DFD5] bg-white p-5 shadow-[0_1px_3px_rgba(20,33,49,0.03)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            id="smart-questions-heading"
            className="flex flex-wrap items-center gap-2 font-display text-base font-bold text-[#142131]"
          >
            <HelpCircle className="h-4 w-4 text-[#087F78]" aria-hidden="true" />
            Smart Question Generator
            {hasGenerated && source === 'ai' && (
              <span className="inline-flex items-center rounded-full border border-[#CBE4E1] bg-[#E6F2F1] px-2 py-0.5 text-[11px] font-semibold text-[#066963]">
                AI-generated
              </span>
            )}
            {hasGenerated && source === 'fallback' && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                Basic questions (AI unavailable)
              </span>
            )}
          </h3>
          <p className="mt-1 text-xs text-[#55606E]">
            Simple follow-up questions to clear up conflicts, missing details, and vague words.
          </p>
          {hasGenerated && source === 'fallback' && fallbackReason && (
            <p className="mt-1 text-[11px] text-amber-800">
              Fallback reason: {fallbackReason}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onGenerate}
            disabled={loading || !canGenerate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D7D1C5] bg-[#F5F2EB] px-3 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#EBE6DC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            Refresh questions
          </button>

          <button
            type="button"
            onClick={handleCopyAll}
            disabled={loading || filteredQuestions.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#142131] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#EBE6DC] disabled:text-[#7B8490]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? 'Copied' : 'Copy all questions'}
          </button>

          <button
            type="button"
            onClick={handleCopyAnsweredSummary}
            disabled={loading || answeredQuestions.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#087F78] bg-white px-3 py-2 text-xs font-semibold text-[#087F78] transition-colors hover:bg-[#E6F2F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {copiedSummary ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedSummary ? 'Copied' : 'Copy answered summary'}
          </button>
        </div>
      </div>

      {questions.length > 0 && (
        <div className="mt-4 space-y-3 border-t border-[#EFEBE3] pt-3">
          {/* Tone & Format selectors */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <label className="flex items-center gap-1.5 font-semibold text-[#142131]">
              <span>Tone:</span>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                aria-label="Copy tone"
                className="rounded-lg border border-[#D7D1C5] bg-[#F5F2EB] px-2.5 py-1 text-xs font-medium text-[#142131] focus-visible:border-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]/30"
              >
                {TONE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 font-semibold text-[#142131]">
              <span>Format:</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                aria-label="Copy format"
                className="rounded-lg border border-[#D7D1C5] bg-[#F5F2EB] px-2.5 py-1 text-xs font-medium text-[#142131] focus-visible:border-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]/30"
              >
                {FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Category filter chips */}
          <div
            role="group"
            aria-label="Filter questions by category"
            className="flex flex-wrap items-center gap-1.5"
          >
            {categories.map((cat) => {
              const isSelected = activeCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-1 ${
                    isSelected
                      ? 'border-[#087F78] bg-[#087F78] text-white'
                      : 'border-[#D7D1C5] bg-[#F5F2EB]/60 text-[#142131] hover:bg-[#EBE6DC]'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-[#55606E]'
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {copyError && (
        <p role="alert" className="mt-3 text-xs text-rose-700">
          {copyError}
        </p>
      )}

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
          Preparing follow-up questions…
        </div>
      )}

      {!loading && !error && !hasGenerated && questions.length === 0 && (
        <p className="mt-4 rounded-xl border border-dashed border-[#D7D1C5] bg-[#F5F2EB]/40 px-4 py-4 text-sm text-[#55606E]">
          Paste a description and click Analyze &amp; Generate Questions to see follow-up questions for your client.
        </p>
      )}

      {!loading && !error && hasGenerated && questions.length === 0 && (
        <p
          role="status"
          aria-live="polite"
          className="mt-4 rounded-xl border border-dashed border-[#D7D1C5] bg-[#F5F2EB]/40 px-4 py-4 text-sm text-[#55606E]"
        >
          No follow-up questions needed right now.
        </p>
      )}

      {!loading && filteredQuestions.length > 0 && (
        <ol className="mt-4 space-y-2.5" aria-live="polite">
          {filteredQuestions.map((item, index) => {
            const priorityMeta = PRIORITY_LABELS[item.priority] || PRIORITY_LABELS[3];
            const categoryLabel =
              typeof item?.category === 'string' && item.category.trim()
                ? item.category.trim()
                : 'Other';
            const optionsList = Array.isArray(item.options) ? item.options : [];
            const hasQuote = typeof item.quote === 'string' && item.quote.trim().length > 0;
            const hasWhy = typeof item.why === 'string' && item.why.trim().length > 0;
            const answerValue = typeof answers[item.id] === 'string' ? answers[item.id] : '';
            const isAnswered = answerValue.trim().length > 0;
            const answerInputId = `client-answer-${item.id}`;

            return (
              <li
                key={item.id}
                className="flex flex-col gap-2 rounded-xl border border-[#E4DFD5] bg-[#F5F2EB]/35 px-4 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#142131]">
                      Question {index + 1}
                    </span>
                    <span className="inline-flex items-center rounded-md border border-[#E4DFD5] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#55606E]">
                      {categoryLabel}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        isAnswered
                          ? 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]'
                          : 'border-[#E4DFD5] bg-white text-[#55606E]'
                      }`}
                    >
                      {isAnswered ? 'Answered' : 'Unanswered'}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${priorityMeta.className}`}
                  >
                    {priorityMeta.text}
                  </span>
                </div>

                <p className="text-sm font-medium text-[#142131]">
                  {item.question}
                </p>

                {hasWhy && (
                  <p className="text-xs text-[#142131]">
                    <span className="font-semibold">Why we ask:</span> {item.why}
                  </p>
                )}

                <p className="text-xs text-[#55606E]">
                  {hasQuote ? (
                    <>
                      <span className="font-semibold text-[#142131]">
                        Because you wrote:
                      </span>{' '}
                      &ldquo;{item.quote}&rdquo;
                    </>
                  ) : (
                    <span>Not mentioned in the request</span>
                  )}
                </p>

                {optionsList.length > 0 && (
                  <ul
                    aria-label={`Answer choices for question ${index + 1}`}
                    className="mt-0.5 space-y-1 rounded-lg border border-[#E4DFD5] bg-white px-3 py-2 text-xs text-[#142131]"
                  >
                    {optionsList.map((opt, optIdx) => (
                      <li key={`${item.id}-opt-${optIdx}`}>
                        <span className="font-semibold text-[#087F78]">
                          {LETTERS[optIdx] || String.fromCharCode(97 + optIdx)})
                        </span>{' '}
                        {opt}
                      </li>
                    ))}
                    <li className="text-[#55606E]">
                      <span className="font-semibold text-[#087F78]">
                        {LETTERS[optionsList.length] ||
                          String.fromCharCode(97 + optionsList.length)}
                        )
                      </span>{' '}
                      Something else
                    </li>
                  </ul>
                )}

                {optionsList.length > 0 && typeof onAnswerChange === 'function' && (
                  <div
                    role="group"
                    aria-label={`Quick-fill reply choices for question ${index + 1}`}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {optionsList.map((opt, optIdx) => {
                      const isPicked = answerValue === opt;
                      return (
                        <button
                          key={`${item.id}-chip-${optIdx}`}
                          type="button"
                          onClick={() => onAnswerChange(item.id, opt)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] ${
                            isPicked
                              ? 'border-[#087F78] bg-[#E6F2F1] text-[#066963]'
                              : 'border-[#D7D1C5] bg-white text-[#142131] hover:bg-[#F5F2EB]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => onAnswerChange(item.id, 'Something else: ')}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] ${
                        answerValue.startsWith('Something else')
                          ? 'border-[#087F78] bg-[#E6F2F1] text-[#066963]'
                          : 'border-[#D7D1C5] bg-white text-[#55606E] hover:bg-[#F5F2EB]'
                      }`}
                    >
                      Something else
                    </button>
                  </div>
                )}

                {typeof onAnswerChange === 'function' && (
                  <div className="mt-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={answerInputId}
                        className="text-xs font-semibold text-[#142131]"
                      >
                        Client&apos;s answer
                      </label>
                      <span className="text-[11px] text-[#55606E]">
                        {answerValue.length} / {MAX_ANSWER_LENGTH}
                      </span>
                    </div>
                    <textarea
                      id={answerInputId}
                      rows={2}
                      maxLength={MAX_ANSWER_LENGTH}
                      value={answerValue}
                      onChange={(e) => onAnswerChange(item.id, e.target.value)}
                      placeholder="Paste or type the client's reply"
                      className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2 text-xs text-[#142131] placeholder:text-[#7A8490] focus-visible:border-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]/30"
                    />
                    <p className="text-[11px] text-[#55606E]">
                      Remove personal or confidential details.
                    </p>
                  </div>
                )}

                {item.relatedTo && (
                  <p className="text-[11px] text-[#55606E]">
                    Topic: {item.relatedTo}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
