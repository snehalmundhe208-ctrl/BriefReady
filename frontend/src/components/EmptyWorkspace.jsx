import { FolderOpen } from 'lucide-react';

export function EmptyWorkspace() {
  return (
    <section
      aria-label="Empty workspace"
      className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-16 text-center shadow-[0_1px_3px_rgba(20,33,49,0.03)]"
    >
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#DCEAE8] bg-[#E6F2F1] text-[#087F78]">
        <FolderOpen className="h-7 w-7" strokeWidth={1.75} />
      </div>

      <h2 className="font-display text-xl font-bold text-[#142131]">
        Your workspace is ready
      </h2>

      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#55606E]">
        No projects or briefs have been created yet. This modular workspace is
        prepared for upcoming BriefReady features, including structured brief
        creation and project management.
      </p>

      <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-4 py-1.5 text-xs font-medium text-[#55606E]">
        Foundation phase &middot; Features will be added next
      </div>
    </section>
  );
}
