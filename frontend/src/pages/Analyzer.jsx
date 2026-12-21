import { useId, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  HelpCircle,
  Loader2,
  Quote,
  Sparkles,
} from 'lucide-react';
import { QuestionsPanel } from '../components/QuestionsPanel.jsx';
import {
  analyzeRequirementsApi,
  generateQuestionsApi,
} from '../services/analysisApi.js';

const MAX_LENGTH = 5000;

const REQ_GROUPS = [
  {
    type: 'functional',
    label: 'Functional',
    description: 'What the system must do',
    dotClass: 'bg-green-600',
    badgeClass: 'border-green-200 bg-green-50 text-green-800',
  },
  {
    type: 'non_functional',
    label: 'Non-functional',
    description: 'Quality, style, speed, or limits',
    dotClass: 'bg-amber-500',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  {
    type: 'other',
    label: 'Other',
    description: 'Content, hosting, languages, or extras',
    dotClass: 'bg-[#087F78]',
    badgeClass: 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]',
  },
];

const normalizeQuestionKey = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

const dedupeClientQuestions = (list) => {
  const seen = new Set();
  return list.filter((item) => {
    const key = normalizeQuestionKey(item?.question);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export default function Analyzer() {
  const textareaId = useId();
  const [rightTab, setRightTab] = useState('questions');
  const [sessionText, setSessionText] = useState('');
  const [sessionRequirements, setSessionRequirements] = useState([]);
  const [sessionQuestions, setSessionQuestions] = useState([]);
  const [reqPanelLoading, setReqPanelLoading] = useState(false);
  const [reqPanelError, setReqPanelError] = useState('');
  const [reqPanelDone, setReqPanelDone] = useState(false);
  const [qPanelLoading, setQPanelLoading] = useState(false);
  const [qPanelError, setQPanelError] = useState('');
  const [qPanelDone, setQPanelDone] = useState(false);
  const [sessionQuestionSource, setSessionQuestionSource] = useState('');
  const [sessionQuestionFallbackReason, setSessionQuestionFallbackReason] = useState('');
  const [sessionQuestionAttempt, setSessionQuestionAttempt] = useState(0);
  const [sessionAnswers, setSessionAnswers] = useState({});

  const overLimit = sessionText.length > MAX_LENGTH;

  const handleAnswerChange = (questionId, value) => {
    setSessionAnswers((prev) => ({
      ...prev,
      [questionId]: String(value || '').slice(0, 500),
    }));
  };

  const handleRunSessionQuestions = async (
    sourceText = sessionText,
    reqs = sessionRequirements,
    { isRefresh = false } = {}
  ) => {
    setQPanelLoading(true);
    setQPanelError('');

    const answeredQuestions = isRefresh
      ? sessionQuestions.filter(
          (q) => typeof sessionAnswers[q.id] === 'string' && sessionAnswers[q.id].trim().length > 0
        )
      : [];

    const answersPayload = isRefresh
      ? answeredQuestions
          .map((q) => ({
            question: q.question,
            answer: sessionAnswers[q.id].trim().slice(0, 500),
          }))
          .slice(0, 10)
      : [];

    const previousQuestions = isRefresh
      ? [
          ...answeredQuestions.map((q) => q.question),
          ...sessionQuestions
            .filter(
              (q) => !answeredQuestions.some((answered) => answered.id === q.id)
            )
            .map((q) => q.question),
        ]
          .filter(Boolean)
          .slice(0, 20)
      : [];

    const nextAttempt = isRefresh ? sessionQuestionAttempt + 1 : 0;

    try {
      const qRes = await generateQuestionsApi({
        text: sourceText,
        requirements: reqs,
        previousQuestions,
        attempt: nextAttempt,
        answers: answersPayload,
      });

      const incoming = Array.isArray(qRes?.questions)
        ? dedupeClientQuestions(qRes.questions)
        : [];

      if (isRefresh && answeredQuestions.length > 0) {
        const answeredKeys = new Set(
          answeredQuestions.map((q) => normalizeQuestionKey(q.question))
        );
        const newUnanswered = incoming
          .filter((q) => !answeredKeys.has(normalizeQuestionKey(q.question)))
          .slice(0, 5);
        setSessionQuestions([...answeredQuestions, ...newUnanswered].slice(0, 12));
      } else {
        setSessionQuestions(incoming);
      }

      setSessionQuestionSource(
        qRes?.source === 'ai' || qRes?.source === 'fallback' ? qRes.source : ''
      );
      setSessionQuestionFallbackReason(
        qRes?.source === 'fallback' && typeof qRes?.fallbackReason === 'string'
          ? qRes.fallbackReason
          : ''
      );
      setSessionQuestionAttempt(nextAttempt);
      setQPanelDone(true);
    } catch (error) {
      setQPanelError(error.message || 'Could not generate follow-up questions.');
    } finally {
      setQPanelLoading(false);
    }
  };

  const handleRunSessionAnalysis = async (event) => {
    event?.preventDefault();
    if (reqPanelLoading || overLimit || !sessionText.trim()) return;

    setReqPanelLoading(true);
    setReqPanelError('');
    setQPanelError('');
    setSessionAnswers({});
    try {
      const reqRes = await analyzeRequirementsApi(sessionText);
      const nextReqs = Array.isArray(reqRes?.requirements) ? reqRes.requirements : [];
      setSessionRequirements(nextReqs);
      setReqPanelDone(true);
      await handleRunSessionQuestions(sessionText, nextReqs, { isRefresh: false });
    } catch (error) {
      setReqPanelError(error.message || 'Could not analyse the project description.');
    } finally {
      setReqPanelLoading(false);
    }
  };

  const sortedQuestions = [...sessionQuestions].sort(
    (a, b) => (a?.priority || 3) - (b?.priority || 3)
  );

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-[#142131] sm:text-2xl">
            Requirement &amp; Q&amp;A Analyzer
          </h2>
          <p className="mt-0.5 text-[13px] text-[#55606E]">
            Extract structured requirements and generate prioritised client follow-up questions in one pass.
          </p>
        </div>

        {(reqPanelDone || qPanelDone) && (
          <div className="flex items-center gap-3 rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-2 text-xs font-semibold">
            <span className="text-[#142131]">
              {sessionRequirements.length} requirements
            </span>
            <span className="text-[#D7D1C5]">|</span>
            <span className="text-[#087F78]">
              {sessionQuestions.length} questions
            </span>
          </div>
        )}
      </div>

      {/* Split Workspace: Input Left + Tabbed Results Right */}
      <div className="grid items-start gap-6 lg:grid-cols-[390px_minmax(0,1fr)] xl:grid-cols-[430px_minmax(0,1fr)]">
        {/* LEFT: Input Workspace */}
        <section
          aria-labelledby="analyzer-input-heading"
          className="rounded-xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(20,33,49,0.03)] lg:sticky lg:top-20"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#EFEBE3] pb-3">
            <div>
              <h3
                id="analyzer-input-heading"
                className="font-display text-sm font-bold text-[#142131]"
              >
                Client Request Input
              </h3>
              <p className="text-xs text-[#55606E]">
                Session-only — nothing is saved to database.
              </p>
            </div>
            {sessionText && (
              <button
                type="button"
                onClick={() => {
                  setSessionText('');
                  setSessionRequirements([]);
                  setSessionQuestions([]);
                  setReqPanelDone(false);
                  setQPanelDone(false);
                  setReqPanelError('');
                  setQPanelError('');
                }}
                className="text-xs font-medium text-[#55606E] hover:text-[#142131]"
              >
                Clear
              </button>
            )}
          </div>

          <form onSubmit={handleRunSessionAnalysis} className="mt-4 space-y-3.5" aria-busy={reqPanelLoading}>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor={textareaId}
                  className="text-xs font-semibold text-[#142131]"
                >
                  Project description
                </label>
                <span
                  className={`text-[11px] font-medium tabular-nums ${
                    overLimit ? 'text-red-700' : 'text-[#7B8490]'
                  }`}
                >
                  {sessionText.length} / {MAX_LENGTH}
                </span>
              </div>

              <textarea
                id={textareaId}
                rows={10}
                value={sessionText}
                onChange={(event) => setSessionText(event.target.value)}
                placeholder="Paste the client's email, chat message, or discovery notes here. Every extracted requirement is verified against the exact wording."
                className="w-full resize-y rounded-lg border border-[#D7D1C5] bg-[#FAF9F6] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#142131] placeholder:text-[#8A94A0] focus:border-[#087F78] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
              />
            </div>

            {reqPanelError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{reqPanelError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={reqPanelLoading || !sessionText.trim() || overLimit}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#087F78] px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#066963] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {reqPanelLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {reqPanelLoading ? 'Analyzing & Generating…' : 'Analyze & Generate Questions'}
            </button>

            <button
              type="button"
              onClick={() =>
                setSessionText(
                  'Build a modern client portal quickly with user login, a contact form, and mobile support. Maybe integrate Slack or email notifications later. Need it before next month.'
                )
              }
              className="w-full rounded-lg border border-[#E5E0D5] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#55606E] transition-colors hover:bg-[#F5F2EB] hover:text-[#142131]"
            >
              Insert sample client request
            </button>
          </form>
        </section>

        {/* RIGHT: Structured Tabbed Results */}
        <div className="min-w-0 space-y-4">
          {/* Underline tab switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5]">
            <div className="flex gap-1" role="tablist" aria-label="Analyzer output">
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'questions'}
                onClick={() => setRightTab('questions')}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-semibold transition-colors ${
                  rightTab === 'questions'
                    ? 'border-[#087F78] text-[#142131]'
                    : 'border-transparent text-[#55606E] hover:border-[#CFC8BA] hover:text-[#142131]'
                }`}
              >
                <HelpCircle
                  className={`h-4 w-4 ${rightTab === 'questions' ? 'text-[#087F78]' : 'text-[#7B8490]'}`}
                />
                Follow-up Questions
                <span className="rounded-md bg-[#ECE7DD] px-1.5 py-0.5 text-[11px] font-bold text-[#142131]">
                  {sortedQuestions.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'requirements'}
                onClick={() => setRightTab('requirements')}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-semibold transition-colors ${
                  rightTab === 'requirements'
                    ? 'border-[#087F78] text-[#142131]'
                    : 'border-transparent text-[#55606E] hover:border-[#CFC8BA] hover:text-[#142131]'
                }`}
              >
                <CheckSquare
                  className={`h-4 w-4 ${rightTab === 'requirements' ? 'text-[#087F78]' : 'text-[#7B8490]'}`}
                />
                Extracted Requirements
                <span className="rounded-md bg-[#ECE7DD] px-1.5 py-0.5 text-[11px] font-bold text-[#142131]">
                  {sessionRequirements.length}
                </span>
              </button>
            </div>
          </div>

          {rightTab === 'questions' ? (
            <QuestionsPanel
              questions={sortedQuestions}
              source={sessionQuestionSource}
              fallbackReason={sessionQuestionFallbackReason}
              answers={sessionAnswers}
              onAnswerChange={handleAnswerChange}
              loading={qPanelLoading}
              error={qPanelError}
              canGenerate={Boolean(sessionText.trim()) && !overLimit}
              hasGenerated={qPanelDone}
              onGenerate={() =>
                handleRunSessionQuestions(sessionText, sessionRequirements, { isRefresh: true })
              }
            />
          ) : (
            <section className="space-y-4">
              {reqPanelLoading ? (
                <div className="flex items-center justify-center rounded-xl border border-[#E5E0D5] bg-white py-16 text-sm text-[#55606E]">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#087F78]" />
                  Extracting requirements…
                </div>
              ) : !reqPanelDone ? (
                <div className="rounded-xl border border-dashed border-[#D5CFC2] bg-white px-6 py-14 text-center text-sm text-[#55606E]">
                  Paste a client description on the left and click{' '}
                  <span className="font-semibold text-[#142131]">Analyze &amp; Generate Questions</span>{' '}
                  to see categorized requirements with verbatim quotes.
                </div>
              ) : sessionRequirements.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D5CFC2] bg-white px-6 py-12 text-center text-sm text-[#55606E]">
                  No clear requirements were found. Try adding more detail about pages, features, or goals.
                </div>
              ) : (
                REQ_GROUPS.map((group) => {
                  const items = sessionRequirements.filter((item) => item.type === group.type);
                  if (items.length === 0) return null;

                  return (
                    <div
                      key={group.type}
                      className="overflow-hidden rounded-xl border border-[#E5E0D5] bg-white shadow-[0_1px_2px_rgba(20,33,49,0.02)]"
                    >
                      <div className="flex items-center justify-between border-b border-[#EFEBE3] bg-[#FAF9F6] px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${group.dotClass}`} />
                          <h4 className="font-display text-xs font-bold uppercase tracking-wider text-[#142131]">
                            {group.label}
                          </h4>
                          <span className="text-xs text-[#7B8490]">{group.description}</span>
                        </div>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${group.badgeClass}`}
                        >
                          {items.length}
                        </span>
                      </div>
                      <div className="divide-y divide-[#EFEBE3]">
                        {items.map((item) => (
                          <div key={item.id} className="space-y-1 px-4 py-3">
                            <p className="text-sm font-medium text-[#142131]">{item.text}</p>
                            {item.quote && (
                              <p className="flex items-start gap-1.5 text-xs italic text-[#55606E]">
                                <Quote className="mt-0.5 h-3 w-3 shrink-0 text-[#087F78]" />
                                &ldquo;{item.quote}&rdquo;
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
