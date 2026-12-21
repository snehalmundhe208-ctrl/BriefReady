import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';

const CATEGORY_BADGES = {
  CONFIRMED: 'border-green-200 bg-green-50 text-green-800',
  UNCLEAR: 'border-amber-200 bg-amber-50 text-amber-800',
  MISSING: 'border-red-200 bg-red-50 text-red-700',
};

const SUGGESTION_SOURCE_META = {
  gemini: {
    label: 'Gemini AI suggestion',
    className: 'border-[#CBE4E1] bg-white text-[#087F78]',
  },
  openai: {
    label: 'OpenAI suggestion',
    className: 'border-[#CBE4E1] bg-white text-[#087F78]',
  },
  heuristic: {
    label: 'Heuristic suggestion',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
};

function SuggestionReviewCard({
  suggestion,
  currentRequirement,
  onApprove,
  onReject,
  busy,
}) {
  const [text, setText] = useState(suggestion.suggestedText);
  const [category, setCategory] = useState(suggestion.suggestedCategory);
  const [error, setError] = useState('');
  const sourceMeta =
    SUGGESTION_SOURCE_META[suggestion.analysisSource] ||
    SUGGESTION_SOURCE_META.heuristic;

  const handleApprove = async () => {
    const trimmed = text.trim();
    if (trimmed.length < 3) {
      setError('Updated requirement text must be at least 3 characters.');
      return;
    }
    setError('');
    await onApprove(suggestion.id, {
      suggestedText: trimmed,
      suggestedCategory: category,
    });
  };

  return (
    <div className="mt-3 rounded-xl border border-[#8FC7C3] bg-[#F2F9F8] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[#066963]">
          <Sparkles className="h-4 w-4 text-[#087F78]" />
          Suggested Requirement Update &mdash; Review Before Applying
        </div>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${sourceMeta.className}`}
        >
          {sourceMeta.label}
        </span>
      </div>

      <p className="text-xs text-[#384352]">{suggestion.rationale}</p>

      {currentRequirement && (
        <div className="rounded-lg border border-[#DCEAE8] bg-white/80 px-3 py-2 text-xs text-[#55606E]">
          <span className="font-semibold text-[#142131]">Current ({currentRequirement.category}): </span>
          {currentRequirement.text}
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
          {error}
        </p>
      )}

      <div>
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#142131]">
          Updated Requirement Text
        </label>
        <textarea
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-lg border border-[#C3DBD8] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
        />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#142131]">
            New Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-[#C3DBD8] bg-white px-3 py-1.5 text-xs font-semibold text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
          >
            <option value="CONFIRMED">Confirmed (Resolved)</option>
            <option value="UNCLEAR">Unclear</option>
            <option value="MISSING">Missing</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onReject(suggestion.id)}
            disabled={busy}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D7D1C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#55606E] transition-colors hover:bg-[#F5F2EB] hover:text-[#142131] disabled:opacity-60"
          >
            <X className="h-3.5 w-3.5" />
            Reject
          </button>
          <button
            type="button"
            onClick={handleApprove}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087F78] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066963] disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Approve &amp; Apply
          </button>
        </div>
      </div>
    </div>
  );
}

function QuestionResponseCard({
  question,
  onSaveResponse,
  onUpdateResponse,
  onSuggestUpdate,
  onApproveSuggestion,
  onRejectSuggestion,
}) {
  const latestResponse =
    question.responses && question.responses.length > 0
      ? question.responses[0]
      : null;

  const pendingSuggestion = latestResponse?.suggestions?.find(
    (s) => s.status === 'PENDING'
  );

  const [draftResponse, setDraftResponse] = useState(
    latestResponse ? latestResponse.responseText : ''
  );
  const [editingResponse, setEditingResponse] = useState(!latestResponse);
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleSave = async () => {
    const trimmed = draftResponse.trim();
    if (trimmed.length < 2) {
      setLocalError('Please enter a client response before saving.');
      return;
    }

    setLocalError('');
    setSaving(true);
    try {
      if (latestResponse) {
        await onUpdateResponse(latestResponse.id, trimmed);
      } else {
        await onSaveResponse(question.id, trimmed);
      }
      setEditingResponse(false);
    } catch (err) {
      setLocalError(err.message || 'Could not save client response.');
    } finally {
      setSaving(false);
    }
  };

  const handleSuggest = async () => {
    if (!latestResponse) return;
    setLocalError('');
    setSuggesting(true);
    try {
      await onSuggestUpdate(latestResponse.id);
    } catch (err) {
      setLocalError(err.message || 'Could not generate an update suggestion.');
    } finally {
      setSuggesting(false);
    }
  };

  const handleApprove = async (suggestionId, overrides) => {
    setReviewBusy(true);
    try {
      await onApproveSuggestion(suggestionId, overrides);
    } finally {
      setReviewBusy(false);
    }
  };

  const handleReject = async (suggestionId) => {
    setReviewBusy(true);
    try {
      await onRejectSuggestion(suggestionId);
    } finally {
      setReviewBusy(false);
    }
  };

  return (
    <article className="rounded-2xl border border-[#E4DFD5] bg-white p-5 shadow-[0_1px_3px_rgba(20,33,49,0.03)]">
      {/* Question & Linked Requirement */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {question.isResolved ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#CBE4E1] bg-[#E6F2F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#066963]">
                <CheckCircle2 className="h-3 w-3" />
                Resolved
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                Awaiting Resolution
              </span>
            )}

            {question.requirement && (
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  CATEGORY_BADGES[question.requirement.category] ||
                  'border-[#E4DFD5] bg-[#F5F2EB] text-[#55606E]'
                }`}
              >
                Linked: {question.requirement.category}
              </span>
            )}
          </div>

          <h4 className="font-display text-sm font-bold leading-snug text-[#142131]">
            {question.questionText}
          </h4>
        </div>
      </div>

      {question.requirement && (
        <div className="mt-3 rounded-xl border border-[#EBE6DC] bg-[#F5F2EB]/70 px-3.5 py-2.5 text-xs text-[#4C5866]">
          <span className="font-semibold text-[#142131]">Related requirement: </span>
          {question.requirement.text}
        </div>
      )}

      {localError && (
        <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {localError}
        </p>
      )}

      {/* Client response editor / viewer */}
      <div className="mt-4">
        {editingResponse ? (
          <div className="space-y-2.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#55606E]">
              Client Response
            </label>
            <textarea
              rows={2}
              value={draftResponse}
              onChange={(e) => setDraftResponse(e.target.value)}
              placeholder="Paste or type the client's answer here..."
              className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-2.5 text-sm text-[#142131] placeholder:text-[#8A94A0] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
            />
            <div className="flex items-center justify-end gap-2">
              {latestResponse && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftResponse(latestResponse.responseText);
                    setLocalError('');
                    setEditingResponse(false);
                  }}
                  className="rounded-lg border border-[#D7D1C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#142131] hover:bg-[#F5F2EB]"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#142131] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#087F78] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {latestResponse ? 'Save Changes' : 'Save Response'}
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#087F78]">
                  Saved Client Response
                </p>
                <p className="text-sm leading-relaxed text-[#142131]">
                  {latestResponse.responseText}
                </p>
                {latestResponse.originalResponseText &&
                  latestResponse.originalResponseText !==
                    latestResponse.responseText && (
                    <p className="text-[11px] text-[#7B8490]">
                      <span className="font-medium">Original response:</span>{' '}
                      {latestResponse.originalResponseText}
                    </p>
                  )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setDraftResponse(latestResponse.responseText);
                  setEditingResponse(true);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D7D1C5] bg-white px-2.5 py-1 text-xs font-medium text-[#142131] hover:bg-[#F5F2EB]"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
            </div>

            {question.requirement && !pendingSuggestion && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4DFD5] pt-3">
                <p className="text-[11px] text-[#55606E]">
                  Generate an update suggestion to review before updating the requirement.
                </p>
                <button
                  type="button"
                  onClick={handleSuggest}
                  disabled={suggesting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#087F78] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066963] disabled:opacity-60"
                >
                  {suggesting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Suggest Update
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pending Suggestion Review */}
      {pendingSuggestion && (
        <SuggestionReviewCard
          key={pendingSuggestion.id}
          suggestion={pendingSuggestion}
          currentRequirement={question.requirement}
          onApprove={handleApprove}
          onReject={handleReject}
          busy={reviewBusy}
        />
      )}
    </article>
  );
}

export function ClientResponsesSection({
  questions,
  requirements,
  onAddQuestion,
  onSaveResponse,
  onUpdateResponse,
  onSuggestUpdate,
  onApproveSuggestion,
  onRejectSuggestion,
}) {
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [linkedReqId, setLinkedReqId] = useState('');
  const [questionError, setQuestionError] = useState('');
  const [addingQuestion, setAddingQuestion] = useState(false);

  const handleAddQuestion = async (event) => {
    event.preventDefault();
    const trimmed = questionText.trim();
    if (trimmed.length < 5) {
      setQuestionError('Question must be at least 5 characters.');
      return;
    }

    setQuestionError('');
    setAddingQuestion(true);
    try {
      await onAddQuestion({
        questionText: trimmed,
        requirementId: linkedReqId || null,
      });
      setQuestionText('');
      setLinkedReqId('');
      setShowAddQuestion(false);
    } catch (err) {
      setQuestionError(err.message || 'Could not add question.');
    } finally {
      setAddingQuestion(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#142131]">
            Client Questions &amp; Responses
          </h3>
          <p className="text-xs text-[#55606E]">
            Record client answers, review suggested updates, and approve resolved items into Confirmed.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddQuestion((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#142131] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78]"
        >
          <Plus className="h-4 w-4" />
          Add Question
        </button>
      </div>

      {showAddQuestion && (
        <form
          onSubmit={handleAddQuestion}
          className="space-y-3 rounded-2xl border border-[#CBE4E1] bg-white p-5 shadow-sm"
        >
          <h4 className="font-display text-sm font-bold text-[#142131]">
            Add Client Question
          </h4>
          {questionError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {questionError}
            </p>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#142131]">
              Question <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="e.g., What is the target launch date for phase one?"
              className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#142131]">
              Related Requirement{' '}
              <span className="font-normal text-[#7B8490]">(optional)</span>
            </label>
            <select
              value={linkedReqId}
              onChange={(e) => setLinkedReqId(e.target.value)}
              className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
            >
              <option value="">No specific requirement linked</option>
              {requirements.map((req) => (
                <option key={req.id} value={req.id}>
                  [{req.category}] {req.text.slice(0, 80)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddQuestion(false);
                setQuestionError('');
              }}
              className="rounded-lg border border-[#D7D1C5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#142131] hover:bg-[#F5F2EB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addingQuestion}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#087F78] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#066963] disabled:opacity-60"
            >
              {addingQuestion && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Question
            </button>
          </div>
        </form>
      )}

      {questions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-14 text-center">
          <MessageSquarePlus className="mb-3 h-8 w-8 text-[#087F78]" />
          <h4 className="font-display text-base font-bold text-[#142131]">
            No client questions yet
          </h4>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#55606E]">
            Run requirement analysis on client notes to generate suggested questions, or add one manually to capture client answers.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q) => (
            <QuestionResponseCard
              key={q.id}
              question={q}
              onSaveResponse={onSaveResponse}
              onUpdateResponse={onUpdateResponse}
              onSuggestUpdate={onSuggestUpdate}
              onApproveSuggestion={onApproveSuggestion}
              onRejectSuggestion={onRejectSuggestion}
            />
          ))}
        </div>
      )}
    </div>
  );
}
