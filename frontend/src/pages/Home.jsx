import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  FileText,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { analyzeClientMessage } from '../services/analyzeService.js';
import { projectService } from '../services/projectService.js';
import { AnalysisResultView } from '../components/AnalysisResultView.jsx';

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

export default function Home() {
  const [text, setText] = useState('');
  const [projectType, setProjectType] = useState('Website');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [analyzedText, setAnalyzedText] = useState('');
  const [resultKey, setResultKey] = useState(0);
  const [activeSampleId, setActiveSampleId] = useState(null);
  const [projectTitleDraft, setProjectTitleDraft] = useState('');
  const [savingToDashboard, setSavingToDashboard] = useState(false);
  const [saveError, setSaveError] = useState('');
  const navigate = useNavigate();
  const abortRef = useRef(null);
  const resultsRef = useRef(null);

  const deriveDefaultProjectTitle = (sourceText, typeLabel, sampleId) => {
    const matchedSample = SAMPLE_REQUESTS.find((s) => s.id === sampleId);
    if (matchedSample) return matchedSample.label;
    const firstLine = String(sourceText || '')
      .split(/[\n.!?]/)[0]
      .trim()
      .replace(/\s+/g, ' ');
    if (firstLine.length >= 4 && firstLine.length <= 55) return firstLine;
    if (firstLine.length > 55) return `${firstLine.slice(0, 52).trim()}…`;
    return `${typeLabel || 'Software'} project`;
  };

  const runAnalysis = async (nextText, nextProjectType, sampleId = null) => {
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
    setSaveError('');
    setLoading(true);
    try {
      const response = await analyzeClientMessage(
        { text: trimmed, projectType: nextProjectType },
        controller.signal
      );
      setResult(response?.data || null);
      setAnalyzedText(trimmed);
      setProjectTitleDraft(
        deriveDefaultProjectTitle(trimmed, nextProjectType, sampleId)
      );
      setResultKey((prev) => prev + 1);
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
    runAnalysis(text, projectType, activeSampleId);
  };

  const handleSampleClick = (sample) => {
    setActiveSampleId(sample.id);
    setText(sample.text);
    setProjectType(sample.projectType);
    runAnalysis(sample.text, sample.projectType, sample.id);
  };

  const handleSaveToDashboard = async () => {
    if (!analyzedText || savingToDashboard) return;
    const finalTitle =
      projectTitleDraft.trim().slice(0, 140) || `${projectType || 'Software'} project`;
    if (finalTitle.length < 2) {
      setSaveError('Project title must be at least 2 characters.');
      return;
    }

    setSavingToDashboard(true);
    setSaveError('');
    try {
      const createdRes = await projectService.createProject({
        title: finalTitle,
        description: result?.draftBrief?.summary || null,
        rawNotes: analyzedText,
      });
      const created = createdRes?.data;
      if (!created?.id) {
        throw new Error('Project creation did not return an ID.');
      }

      if (analyzedText.trim().length >= 10) {
        await projectService.analyzeRequirements(created.id, {
          rawNotes: analyzedText.trim(),
          replaceExisting: true,
        });
      } else {
        await projectService.createRequirement(created.id, {
          text: analyzedText.trim(),
          category: 'UNCLEAR',
          originalQuote: analyzedText.trim(),
        });
      }

      navigate(`/dashboard?projectId=${encodeURIComponent(created.id)}&saved=1`);
    } catch (err) {
      setSaveError(err.message || 'Could not save project to Dashboard.');
    } finally {
      setSavingToDashboard(false);
    }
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
    setAnalyzedText('');
    setError('');
    setActiveSampleId(null);
    setLoading(false);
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
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Output area */}
      <div ref={resultsRef} className="mt-8">
        {/* Loading state */}
        {loading && (
          <section
            aria-live="polite"
            className="mx-auto flex max-w-4xl flex-col items-center justify-center rounded-2xl border border-[#E4DFD5] bg-white px-6 py-16 text-center"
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
          <section className="mx-auto flex max-w-4xl flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white/80 px-6 py-14 text-center">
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

        {/* Results state: Two-column view */}
        {!loading && result && (
          <div className="space-y-6">
            {/* Save to Dashboard bridge bar */}
            <div className="rounded-2xl border border-[#CBE4E1] bg-white px-5 py-4 shadow-[0_6px_24px_-14px_rgba(20,33,49,0.08)]">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <label
                    htmlFor="save-project-title"
                    className="block text-xs font-semibold text-[#142131]"
                  >
                    Save this analysis as a workspace project
                  </label>
                  <input
                    id="save-project-title"
                    type="text"
                    maxLength={140}
                    value={projectTitleDraft}
                    onChange={(e) => {
                      setProjectTitleDraft(e.target.value);
                      if (saveError) setSaveError('');
                    }}
                    placeholder="Project title"
                    className="w-full max-w-md rounded-[10px] border border-[#D7D1C5] bg-[#FAF9F6] px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleSaveToDashboard}
                    disabled={savingToDashboard}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-[10px] bg-[#142131] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingToDashboard ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                    )}
                    {savingToDashboard ? 'Saving to Dashboard…' : 'Save to Dashboard'}
                  </button>
                </div>
              </div>

              {saveError && (
                <p role="alert" className="mt-2.5 text-xs font-medium text-rose-700">
                  {saveError}
                </p>
              )}
            </div>

            <AnalysisResultView
              key={resultKey}
              result={result}
              analyzedText={analyzedText}
            />

            {/* Link to dashboard for saving & PDF export */}
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#E4DFD5] bg-[#FAF9F6] px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-xs text-[#55606E]">
                Want to edit requirements, track client replies, check coverage, generate test cases, and export a PDF?
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/dashboard"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[10px] border border-[#D7D1C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB]"
                >
                  Open Dashboard
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={handleSaveToDashboard}
                  disabled={savingToDashboard}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[10px] bg-[#142131] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78] disabled:opacity-60"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  {savingToDashboard ? 'Saving…' : 'Save to Dashboard'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
