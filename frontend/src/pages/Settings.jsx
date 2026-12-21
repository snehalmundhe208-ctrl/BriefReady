import { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences.js';

export default function Settings() {
  const { preferences, updatePreferences, resetPreferences } = usePreferences();
  const [savedNotice, setSavedNotice] = useState('');

  const applyChange = (patch, label) => {
    updatePreferences(patch);
    setSavedNotice(label || 'Preferences saved');
    setTimeout(() => setSavedNotice(''), 2200);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-[#142131] sm:text-2xl">
            Workspace Preferences
          </h2>
          <p className="mt-0.5 text-[13px] text-[#55606E]">
            Saved locally in your browser and applied immediately across BriefReady.
          </p>
        </div>

        {savedNotice && (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-800"
          >
            <Check className="h-3.5 w-3.5" />
            {savedNotice}
          </span>
        )}
      </div>

      <div className="divide-y divide-[#EFEBE3] rounded-xl border border-[#E5E0D5] bg-white shadow-[0_1px_2px_rgba(20,33,49,0.03)]">
        {/* Default Project Type */}
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <label
              htmlFor="pref-project-type"
              className="font-display text-sm font-bold text-[#142131]"
            >
              Default Project Type (Instant Brief Tool)
            </label>
            <p className="mt-0.5 text-xs text-[#55606E]">
              Pre-selected category when opening the Instant Brief Tool.
            </p>
          </div>
          <select
            id="pref-project-type"
            value={preferences.defaultProjectType}
            onChange={(e) =>
              applyChange({ defaultProjectType: e.target.value }, 'Default project type saved')
            }
            className="w-full rounded-lg border border-[#D7D1C5] bg-[#FAF9F6] px-3 py-2 text-sm font-medium text-[#142131] focus:border-[#087F78] focus:bg-white focus:outline-none sm:w-52"
          >
            <option value="Website">Website</option>
            <option value="Mobile App">Mobile App</option>
            <option value="Branding">Branding</option>
            <option value="General Software">General Software</option>
          </select>
        </div>

        {/* Default Workspace Tab */}
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <label
              htmlFor="pref-dashboard-tab"
              className="font-display text-sm font-bold text-[#142131]"
            >
              Default Project Workspace Tab
            </label>
            <p className="mt-0.5 text-xs text-[#55606E]">
              Which tab opens first when you open a project from the Dashboard.
            </p>
          </div>
          <select
            id="pref-dashboard-tab"
            value={preferences.defaultDashboardTab}
            onChange={(e) =>
              applyChange({ defaultDashboardTab: e.target.value }, 'Default workspace tab saved')
            }
            className="w-full rounded-lg border border-[#D7D1C5] bg-[#FAF9F6] px-3 py-2 text-sm font-medium text-[#142131] focus:border-[#087F78] focus:bg-white focus:outline-none sm:w-52"
          >
            <option value="requirements">Requirements</option>
            <option value="responses">Client Responses</option>
            <option value="brief">Final Brief &amp; PDF</option>
            <option value="estimates">Cost &amp; Time Estimates</option>
          </select>
        </div>

        {/* Table Row Density */}
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-sm font-bold text-[#142131]">
              Project List &amp; Requirement Density
            </p>
            <p className="mt-0.5 text-xs text-[#55606E]">
              Controls vertical row spacing in the Projects table and Requirement review lists.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[#D7D1C5] bg-[#F5F2EB] p-0.5 text-xs font-semibold">
            {['comfortable', 'compact'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => applyChange({ tableDensity: mode }, `Density set to ${mode}`)}
                className={`rounded-md px-3 py-1.5 capitalize transition-colors ${
                  preferences.tableDensity === mode
                    ? 'bg-white text-[#142131] shadow-xs'
                    : 'text-[#55606E] hover:text-[#142131]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Show Quotes in On-Screen Brief Preview */}
        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <label
              htmlFor="pref-show-quotes"
              className="font-display text-sm font-bold text-[#142131]"
            >
              Show Client Quotes in Brief Preview
            </label>
            <p className="mt-0.5 text-xs text-[#55606E]">
              Display original verbatim client quotes beneath requirements in the on-screen Final Brief preview.
            </p>
          </div>
          <input
            id="pref-show-quotes"
            type="checkbox"
            checked={Boolean(preferences.showQuotesInBrief)}
            onChange={(e) =>
              applyChange(
                { showQuotesInBrief: e.target.checked },
                e.target.checked ? 'Quotes enabled in brief preview' : 'Quotes hidden in brief preview'
              )
            }
            className="h-4 w-4 rounded border-[#D7D1C5] text-[#087F78] focus:ring-[#087F78]"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            resetPreferences();
            setSavedNotice('Preferences reset to defaults');
            setTimeout(() => setSavedNotice(''), 2200);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7D1C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#55606E] transition-colors hover:bg-[#F5F2EB] hover:text-[#142131]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset to Defaults
        </button>
      </div>
    </div>
  );
}
