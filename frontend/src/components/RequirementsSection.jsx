import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Pencil,
  Plus,
  Quote,
  Trash2,
  X,
} from 'lucide-react';

const CATEGORY_META = {
  CONFIRMED: {
    label: 'Confirmed',
    description: 'Clear, agreed requirements ready for the final brief.',
    icon: CheckCircle2,
    badgeClass: 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]',
    accentClass: 'border-l-[#087F78]',
    headerClass: 'text-[#087F78]',
  },
  UNCLEAR: {
    label: 'Unclear',
    description: 'Ambiguous requirements needing client clarification.',
    icon: HelpCircle,
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    accentClass: 'border-l-amber-500',
    headerClass: 'text-amber-700',
  },
  MISSING: {
    label: 'Missing',
    description: 'Essential project details not yet provided by the client.',
    icon: AlertCircle,
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    accentClass: 'border-l-rose-500',
    headerClass: 'text-rose-700',
  },
};

const SOURCE_LABELS = {
  AI: 'AI-labelled',
  HEURISTIC: 'Heuristic',
  MANUAL: 'Manual',
};

function RequirementCard({
  requirement,
  onSave,
  onDelete,
  busyId,
}) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(requirement.text);
  const [draftCategory, setDraftCategory] = useState(requirement.category);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState('');

  const isBusy = busyId === requirement.id;
  const meta = CATEGORY_META[requirement.category] || CATEGORY_META.UNCLEAR;

  const startEdit = () => {
    setDraftText(requirement.text);
    setDraftCategory(requirement.category);
    setValidationError('');
    setEditing(true);
  };

  const cancelEdit = () => {
    setDraftText(requirement.text);
    setDraftCategory(requirement.category);
    setValidationError('');
    setEditing(false);
  };

  const handleSave = async () => {
    const trimmed = draftText.trim();
    if (trimmed.length < 3) {
      setValidationError('Requirement text must be at least 3 characters.');
      return;
    }

    setValidationError('');
    const ok = await onSave(requirement.id, {
      text: trimmed,
      category: draftCategory,
    });
    if (ok) {
      setEditing(false);
    }
  };

  const handleDelete = async () => {
    await onDelete(requirement.id);
    setConfirmDelete(false);
  };

  return (
    <article
      className={`rounded-xl border border-[#E4DFD5] border-l-4 bg-white p-4 shadow-[0_1px_3px_rgba(20,33,49,0.03)] ${meta.accentClass}`}
    >
      {editing ? (
        <div className="space-y-3">
          {validationError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
              {validationError}
            </p>
          )}

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#55606E]">
              Requirement Text
            </label>
            <textarea
              rows={3}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
            />
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#55606E]">
                Category
              </label>
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value)}
                className="rounded-xl border border-[#D7D1C5] bg-white px-3 py-2 text-sm font-medium text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
              >
                <option value="CONFIRMED">Confirmed</option>
                <option value="UNCLEAR">Unclear</option>
                <option value="MISSING">Missing</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cancelEdit}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7D1C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB] disabled:opacity-60"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#087F78] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066963] disabled:opacity-60"
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Save
              </button>
            </div>
          </div>

          {requirement.originalQuote && (
            <div className="rounded-lg border border-[#EBE6DC] bg-[#F5F2EB]/70 px-3 py-2 text-xs text-[#55606E]">
              <span className="font-semibold text-[#142131]">
                Preserved client quote:{' '}
              </span>
              <span className="italic">&ldquo;{requirement.originalQuote}&rdquo;</span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium leading-relaxed text-[#142131]">
              {requirement.text}
            </p>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={startEdit}
                disabled={isBusy}
                className="rounded-lg p-1.5 text-[#55606E] transition-colors hover:bg-[#F5F2EB] hover:text-[#142131]"
                title="Edit requirement"
                aria-label="Edit requirement"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>

              {confirmDelete ? (
                <div className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1">
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isBusy}
                    className="text-[11px] font-semibold text-rose-700 hover:underline"
                  >
                    {isBusy ? 'Removing…' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-[11px] text-[#55606E] hover:text-[#142131]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={isBusy}
                  className="rounded-lg p-1.5 text-[#55606E] transition-colors hover:bg-rose-50 hover:text-rose-700"
                  title="Remove requirement"
                  aria-label="Remove requirement"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
            >
              {meta.label}
            </span>
            <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-2 py-0.5 text-[11px] font-medium text-[#55606E]">
              {SOURCE_LABELS[requirement.source] || requirement.source}
            </span>
            {requirement.isEdited && (
              <span className="rounded-full border border-[#CBE4E1] bg-white px-2 py-0.5 text-[11px] font-medium text-[#087F78]">
                Edited
              </span>
            )}
          </div>

          {requirement.originalQuote && (
            <div className="flex items-start gap-2 rounded-lg border border-[#ECE7DD] bg-[#F5F2EB]/65 px-3 py-2 text-xs text-[#55606E]">
              <Quote className="mt-0.5 h-3 w-3 shrink-0 text-[#087F78]" />
              <div>
                <span className="font-semibold text-[#142131]">Client quote: </span>
                <span className="italic">&ldquo;{requirement.originalQuote}&rdquo;</span>
              </div>
            </div>
          )}

          {requirement.isEdited &&
            requirement.originalText &&
            requirement.originalText !== requirement.text && (
              <p className="text-[11px] text-[#7B8490]">
                <span className="font-medium">Original wording:</span>{' '}
                {requirement.originalText}
                {requirement.originalCategory &&
                requirement.originalCategory !== requirement.category
                  ? ` (${requirement.originalCategory})`
                  : ''}
              </p>
            )}
        </div>
      )}
    </article>
  );
}

export function RequirementsSection({
  requirements,
  onAddRequirement,
  onUpdateRequirement,
  onDeleteRequirement,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState('CONFIRMED');
  const [newQuote, setNewQuote] = useState('');
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const grouped = {
    CONFIRMED: requirements.filter((r) => r.category === 'CONFIRMED'),
    UNCLEAR: requirements.filter((r) => r.category === 'UNCLEAR'),
    MISSING: requirements.filter((r) => r.category === 'MISSING'),
  };

  const handleAdd = async (event) => {
    event.preventDefault();
    const trimmed = newText.trim();
    if (trimmed.length < 3) {
      setAddError('Requirement text must be at least 3 characters.');
      return;
    }

    setAddError('');
    setAdding(true);
    try {
      await onAddRequirement({
        text: trimmed,
        category: newCategory,
        originalQuote: newQuote.trim() || null,
      });
      setNewText('');
      setNewQuote('');
      setNewCategory('CONFIRMED');
      setShowAddForm(false);
    } catch (err) {
      setAddError(err.message || 'Could not add requirement.');
    } finally {
      setAdding(false);
    }
  };

  const handleSave = async (id, data) => {
    setBusyId(id);
    try {
      await onUpdateRequirement(id, data);
      return true;
    } catch {
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id) => {
    setBusyId(id);
    try {
      await onDeleteRequirement(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#142131]">
            Review &amp; Edit Requirements
          </h3>
          <p className="text-xs text-[#55606E]">
            Original client quotes and initial wording are preserved separately from your edits.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#142131] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78]"
        >
          <Plus className="h-4 w-4" />
          Add Requirement
        </button>
      </div>

      {/* Add requirement form */}
      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-2xl border border-[#CBE4E1] bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-display text-sm font-bold text-[#142131]">
              New Requirement
            </h4>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setAddError('');
              }}
              className="text-xs font-medium text-[#55606E] hover:text-[#142131]"
            >
              Close
            </button>
          </div>

          {addError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {addError}
            </p>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#142131]">
              Requirement Description <span className="text-rose-600">*</span>
            </label>
            <textarea
              rows={2}
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Describe the requirement clearly..."
              className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142131]">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
              >
                <option value="CONFIRMED">Confirmed</option>
                <option value="UNCLEAR">Unclear</option>
                <option value="MISSING">Missing</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142131]">
                Original Client Quote{' '}
                <span className="font-normal text-[#7B8490]">(optional)</span>
              </label>
              <input
                type="text"
                value={newQuote}
                onChange={(e) => setNewQuote(e.target.value)}
                placeholder="Exact quote from client message or call"
                className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setAddError('');
              }}
              className="rounded-lg border border-[#D7D1C5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#142131] hover:bg-[#F5F2EB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={adding}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#087F78] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#066963] disabled:opacity-60"
            >
              {adding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Requirement
            </button>
          </div>
        </form>
      )}

      {/* Three category groups */}
      {['CONFIRMED', 'UNCLEAR', 'MISSING'].map((category) => {
        const meta = CATEGORY_META[category];
        const Icon = meta.icon;
        const items = grouped[category];

        return (
          <section
            key={category}
            className="rounded-2xl border border-[#E4DFD5] bg-[#FAF9F6] p-4 sm:p-5"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Icon className={`h-5 w-5 ${meta.headerClass}`} />
                <div>
                  <h4 className="font-display text-sm font-bold text-[#142131]">
                    {meta.label} Requirements
                  </h4>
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
              <div className="rounded-xl border border-dashed border-[#D7D1C5] bg-white/70 px-4 py-6 text-center text-xs text-[#7B8490]">
                No {meta.label.toLowerCase()} requirements yet.
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((req) => (
                  <RequirementCard
                    key={req.id}
                    requirement={req}
                    onSave={handleSave}
                    onDelete={handleDelete}
                    busyId={busyId}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
