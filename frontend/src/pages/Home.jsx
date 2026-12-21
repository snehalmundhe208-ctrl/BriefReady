import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  HelpCircle,
  Layers,
  Loader2,
  MessageSquareText,
  Quote,
  Sparkles,
} from 'lucide-react';
import { analyzeClientMessage } from '../services/analyzeService.js';

const MAX_CHARS = 6000;

const PROJECT_TYPES = [
  'Website',
  'Mobile App',
  'Branding',
  'General Software',
];

const SAMPLE_REQUESTS = [
  {
    id: 'vague',
    label: 'One-line vague request',
    projectType: 'General Software',
    text: 'We need a modern app for our business that works fast and helps customers book easily.',
  },
  {
    id: 'bakery',
    label: 'Bakery website',
    projectType: 'Website',
    text: `Hi! We run a family bakery and want a new website so customers can browse our cakes, pastries, and daily menu.
People should be able to place custom cake orders with flavor, size, and pickup date.
It should look warm and modern on mobile phones.
Maybe we can add online payments or WhatsApp order confirmations later.
We'd love to launch soon before the holiday rush, not sure about the exact budget yet.`,
  },
  {
    id: 'hinglish',
    label: 'Chat-style Hinglish message',
    projectType: 'Website',
    text: `Hi bhai, hume ek simple sa website chahiye apni clothing boutique ke liye.
Customers latest designs dekh sakein aur direct WhatsApp pe inquiry kar sakein.
Design thoda accha aur premium lagna chahiye, Instagram jaise photos clear dikhein.
Shayad online payment baad mein add kar lenge, abhi budget ka idea nahi hai.
Jaldi launch karna hai next month tak agar possible ho.`,
  },
  {
    id: 'shop',
    label: 'Detailed shop request',
    projectType: 'Website',
    text: `We are upgrading our neighborhood electronics shop into an online store for local buyers.
Phase 1 must include a searchable product catalog with categories, stock status, warranty info, and a shopping cart.
Customers need account login, order history, and UPI/Razorpay checkout with automated email receipts.
Store staff and an admin role need a dashboard to update inventory, process orders, and view monthly sales reports.
Success metric: reach 150 online orders per month and reduce phone inquiry time by 40% within 90 days of launch.
Target launch date is within 8 weeks with a budget of INR 1.5 lakh to 2 lakh.
We might also integrate delivery partner tracking in phase 2 depending on cost.`,
  },
];

const CATEGORY_META = {
  CONFIRMED: {
    label: 'Confirmed',
    description: 'Clear, actionable points directly stated by the client.',
    icon: CheckCircle2,
    badgeClass: 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]',
    accentClass: 'border-l-[#087F78]',
    iconClass: 'text-[#087F78]',
  },
  UNCLEAR: {
    label: 'Unclear',
    description: 'Ambiguous or tentative statements that need clarification.',
    icon: HelpCircle,
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    accentClass: 'border-l-amber-500',
    iconClass: 'text-amber-600',
  },
  MISSING: {
    label: 'Missing',
    description: 'Important details not mentioned in the client message.',
    icon: AlertCircle,
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    accentClass: 'border-l-rose-500',
    iconClass: 'text-rose-600',
  },
};

const PRIORITY_STYLES = {
  HIGH: 'border-rose-200 bg-rose-50 text-rose-700',
  MEDIUM: 'border-amber-200 bg-amber-50 text-amber-800',
  LOW: 'border-[#E4DFD5] bg-[#F5F2EB] text-[#55606E]',
};

export default function Home() {
  const [text, setText] = useState('');
  const [projectType, setProjectType] = useState('Website');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [activeSampleId, setActiveSampleId] = useState(null);
  const abortRef = useRef(null);
  const resultsRef = useRef(null);

  const runAnalysis = async (nextText, nextProjectType) => {
    const trimmed = nextText.trim();
    if (trimmed.length < 5) {
      setError('Please enter at least 5 characters of the client message.');
      return;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setError('');
    setLoading(true);
    try {
      const response = await analyzeClientMessage(
        { text: trimmed, projectType: nextProjectType },
        controller.signal
      );
      setResult(response?.data || null);
      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    } catch (err) {
      if (err.name === 'AbortError') return;
      setError(err.message || 'Could not analyze the message. Please try again.');
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    runAnalysis(text, projectType);
  };

  const handleSampleClick = (sample) => {
    setActiveSampleId(sample.id);
    setText(sample.text);
    setProjectType(sample.projectType);
    runAnalysis(sample.text, sample.projectType);
  };

  const handleKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      if (!loading) {
        runAnalysis(text, projectType);
      }
    }
  };

  const handleClear = () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    setText('');
    setResult(null);
    setError('');
    setActiveSampleId(null);
    setLoading(false);
  };

  const requirements = result?.requirements || [];
  const deliverables = result?.deliverables || [];
  const questions = result?.questions || [];
  const draftBrief = result?.draftBrief || null;

  const groupedRequirements = {
    CONFIRMED: requirements.filter((r) => r.category === 'CONFIRMED'),
    UNCLEAR: requirements.filter((r) => r.category === 'UNCLEAR'),
    MISSING: requirements.filter((r) => r.category === 'MISSING'),
  };

  const charCount = text.length;
  const nearLimit = charCount >= MAX_CHARS - 250;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      {/* Compact headline */}
      <section className="mx-auto max-w-3xl text-center">
        <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-[#142131] sm:text-4xl">
          Turn a client message into a{' '}
          <span className="text-[#087F78]">structured brief.</span>
        </h1>
        <p className="mt-2.5 text-sm text-[#55606E] sm:text-base">
          Paste raw notes below — no login required. Get Confirmed, Unclear, and Missing requirements, deliverables, questions, and a draft brief.
        </p>
      </section>

      {/* Main Analyzer Form */}
      <section className="mx-auto mt-7 max-w-4xl rounded-2xl border border-[#E4DFD5] bg-white p-5 shadow-[0_6px_28px_-16px_rgba(20,33,49,0.14)] sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Sample chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#55606E]">
              Try a sample:
            </span>
            {SAMPLE_REQUESTS.map((sample) => {
              const isSelected = activeSampleId === sample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSampleClick(sample)}
                  disabled={loading}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-60 ${
                    isSelected
                      ? 'border-[#087F78] bg-[#E6F2F1] text-[#066963]'
                      : 'border-[#E4DFD5] bg-[#FAF9F6] text-[#142131] hover:border-[#087F78]/50 hover:bg-[#E6F2F1]/60'
                  }`}
                >
                  {sample.label}
                </button>
              );
            })}
          </div>

          {/* Textarea */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="client-message-input"
                className="text-sm font-semibold text-[#142131]"
              >
                Paste the client&apos;s message
              </label>
              <span
                className={`text-xs font-medium tabular-nums ${
                  nearLimit ? 'text-amber-700' : 'text-[#7B8490]'
                }`}
              >
                {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
              </span>
            </div>

            <textarea
              id="client-message-input"
              rows={7}
              maxLength={MAX_CHARS}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setActiveSampleId(null);
                if (error) setError('');
              }}
              onKeyDown={handleKeyDown}
              placeholder="Paste an email, WhatsApp chat, or meeting note from your client..."
              className="w-full resize-y rounded-xl border border-[#D7D1C5] bg-[#FAF9F6] px-4 py-3 text-sm leading-relaxed text-[#142131] placeholder:text-[#8A94A0] focus:border-[#087F78] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
            />
          </div>

          {/* Controls row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:w-56">
              <label
                htmlFor="project-type-select"
                className="mb-1 block text-xs font-semibold text-[#55606E]"
              >
                Project type
              </label>
              <select
                id="project-type-select"
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                disabled={loading}
                className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-2.5 text-sm font-medium text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20 disabled:opacity-60"
              >
                {PROJECT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              {(text || result) && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded-xl border border-[#D7D1C5] bg-white px-4 py-2.5 text-sm font-medium text-[#55606E] transition-colors hover:bg-[#F5F2EB] hover:text-[#142131]"
                >
                  Clear
                </button>
              )}

              <button
                type="submit"
                disabled={loading || text.trim().length === 0}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#087F78] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#066963] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 sm:flex-none"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{loading ? 'Analyzing…' : 'Analyze'}</span>
                {!loading && (
                  <span className="hidden rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-medium text-white/95 md:inline">
                    Ctrl+Enter
                  </span>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Error state */}
        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Output area */}
      <div ref={resultsRef} className="mx-auto mt-8 max-w-4xl">
        {/* Loading state */}
        {loading && (
          <section
            aria-live="polite"
            className="flex flex-col items-center justify-center rounded-2xl border border-[#E4DFD5] bg-white px-6 py-16 text-center"
          >
            <Loader2 className="h-8 w-8 animate-spin text-[#087F78]" />
            <h2 className="mt-4 font-display text-lg font-bold text-[#142131]">
              Analyzing client message…
            </h2>
            <p className="mt-1 text-sm text-[#55606E]">
              Extracting requirements, checking quotes, deriving deliverables, and prioritising questions.
            </p>
          </section>
        )}

        {/* Empty state */}
        {!loading && !result && !error && (
          <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white/80 px-6 py-14 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DCEAE8] bg-[#E6F2F1] text-[#087F78]">
              <FileText className="h-6 w-6" />
            </div>
            <h2 className="font-display text-lg font-bold text-[#142131]">
              Ready when you are
            </h2>
            <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#55606E]">
              Paste a client message above or click one of the 4 sample chips to instantly see requirements separated into Confirmed, Unclear, and Missing, plus deliverables, prioritised questions, and a draft brief.
            </p>
          </section>
        )}

        {/* Results state */}
        {!loading && result && (
          <div className="space-y-6">
            {/* Status header & counts */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4DFD5] bg-white px-5 py-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-lg font-bold text-[#142131]">
                  Analysis Results
                </h2>
                <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-2.5 py-0.5 text-xs font-medium text-[#55606E]">
                  {result.projectType}
                </span>
                {result.basicMode ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    {result.notice || 'Basic mode used'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBE4E1] bg-[#E6F2F1] px-2.5 py-0.5 text-xs font-semibold text-[#066963]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#087F78]" />
                    {result.analysisSource === 'gemini'
                      ? 'Gemini AI'
                      : 'OpenAI'}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-[#E6F2F1] px-2.5 py-1 text-[#066963]">
                  {result.counts?.confirmed ?? 0} Confirmed
                </span>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">
                  {result.counts?.unclear ?? 0} Unclear
                </span>
                <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">
                  {result.counts?.missing ?? 0} Missing
                </span>
              </div>
            </div>

            {/* Requirements grouped by Confirmed / Unclear / Missing */}
            <div className="space-y-4">
              {['CONFIRMED', 'UNCLEAR', 'MISSING'].map((category) => {
                const meta = CATEGORY_META[category];
                const Icon = meta.icon;
                const items = groupedRequirements[category];

                return (
                  <section
                    key={category}
                    className="rounded-2xl border border-[#E4DFD5] bg-white p-5"
                  >
                    <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Icon className={`h-5 w-5 shrink-0 ${meta.iconClass}`} />
                        <div>
                          <h3 className="font-display text-sm font-bold text-[#142131]">
                            {meta.label} Requirements
                          </h3>
                          <p className="text-xs text-[#55606E]">{meta.description}</p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                      >
                        {items.length}
                      </span>
                    </div>

                    {items.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#E4DFD5] bg-[#FAF9F6] px-4 py-4 text-center text-xs text-[#7B8490]">
                        No {meta.label.toLowerCase()} requirements identified.
                      </p>
                    ) : (
                      <ul className="space-y-2.5">
                        {items.map((req) => (
                          <li
                            key={req.id}
                            className={`rounded-xl border border-[#E4DFD5] border-l-4 bg-[#FAF9F6] p-3.5 ${meta.accentClass}`}
                          >
                            <p className="text-sm font-medium leading-relaxed text-[#142131]">
                              {req.text}
                            </p>
                            {req.originalQuote && (
                              <div className="mt-2 flex items-start gap-2 rounded-lg border border-[#ECE7DD] bg-white px-3 py-2 text-xs text-[#55606E]">
                                <Quote className="mt-0.5 h-3 w-3 shrink-0 text-[#087F78]" />
                                <span className="italic">
                                  &ldquo;{req.originalQuote}&rdquo;
                                </span>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>

            {/* Deliverables & Prioritised Questions */}
            <div className="grid gap-5 md:grid-cols-2">
              <section className="rounded-2xl border border-[#E4DFD5] bg-white p-5">
                <div className="mb-3.5 flex items-center justify-between border-b border-[#EFEBE3] pb-2.5">
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#142131]">
                    <Layers className="h-4 w-4 text-[#087F78]" />
                    Deliverables
                  </h3>
                  <span className="text-xs font-semibold text-[#55606E]">
                    {deliverables.length}
                  </span>
                </div>

                {deliverables.length === 0 ? (
                  <p className="text-xs italic text-[#7B8490]">
                    No deliverables derived yet — clarify requirements to confirm scope.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {deliverables.map((item, idx) => (
                      <li
                        key={`${item.title}-${idx}`}
                        className="flex items-start gap-2.5 rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] px-3.5 py-2.5 text-sm font-medium text-[#142131]"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#E6F2F1] text-[11px] font-bold text-[#087F78]">
                          {idx + 1}
                        </span>
                        <span>{item.title}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl border border-[#E4DFD5] bg-white p-5">
                <div className="mb-3.5 flex items-center justify-between border-b border-[#EFEBE3] pb-2.5">
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#142131]">
                    <MessageSquareText className="h-4 w-4 text-[#087F78]" />
                    Prioritised Questions
                  </h3>
                  <span className="text-xs font-semibold text-[#55606E]">
                    {questions.length}
                  </span>
                </div>

                {questions.length === 0 ? (
                  <p className="text-xs font-medium text-[#087F78]">
                    No open questions — all key details are covered.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {questions.map((q, idx) => (
                      <li
                        key={q.id}
                        className="rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] p-3.5"
                      >
                        <div className="mb-1.5 flex items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                              PRIORITY_STYLES[q.priority] || PRIORITY_STYLES.MEDIUM
                            }`}
                          >
                            {q.priority}
                          </span>
                          <span className="text-[11px] font-medium text-[#7B8490]">
                            Q{idx + 1}
                          </span>
                        </div>
                        <p className="text-sm font-medium leading-snug text-[#142131]">
                          {q.question}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Draft Brief */}
            {draftBrief && (
              <article className="overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-[0_6px_24px_-14px_rgba(20,33,49,0.12)]">
                <div className="border-b-4 border-[#087F78] bg-[#142131] px-5 py-5 text-white sm:px-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7FD3CD]">
                        Draft Project Brief
                      </p>
                      <h3 className="mt-1 font-display text-xl font-bold tracking-tight">
                        {draftBrief.title}
                      </h3>
                    </div>
                    <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-slate-200">
                      Not saved to database
                    </span>
                  </div>
                </div>

                <div className="space-y-5 p-5 sm:p-7">
                  <p className="text-sm leading-relaxed text-[#384352]">
                    {draftBrief.summary}
                  </p>

                  {draftBrief.confirmedRequirements.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-xs font-bold uppercase tracking-[0.1em] text-[#087F78]">
                        Confirmed Scope
                      </h4>
                      <ul className="list-disc space-y-1 pl-5 text-sm text-[#142131]">
                        {draftBrief.confirmedRequirements.map((item) => (
                          <li key={item.id}>{item.text}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {draftBrief.deliverables.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-xs font-bold uppercase tracking-[0.1em] text-[#087F78]">
                        Planned Deliverables
                      </h4>
                      <ul className="list-disc space-y-1 pl-5 text-sm text-[#142131]">
                        {draftBrief.deliverables.map((item, idx) => (
                          <li key={`${item.title}-${idx}`}>{item.title}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {draftBrief.unresolvedRequirements.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-xs font-bold uppercase tracking-[0.1em] text-amber-700">
                        Open Items to Confirm
                      </h4>
                      <ul className="list-disc space-y-1 pl-5 text-sm text-[#384352]">
                        {draftBrief.unresolvedRequirements.map((item) => (
                          <li key={item.id}>
                            <span className="font-semibold text-[#142131]">
                              [{item.category}]
                            </span>{' '}
                            {item.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </article>
            )}

            {/* Link to dashboard for saving & PDF export */}
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#E4DFD5] bg-[#FAF9F6] px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-xs text-[#55606E]">
                Want to save projects, track client replies, approve updates, and export a PDF?
              </p>
              <Link
                to="/dashboard"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#142131] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78]"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
