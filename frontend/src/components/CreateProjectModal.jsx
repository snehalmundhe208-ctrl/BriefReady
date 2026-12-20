import { useState } from 'react';
import { Loader2, X } from 'lucide-react';

export function CreateProjectModal({ open, onClose, onCreate }) {
  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setError('Project title must be at least 2 characters.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onCreate({
        title: trimmedTitle,
        clientName: clientName.trim() || null,
        description: description.trim() || null,
      });
      setTitle('');
      setClientName('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(err.message || 'Could not create project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#142131]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-project-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E4DFD5] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#087F78]">
              New Project
            </p>
            <h3
              id="create-project-title"
              className="mt-1 font-display text-xl font-bold text-[#142131]"
            >
              Create a BriefReady project
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#55606E] transition-colors hover:bg-[#F5F2EB] hover:text-[#142131]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="project-title-input"
              className="mb-1.5 block text-xs font-semibold text-[#142131]"
            >
              Project Title <span className="text-rose-600">*</span>
            </label>
            <input
              id="project-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Client Onboarding Portal Redesign"
              className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-2.5 text-sm text-[#142131] placeholder:text-[#8A94A0] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
              autoFocus
            />
          </div>

          <div>
            <label
              htmlFor="project-client-input"
              className="mb-1.5 block text-xs font-semibold text-[#142131]"
            >
              Client Name <span className="font-normal text-[#7B8490]">(optional)</span>
            </label>
            <input
              id="project-client-input"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., Acme Studio"
              className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-2.5 text-sm text-[#142131] placeholder:text-[#8A94A0] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
            />
          </div>

          <div>
            <label
              htmlFor="project-desc-input"
              className="mb-1.5 block text-xs font-semibold text-[#142131]"
            >
              Project Description <span className="font-normal text-[#7B8490]">(optional)</span>
            </label>
            <textarea
              id="project-desc-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief overview included in the final brief and exported PDF."
              className="w-full rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-2.5 text-sm text-[#142131] placeholder:text-[#8A94A0] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-[#D7D1C5] bg-white px-4 py-2 text-sm font-medium text-[#142131] transition-colors hover:bg-[#F5F2EB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#142131] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#087F78] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
