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
    description: 'Agreed requirements ready for the final brief.',
    icon: CheckCircle2,
    dotClass: 'bg-green-600',
    badgeClass: 'border-green-200 bg-green-50 text-green-800',
    headerClass: 'text-green-800',
  },
  UNCLEAR: {
    label: 'Unclear',
    description: 'Ambiguous points needing client clarification.',
    icon: HelpCircle,
    dotClass: 'bg-amber-500',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    headerClass: 'text-amber-800',
  },
  MISSING: {
    label: 'Missing',
    description: 'Essential project details not yet specified.',
    icon: AlertCircle,
    dotClass: 'bg-red-600',
    badgeClass: 'border-red-200 bg-red-50 text-red-700',
    headerClass: 'text-red-700',
  },
};

const SOURCE_LABELS = {
  AI: 'AI',
  HEURISTIC: 'Basic',
  MANUAL: 'Manual',
};

function RequirementRow({ requirement, onSave, onDelete, busyId }) {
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

  if (editing) {
    return (
      <div className="bg-[#FAF9F6] p-4 space-y-3">
        {validationError && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
            {validationError}
          </p>
        )}

        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#55606E]">
            Requirement Text
          </label>
          <textarea
            rows={2}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={draftCategory}
            onChange={(e) => setDraftCategory(e.target.value)}
            aria-label="Requirement category"
            className="rounded-lg border border-[#D7D1C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#142131] focus:border-[#087F78] focus:outline-none"
          >
            <option value="CONFIRMED">Confirmed</option>
            <option value="UNCLEAR">Unclear</option>
            <option value="MISSING">Missing</option>
          </select>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelEdit}
              disabled={isBusy}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D7D1C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#142131] hover:bg-[#F5F2EB]"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isBusy}
              className="inline-flex items-center gap-1 rounded-lg bg-[#087F78] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#066963]"
            >
              {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Save
            </button>
          </div>
        </div>

        {requirement.originalQuote && (
          <p className="text-xs italic text-[#55606E]">
            Preserved quote: &ldquo;{requirement.originalQuote}&rdquo;
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="group flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-[#FAF9F6]/70 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start gap-2.5">
          <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`} />
          <p className="text-sm font-medium leading-relaxed text-[#142131]">
            {requirement.text}
          </p>
        </div>

        {requirement.originalQuote && (
          <div className="ml-4.5 flex items-start gap-1.5 text-xs text-[#55606E]">
            <Quote className="mt-0.5 h-3 w-3 shrink-0 text-[#087F78]" />
            <span className="italic">&ldquo;{requirement.originalQuote}&rdquo;</span>
          </div>
        )}

        {requirement.isEdited &&
          requirement.originalText &&
          requirement.originalText !== requirement.text && (
            <p className="ml-4.5 text-[11px] text-[#7B8490]">
              Original: {requirement.originalText}
            </p>
          )}
      </div>

      <div className="ml-4.5 flex shrink-0 items-center gap-2 sm:ml-0">
        <span className="rounded-md border border-[#E5E0D5] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-medium text-[#55606E]">
          {SOURCE_LABELS[requirement.source] || requirement.source}
        </span>
        {requirement.isEdited && (
          <span className="rounded-md border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700">
            Edited
          </span>
        )}

        <button
          type="button"
          onClick={startEdit}
          disabled={isBusy}
          className="rounded-md p-1.5 text-[#55606E] transition-colors hover:bg-[#EFEBE3] hover:text-[#142131]"
          title="Edit requirement"
          aria-label="Edit requirement"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>

        {confirmDelete ? (
          <div className="flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1">
            <button
              type="button"
              onClick={handleDelete}
              disabled={isBusy}
              className="text-[11px] font-semibold text-red-700 hover:underline"
            >
              {isBusy ? '…' : 'Confirm'}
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
            className="rounded-md p-1.5 text-[#55606E] transition-colors hover:bg-red-50 hover:text-red-700"
            title="Remove requirement"
            aria-label="Remove requirement"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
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
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-bold text-[#142131]">
            Requirement Review ({requirements.length})
          </h3>
          <p className="text-xs text-[#55606E]">
            Original client quotes and initial wording are preserved separately from edits.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7D1C5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#FAF9F6]"
        >
          <Plus className="h-3.5 w-3.5 text-[#087F78]" />
          Add Requirement
        </button>
      </div>

      {/* Add requirement form */}
      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-xl border border-[#CBE4E1] bg-white p-4 shadow-sm"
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
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {addError}
            </p>
          )}

          <textarea
            rows={2}
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Describe the requirement clearly..."
            className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              aria-label="Category"
              className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none"
            >
              <option value="CONFIRMED">Confirmed</option>
              <option value="UNCLEAR">Unclear</option>
              <option value="MISSING">Missing</option>
            </select>

            <input
              type="text"
              value={newQuote}
              onChange={(e) => setNewQuote(e.target.value)}
              placeholder="Original client quote (optional)"
              className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setAddError('');
              }}
              className="rounded-lg border border-[#D7D1C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#142131]"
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

      {/* Structured grouped requirement tables */}
      {['CONFIRMED', 'UNCLEAR', 'MISSING'].map((category) => {
        const meta = CATEGORY_META[category];
        const Icon = meta.icon;
        const items = grouped[category];

        return (
          <section
            key={category}
            className="overflow-hidden rounded-xl border border-[#E5E0D5] bg-white shadow-[0_1px_2px_rgba(20,33,49,0.02)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEBE3] bg-[#FAF9F6] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Icon className={`h-4 w-4 ${meta.headerClass}`} />
                <h4 className="font-display text-xs font-bold uppercase tracking-wider text-[#142131]">
                  {meta.label}
                </h4>
                <span className="hidden text-xs text-[#7B8490] sm:inline">
                  &mdash; {meta.description}
                </span>
              </div>

              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
              >
                {items.length}
              </span>
            </div>

            {items.length === 0 ? (
              <p className="px-4 py-5 text-center text-xs text-[#7B8490]">
                No {meta.label.toLowerCase()} requirements yet.
              </p>
            ) : (
              <div className="divide-y divide-[#EFEBE3]">
                {items.map((req) => (
                  <RequirementRow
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
