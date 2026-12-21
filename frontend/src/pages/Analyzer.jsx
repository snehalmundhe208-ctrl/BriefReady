import { useState } from 'react';
import { RequirementsPanel } from '../components/RequirementsPanel.jsx';
import { QuestionsPanel } from '../components/QuestionsPanel.jsx';
import {
  analyzeRequirementsApi,
  generateQuestionsApi,
} from '../services/analysisApi.js';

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

  const handleRunSessionAnalysis = async () => {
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

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E4DFD5] bg-white px-6 py-5 shadow-[0_1px_3px_rgba(20,33,49,0.03)] sm:px-7">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#087F78]">
          Workspace Tool
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#142131]">
          Requirement Analyzer
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[#55606E]">
          Analyse a client request and get follow-up questions.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <RequirementsPanel
          text={sessionText}
          onTextChange={setSessionText}
          requirements={sessionRequirements}
          loading={reqPanelLoading}
          error={reqPanelError}
          hasAnalyzed={reqPanelDone}
          onAnalyze={handleRunSessionAnalysis}
        />
        <QuestionsPanel
          questions={sessionQuestions}
          source={sessionQuestionSource}
          fallbackReason={sessionQuestionFallbackReason}
          answers={sessionAnswers}
          onAnswerChange={handleAnswerChange}
          loading={qPanelLoading}
          error={qPanelError}
          canGenerate={Boolean(sessionText.trim()) && sessionText.length <= 5000}
          hasGenerated={qPanelDone}
          onGenerate={() =>
            handleRunSessionQuestions(sessionText, sessionRequirements, { isRefresh: true })
          }
        />
      </div>
    </div>
  );
}
