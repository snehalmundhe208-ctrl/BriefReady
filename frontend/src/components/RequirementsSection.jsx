import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

const CATEGORY_META = {
  CONFIRMED: {
    label: 'Confirmed',
    description: 'Clear, agreed requirements ready for the final brief.',
    icon: CheckCircle2,
    badgeClass: 'border-[#B8DCD8] bg-[#E6F2F1] text-[#055651]',
    headerClass: 'text-[#087F78]',
  },
  UNCLEAR: {
    label: 'Unclear',
    description: 'Ambiguous requirements needing client clarification.',
    icon: HelpCircle,
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
    headerClass: 'text-amber-700',
  },
  MISSING: {
    label: 'Missing',
    description: 'Essential project details not yet provided by the client.',
    icon: AlertCircle,
    badgeClass: 'border-rose-300 bg-rose-50 text-rose-800',
    headerClass: 'text-rose-700',
  },
};

const SOURCE_LABELS = {
  AI: 'AI-labelled',
  HEURISTIC: 'Heuristic',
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
  const StatusIcon = meta.icon;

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
    <div className="px-5 py-4 transition-colors hover:bg-[#FAF9F6]/70">
      {editing ? (
        <div className="space-y-3 rounded-xl border border-[#DCEAE8] bg-[#FAF9F6] p-4">
          {validationError && (
            <p className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-800">
              {validationError}
            </p>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#142131]">
              Requirement text
            </label>
            <textarea
              rows={2}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="w-full max-w-[75ch] rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
            />
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142131]">
                Category
              </label>
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value)}
                className="min-h-[40px] rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-sm font-medium text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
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
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] disabled:opacity-60"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isBusy}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-[#087F78] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066963] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] disabled:opacity-60"
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Save
              </button>
            </div>
          </div>

          {requirement.originalQuote && (
            <blockquote className="max-w-[70ch] border-l-2 border-[#087F78] pl-3 text-xs italic leading-relaxed text-[#55606E]">
              &ldquo;{requirement.originalQuote}&rdquo;
            </blockquote>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
              >
                <StatusIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{meta.label}</span>
              </span>

              <span className="text-xs text-[#55606E]">
                {SOURCE_LABELS[requirement.source] || requirement.source}
              </span>

              {requirement.isEdited && (
                <span className="rounded-full border border-[#CBE4E1] bg-white px-2 py-0.5 text-[11px] font-medium text-[#055651]">
                  Edited
                </span>
              )}
            </div>

            <p className="max-w-[75ch] text-sm font-medium leading-relaxed text-[#142131]">
              {requirement.text}
            </p>

            {requirement.originalQuote && (
              <blockquote className="max-w-[70ch] border-l-2 border-[#087F78] pl-3 text-xs italic leading-relaxed text-[#55606E]">
                &ldquo;{requirement.originalQuote}&rdquo;
              </blockquote>
            )}

            {requirement.isEdited &&
              requirement.originalText &&
              requirement.originalText !== requirement.text && (
                <p className="max-w-[70ch] text-xs text-[#55606E]">
                  <span className="font-medium text-[#142131]">Original wording:</span>{' '}
                  {requirement.originalText}
                  {requirement.originalCategory &&
                  requirement.originalCategory !== requirement.category
                    ? ` (${requirement.originalCategory})`
                    : ''}
                </p>
              )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={startEdit}
              disabled={isBusy}
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[10px] text-[#55606E] transition-colors hover:bg-[#F5F2EB] hover:text-[#142131] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
              title="Edit requirement"
              aria-label="Edit requirement"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {confirmDelete ? (
              <div className="flex items-center gap-1.5 rounded-[10px] border border-rose-200 bg-rose-50 px-2.5 py-1">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isBusy}
                  className="text-xs font-semibold text-rose-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
                >
                  {isBusy ? 'Removing…' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-[#55606E] hover:text-[#142131] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={isBusy}
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[10px] text-[#55606E] transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
                title="Remove requirement"
                aria-label="Remove requirement"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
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
  const [collapsedGroups, setCollapsedGroups] = useState({});

  const grouped = {
    CONFIRMED: requirements.filter((r) => r.category === 'CONFIRMED'),
    UNCLEAR: requirements.filter((r) => r.category === 'UNCLEAR'),
    MISSING: requirements.filter((r) => r.category === 'MISSING'),
  };

  const toggleGroup = (category) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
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
            Review and edit requirements
          </h3>
          <p className="mt-0.5 text-sm text-[#55606E]">
            Client quotes stay attached beneath each requirement as source evidence.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-[#D7D1C5] bg-white px-4 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4 text-[#087F78]" aria-hidden="true" />
          Add requirement
        </button>
      </div>

      {/* Add requirement form */}
      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-2xl border border-[#CBE4E1] bg-white p-5 shadow-[0_8px_24px_-14px_rgba(20,33,49,0.1)]"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-display text-sm font-bold text-[#142131]">
              New requirement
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
            <p className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {addError}
            </p>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#142131]">
              Requirement description <span className="text-rose-700">*</span>
            </label>
            <textarea
              rows={2}
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Describe the requirement clearly..."
              className="w-full rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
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
                className="w-full min-h-[40px] rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
              >
                <option value="CONFIRMED">Confirmed</option>
                <option value="UNCLEAR">Unclear</option>
                <option value="MISSING">Missing</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142131]">
                Original client quote{' '}
                <span className="font-normal text-[#55606E]">(optional)</span>
              </label>
              <input
                type="text"
                value={newQuote}
                onChange={(e) => setNewQuote(e.target.value)}
                placeholder="Exact quote from client message or call"
                className="w-full min-h-[40px] rounded-[10px] border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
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
              className="inline-flex min-h-[40px] items-center rounded-[10px] border border-[#D7D1C5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#142131] hover:bg-[#F5F2EB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={adding}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-[#087F78] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#066963] disabled:opacity-60"
            >
              {adding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save requirement
            </button>
          </div>
        </form>
      )}

      {/* Three category groups as flat ledger sections */}
      {['CONFIRMED', 'UNCLEAR', 'MISSING'].map((category) => {
        const meta = CATEGORY_META[category];
        const Icon = meta.icon;
        const items = grouped[category];
        const isCollapsed = Boolean(collapsedGroups[category]);

        return (
          <section
            key={category}
            className="overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-[0_6px_24px_-14px_rgba(20,33,49,0.08)]"
          >
            <button
              type="button"
              aria-expanded={!isCollapsed}
              onClick={() => toggleGroup(category)}
              className="flex w-full items-center justify-between gap-3 border-b border-[#EFEBE3] bg-[#FAF9F6] px-5 py-3.5 text-left transition-colors hover:bg-[#F5F2EB]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#087F78]"
            >
              <div className="flex items-center gap-2.5">
                {isCollapsed ? (
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#55606E]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#55606E]" aria-hidden="true" />
                )}
                <Icon className={`h-4 w-4 shrink-0 ${meta.headerClass}`} aria-hidden="true" />
                <div>
                  <h4 className="font-display text-sm font-bold text-[#142131]">
                    {meta.label} requirements
                  </h4>
                  <p className="text-xs text-[#55606E]">{meta.description}</p>
                </div>
              </div>

              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${meta.badgeClass}`}
              >
                {items.length}
              </span>
            </button>

            {!isCollapsed && (
              items.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-[#55606E]">
                  No {meta.label.toLowerCase()} requirements yet.
                </div>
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
              )
            )}
          </section>
        );
      })}
    </div>
  );
}
