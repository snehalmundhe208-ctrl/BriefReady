import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileDown,
  FileText,
  HelpCircle,
  Lightbulb,
  Loader2,
  Mail,
  MessageSquareText,
  MonitorSmartphone,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { analyzeClientMessage } from '../services/analyzeService.js';
import { copyTextToClipboard } from '../utils/clipboard.js';

const MAX_CHARS = 6000;

const EXAMPLE_REQUESTS = {
  ecommerce: {
    label: 'E-commerce Coffee Roastery',
    projectType: 'Website',
    text: 'We are launching a direct-to-consumer specialty coffee roastery. We need an online storefront with subscription billing, wholesale inquiry form, and fast mobile checkout before November.',
  },
  mobile: {
    label: 'Fitness & Habit Tracker App',
    projectType: 'Mobile App',
    text: 'Looking to build an iOS and Android fitness app that tracks daily workouts, macros, and water intake with Apple Health sync and weekly progress charts.',
  },
  saas: {
    label: 'B2B Analytics Dashboard Redesign',
    projectType: 'General Software',
    text: 'Our B2B SaaS analytics dashboard feels cluttered. We want a cleaner navigation shell, exportable CSV reports, and role-based permissions for team admins.',
  },
};

const HOW_IT_WORKS_STEPS = [
  {
    step: '1',
    title: 'Paste client request',
    desc: 'Drop in an email, Slack thread, or meeting note.',
  },
  {
    step: '2',
    title: 'Analyze scope & quotes',
    desc: 'Extract Confirmed, Unclear, and Missing items with exact client quotes.',
  },
  {
    step: '3',
    title: 'Resolve open questions',
    desc: 'Send prioritised questions and approve AI-suggested updates.',
  },
  {
    step: '4',
    title: 'Estimate & export PDF',
    desc: 'Generate INR cost & day timelines and export a print-ready A4 report.',
  },
];

const KEY_FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Quote-Verified Requirements',
    desc: 'Every extracted requirement links back to the client’s verbatim words so nothing is guessed or fabricated.',
  },
  {
    icon: MessageSquareText,
    title: 'Clarification Questions',
    desc: 'Turns ambiguous phrases and missing details into prioritised, copy-ready WhatsApp or email questions.',
  },
  {
    icon: Calculator,
    title: 'Cost & Time Estimators',
    desc: 'Generates indicative INR feature breakdowns and calendar-day delivery phases with explicit assumptions.',
  },
  {
    icon: FileDown,
    title: 'Print-Ready A4 PDF Report',
    desc: 'Exports a clean scoping report with executive summary, deliverables, client decisions, and next steps.',
  },
  {
    icon: Sparkles,
    title: 'Stateless Instant Brief Tool',
    desc: 'Analyze requests on the fly without creating a project, or save reviewed items straight to your workspace.',
  },
  {
    icon: FileText,
    title: 'Live Brief & Deliverables',
    desc: 'Edit brief sections, track deliverables checklists, and keep every update synced with your exported report.',
  },
];

export default function Home() {
  const [text, setText] = useState('');
  const [selectedSample, setSelectedSample] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef(null);

  const runAnalysis = async (nextText, projectType = 'Website') => {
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
        { text: trimmed, projectType },
        controller.signal
      );
      setResult(response?.data || null);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setError(err.message || 'Could not analyze the request. Please try again.');
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const handleSampleChange = (event) => {
    const key = event.target.value;
    setSelectedSample(key);
    const sample = EXAMPLE_REQUESTS[key];
    if (sample) {
      setText(sample.text);
      runAnalysis(sample.text, sample.projectType);
    }
  };

  const handleAnalyzeClick = () => {
    const sample = EXAMPLE_REQUESTS[selectedSample];
    runAnalysis(text, sample?.projectType || 'Website');
  };

  const handleCopyBrief = async () => {
    if (!result) return;
    const confirmed = (result.requirements || []).filter((r) => r.category === 'CONFIRMED');
    const unclear = (result.requirements || []).filter((r) => r.category !== 'CONFIRMED');
    const questions = result.questions || [];
    const lines = [
      result.draftBrief?.title || 'Project Brief',
      '',
      'CONFIRMED SCOPE',
      ...(confirmed.length ? confirmed.map((r) => `- ${r.text}`) : ['- None confirmed yet']),
      '',
      'UNCLEAR / NEEDS SCOPE',
      ...(unclear.length ? unclear.map((r) => `- [${r.category}] ${r.text}`) : ['- None']),
      '',
      'CLARIFICATION QUESTIONS',
      ...(questions.length ? questions.map((q, i) => `${i + 1}. ${q.question}`) : ['- None']),
    ].join('\n');

    const ok = await copyTextToClipboard(lines);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const confirmedItems = (result?.requirements || []).filter((r) => r.category === 'CONFIRMED');
  const unclearItems = (result?.requirements || []).filter((r) => r.category !== 'CONFIRMED');
  const questionItems = result?.questions || [];

  return (
    <div
      className="relative overflow-x-clip bg-gradient-to-br from-[#F3E5DA] via-[#F4ECE4] to-[#E8D5C4] text-[#1A1B22]"
      style={{ fontFamily: '"Instrument Sans", sans-serif' }}
    >
      {/* Ambient background matching reference */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage: 'radial-gradient(#C8A992 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <svg viewBox="0 0 1440 1024" preserveAspectRatio="none" fill="none" className="h-full w-full">
          <circle cx="1280" cy="140" r="340" fill="#E8D5C4" opacity="0.85" />
          <circle cx="1140" cy="240" r="180" fill="#DDE1FF" opacity="0.55" />
          <circle cx="140" cy="860" r="320" fill="#C8A992" opacity="0.32" />
          <circle cx="680" cy="520" r="260" fill="#F3E5DA" opacity="0.7" />
          <path
            d="M0 680C320 560 620 790 980 650C1190 568 1340 610 1440 660V1024H0V680Z"
            fill="#E8D5C4"
            opacity="0.45"
          />
          <path d="M1040 0C1120 180 1260 270 1440 310V0H1040Z" fill="#1E40AF" opacity="0.14" />
        </svg>
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-10 px-6 pb-16 pt-10 sm:px-8">
        {/* Hero Section */}
        <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="flex flex-col items-start gap-4 lg:col-span-6">
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D9CBBF] bg-[#E8D5C4]/70 px-4 py-1 text-xs font-semibold text-[#1A1B22]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>AI-Powered Project Brief Generator</span>
            </span>

            <h1
              className="text-[34px] font-bold leading-[40px] tracking-[-0.5px] text-[#1A1B22] md:text-[48px] md:leading-[54px] md:tracking-[-0.75px]"
              style={{ fontFamily: '"Afacad Flux", sans-serif' }}
            >
              Let’s understand your <span className="text-[#1D4ED8]">project.</span>
            </h1>

            <p className="max-w-prose text-base leading-6 text-[#444653]">
              Paste a raw client email, Slack thread, or voice note transcript. BriefReady extracts confirmed scope, flags ambiguities, and drafts clarification questions in seconds.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-[#00288E] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1E40AF]"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/instant-brief"
                className="inline-flex items-center gap-2 rounded-lg border border-[#D9CBBF] bg-[#FFFDFB] px-4 py-2.5 text-sm font-semibold text-[#1A1B22] transition-colors duration-150 hover:bg-[#F4ECE4]"
              >
                <span>Full Brief Tool</span>
              </Link>
            </div>
          </div>

          {/* Visual Transformation Diagram matching reference */}
          <div className="flex items-center justify-center lg:col-span-6 lg:justify-end">
            <div className="grid w-full max-w-lg grid-cols-1 items-center gap-4 rounded-3xl border border-[#D9CBBF] bg-[#F3E5DA]/65 p-6 sm:grid-cols-11">
              <div className="flex flex-col gap-2 sm:col-span-5">
                <div className="flex items-start gap-2 rounded-xl border border-[#D9CBBF] bg-[#FFFDFB] p-2.5 shadow-xs">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
                  <span className="text-xs font-medium leading-[14px] text-[#1A1B22]">
                    “Build a modern site with a contact form.”
                  </span>
                </div>
                <div className="flex items-start gap-2 rounded-xl border border-[#D9CBBF] bg-[#FFFDFB] p-2.5 shadow-xs">
                  <MonitorSmartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
                  <span className="text-xs font-medium leading-[14px] text-[#1A1B22]">
                    “Needs to work fast on mobile.”
                  </span>
                </div>
                <div className="flex items-start gap-2 rounded-xl border border-[#D9CBBF] bg-[#FFFDFB] p-2.5 shadow-xs">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
                  <span className="text-xs font-medium leading-[14px] text-[#1A1B22]">
                    “Target launch: ASAP”
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-center sm:col-span-1">
                <ArrowRight className="h-6 w-6 text-[#00288E]" aria-hidden="true" />
              </div>

              <div className="flex flex-col gap-2.5 rounded-2xl border border-[#D9CBBF] bg-[#FFFDFB] p-4 shadow-xs sm:col-span-5">
                <div className="flex items-center gap-1.5 border-b border-[#E5D7C8] pb-2">
                  <FileText className="h-4 w-4 text-[#00288E]" aria-hidden="true" />
                  <span className="text-[15px] font-semibold text-[#1A1B22]">Project Brief</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#166534]">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold text-[#1A1B22]">Confirmed Scope</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-bold">
                    !
                  </span>
                  <span className="text-xs font-semibold text-[#1A1B22]">Unclear Timeline</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DDE1FF] text-[#242E56] text-[11px] font-bold">
                    ?
                  </span>
                  <span className="text-xs font-semibold text-[#1A1B22]">To Be Confirmed</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Project Request Card (wired to real POST /api/analyze) */}
        <section className="flex flex-col gap-4 rounded-2xl border border-[#D9CBBF] bg-[#FFFDFB] p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8D5C4] text-[#00288E]">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-semibold text-[#1A1B22]">Project Request</h2>
            </div>
            <span
              className="text-xs font-medium tabular-nums text-[#444653]"
              style={{ fontFamily: '"Source Code Pro", monospace' }}
            >
              {text.length} / {MAX_CHARS}
            </span>
          </div>

          <label className="sr-only" htmlFor="landing-request-input">
            Paste the client message
          </label>
          <textarea
            id="landing-request-input"
            rows={4}
            maxLength={MAX_CHARS}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError('');
            }}
            placeholder='Paste the client’s message here... (e.g. “We need a modern storefront for our coffee roastery with wholesale inquiry forms and fast mobile checkout.”)'
            className="w-full resize-y rounded-xl border border-[#D9CBBF] bg-[#F4ECE4] p-4 text-sm text-[#1A1B22] placeholder:text-[#444653]/80 focus:border-[#1D4ED8] focus:bg-[#FFFDFB] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
          />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-[#444653]" aria-hidden="true" />
              <label htmlFor="landing-sample-select" className="sr-only">
                Try an example request
              </label>
              <select
                id="landing-sample-select"
                value={selectedSample}
                onChange={handleSampleChange}
                className="rounded-lg border border-[#D9CBBF] bg-[#F4ECE4] py-1.5 pl-3 pr-8 text-sm text-[#1A1B22] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              >
                <option value="">Try an example request</option>
                {Object.entries(EXAMPLE_REQUESTS).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleAnalyzeClick}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#00288E] px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1E40AF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{loading ? 'Analyzing…' : 'Analyze Request'}</span>
              {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#BA1A1A]/30 bg-[#FFDAD6]/60 px-4 py-2.5 text-sm text-[#93000A]"
            >
              {error}
            </div>
          )}

          {/* Live Output Preview (from real POST /api/analyze) */}
          {result && (
            <div className="mt-2 flex flex-col gap-4 border-t border-[#D9CBBF] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
                  <h3 className="text-[15px] font-semibold text-[#1A1B22]">
                    Generated Brief Preview
                  </h3>
                  {result.basicMode && (
                    <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#92400E]">
                      {result.notice || 'Basic mode used'}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyBrief}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9CBBF] bg-[#F4ECE4] px-3.5 py-1.5 text-xs font-semibold text-[#1A1B22] hover:bg-[#EDE2D6]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied!' : 'Copy Brief'}</span>
                  </button>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#DDE1FF] px-3.5 py-1.5 text-xs font-semibold text-[#242E56] transition-colors duration-150 hover:bg-[#00288E] hover:text-white"
                  >
                    <span>Open in Workspace</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="flex flex-col gap-1.5 rounded-xl border border-[#D9CBBF] bg-[#F4ECE4] p-4">
                  <span className="text-xs font-semibold text-[#166534]">Confirmed Scope</span>
                  <ul className="list-disc space-y-1 pl-4 text-sm text-[#1A1B22]">
                    {confirmedItems.length > 0 ? (
                      confirmedItems.map((item) => <li key={item.id}>{item.text}</li>)
                    ) : (
                      <li className="italic text-[#444653]">No confirmed items yet</li>
                    )}
                  </ul>
                </div>

                <div className="flex flex-col gap-1.5 rounded-xl border border-[#D9CBBF] bg-[#F3E5DA]/70 p-4">
                  <span className="text-xs font-semibold text-[#92400E]">Unclear / Needs Scope</span>
                  <ul className="list-disc space-y-1 pl-4 text-sm text-[#1A1B22]">
                    {unclearItems.length > 0 ? (
                      unclearItems.map((item) => (
                        <li key={item.id}>
                          <span className="font-semibold">[{item.category}]</span> {item.text}
                        </li>
                      ))
                    ) : (
                      <li className="italic text-[#444653]">No open gaps identified</li>
                    )}
                  </ul>
                </div>

                <div className="flex flex-col gap-1.5 rounded-xl border border-[#D9CBBF] bg-[#F4ECE4] p-4">
                  <span className="text-xs font-semibold text-[#00288E]">Clarification Questions</span>
                  <ul className="list-disc space-y-1 pl-4 text-sm text-[#1A1B22]">
                    {questionItems.length > 0 ? (
                      questionItems.slice(0, 5).map((q) => <li key={q.id}>{q.question}</li>)
                    ) : (
                      <li className="italic text-[#444653]">No questions needed</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Value Proposition Strip matching reference */}
        <section className="grid grid-cols-1 gap-6 pb-2 pt-1 md:grid-cols-3">
          <div className="flex items-start gap-3.5">
            <Zap className="mt-0.5 h-5 w-5 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
            <div>
              <h3 className="text-[15px] font-semibold text-[#1A1B22]">Save Time</h3>
              <p className="text-sm text-[#444653]">
                Turn scattered messages into structured briefs in under 30 seconds.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
            <div>
              <h3 className="text-[15px] font-semibold text-[#1A1B22]">Avoid Miscommunication</h3>
              <p className="text-sm text-[#444653]">
                Surface missing timelines, budget gaps, and unclear deliverables early.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <Users className="mt-0.5 h-5 w-5 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
            <div>
              <h3 className="text-[15px] font-semibold text-[#1A1B22]">Build with Confidence</h3>
              <p className="text-sm text-[#444653]">
                Start every sprint with stakeholder-aligned requirements.
              </p>
            </div>
          </div>
        </section>

        {/* Product Overview */}
        <section className="rounded-2xl border border-[#D9CBBF] bg-[#FFFDFB] p-6 shadow-sm sm:p-8">
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-8">
              <span className="inline-flex items-center rounded-full border border-[#D9CBBF] bg-[#F3E5DA] px-3 py-0.5 text-xs font-semibold text-[#00288E]">
                Product Overview
              </span>
              <h2
                className="text-2xl font-semibold text-[#1A1B22]"
                style={{ fontFamily: '"Afacad Flux", sans-serif' }}
              >
                One scoping workspace from raw message to signed-off PDF
              </h2>
              <p className="text-sm leading-6 text-[#444653]">
                Most software and agency projects slip because early client notes are vague or contradictory. BriefReady keeps every requirement tied to the client’s original words, organizes open questions, tracks client decisions, estimates cost and timeline, and compiles a clean A4 scoping report.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-[#00288E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF]"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="space-y-4">
          <div>
            <h2
              className="text-2xl font-semibold text-[#1A1B22]"
              style={{ fontFamily: '"Afacad Flux", sans-serif' }}
            >
              How it works
            </h2>
            <p className="text-sm text-[#444653]">
              Four focused steps from client intake to an approved brief.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="flex flex-col gap-2.5 rounded-2xl border border-[#D9CBBF] bg-[#FFFDFB] p-5 shadow-xs"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#DDE1FF] text-xs font-semibold text-[#00288E]">
                  {item.step}
                </span>
                <h3 className="text-[15px] font-semibold text-[#1A1B22]">{item.title}</h3>
                <p className="text-sm text-[#444653]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Key Features */}
        <section className="space-y-4">
          <div>
            <h2
              className="text-2xl font-semibold text-[#1A1B22]"
              style={{ fontFamily: '"Afacad Flux", sans-serif' }}
            >
              Key features
            </h2>
            <p className="text-sm text-[#444653]">
              Everything built into BriefReady’s workspace and standalone tools.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {KEY_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <article
                  key={feat.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-[#D9CBBF] bg-[#FFFDFB] p-5 shadow-xs"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3E5DA] text-[#00288E]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-[15px] font-semibold text-[#1A1B22]">{feat.title}</h3>
                    <p className="text-sm leading-5 text-[#444653]">{feat.desc}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
