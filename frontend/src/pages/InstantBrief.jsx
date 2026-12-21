import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  FileText,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { analyzeClientMessage } from '../services/analyzeService.js';
import { AnalysisResultView } from '../components/AnalysisResultView.jsx';
import { usePreferences } from '../hooks/usePreferences.js';

const MAX_CHARS = 6000;

const PROJECT_TYPES = [
  'Website',
  'Mobile App',
  'Branding',
  'General Software',
];

export const INSTANT_SAMPLES = [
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

export default function InstantBrief() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { preferences } = usePreferences();

  const [text, setText] = useState('');
  const [projectType, setProjectType] = useState(
    preferences.defaultProjectType || 'Website'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [analyzedText, setAnalyzedText] = useState('');
  const [resultKey, setResultKey] = useState(0);
  const [activeSampleId, setActiveSampleId] = useState(null);

  const abortRef = useRef(null);
  const resultsRef = useRef(null);
  const autoRanSampleRef = useRef(false);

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
      setAnalyzedText(trimmed);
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

  useEffect(() => {
    const sampleId = searchParams.get('sample');
    if (sampleId && !autoRanSampleRef.current) {
      const match = INSTANT_SAMPLES.find((s) => s.id === sampleId);
      if (match) {
        autoRanSampleRef.current = true;
        setActiveSampleId(match.id);
        setText(match.text);
        setProjectType(match.projectType);
        setSearchParams({}, { replace: true });
        runAnalysis(match.text, match.projectType);
      }
    }
  }, [searchParams, setSearchParams]);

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
    setAnalyzedText('');
    setError('');
    setActiveSampleId(null);
    setLoading(false);
  };

  const charCount = text.length;
  const nearLimit = charCount >= MAX_CHARS - 250;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-[#142131] sm:text-2xl">
            Instant Brief Tool
          </h2>
          <p className="mt-0.5 text-[13px] text-[#55606E]">
            Stateless client message analyzer — highlight verified quotes, edit sections, export PDF, or save directly to a project.
          </p>
        </div>
      </div>

      {/* Input Card */}
      <div className="rounded-xl border border-[#DFD9CC] bg-white p-5 shadow-[0_1px_2px_rgba(20,33,49,0.03)] sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#55606E]">Samples:</span>
            {INSTANT_SAMPLES.map((sample) => {
              const isSelected = activeSampleId === sample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSampleClick(sample)}
                  disabled={loading}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-60 ${
                    isSelected
                      ? 'border-[#087F78] bg-[#E6F2F1] text-[#066963]'
                      : 'border-[#E5E0D5] bg-[#FAF9F6] text-[#142131] hover:border-[#087F78]/50 hover:bg-[#E6F2F1]/60'
                  }`}
                >
                  {sample.label}
                </button>
              );
            })}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="client-message-input"
                className="text-xs font-semibold uppercase tracking-wide text-[#55606E]"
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
              rows={6}
              maxLength={MAX_CHARS}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setActiveSampleId(null);
                if (error) setError('');
              }}
              onKeyDown={handleKeyDown}
              placeholder="Paste an email, WhatsApp chat, or discovery note from your client..."
              className="w-full resize-y rounded-lg border border-[#D7D1C5] bg-[#FAF9F6] px-4 py-3 text-sm leading-relaxed text-[#142131] placeholder:text-[#8A94A0] focus:border-[#087F78] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
            />
          </div>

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
                className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2 text-sm font-medium text-[#142131] focus:border-[#087F78] focus:outline-none disabled:opacity-60"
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
                  className="rounded-lg border border-[#D7D1C5] bg-white px-4 py-2 text-sm font-medium text-[#55606E] transition-colors hover:bg-[#F5F2EB] hover:text-[#142131]"
                >
                  Clear
                </button>
              )}

              <button
                type="submit"
                disabled={loading || text.trim().length === 0}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#087F78] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#066963] disabled:cursor-not-allowed disabled:opacity-55 sm:flex-none"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{loading ? 'Analyzing…' : 'Analyze'}</span>
                {!loading && (
                  <span className="hidden rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-medium text-white md:inline">
                    Ctrl+Enter
                  </span>
                )}
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Output Area */}
      <div ref={resultsRef}>
        {loading && (
          <section
            aria-live="polite"
            className="flex flex-col items-center justify-center rounded-xl border border-[#E5E0D5] bg-white px-6 py-16 text-center"
          >
            <Loader2 className="h-7 w-7 animate-spin text-[#087F78]" />
            <h3 className="mt-3 font-display text-base font-bold text-[#142131]">
              Analyzing client message…
            </h3>
            <p className="mt-1 text-xs text-[#55606E]">
              Verifying quotes, extracting deliverables, and prioritising client questions.
            </p>
          </section>
        )}

        {!loading && !result && !error && (
          <section className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D5CFC2] bg-white/80 px-6 py-12 text-center">
            <FileText className="mb-3 h-7 w-7 text-[#087F78]" />
            <h3 className="font-display text-base font-bold text-[#142131]">
              Ready for your client message
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-[#55606E]">
              Paste a request above or pick one of the 4 samples to inspect Confirmed, Unclear, and Missing requirements side by side with the original message.
            </p>
          </section>
        )}

        {!loading && result && (
          <AnalysisResultView
            key={resultKey}
            result={result}
            analyzedText={analyzedText}
          />
        )}
      </div>
    </div>
  );
}
