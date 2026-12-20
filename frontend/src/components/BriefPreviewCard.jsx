import { ArrowDown, ArrowRight, CheckCircle2, FileText, Layers } from 'lucide-react';

/**
 * Editorial architectural illustration showing the core BriefReady workflow:
 * unstructured client input transformed into a structured project brief.
 */
export function BriefPreviewCard() {
  const briefSections = [
    {
      label: 'Objective',
      detail: 'Redesign customer onboarding to reduce drop-off and clarify setup steps.',
    },
    {
      label: 'Deliverables',
      detail: 'UX wireframes, responsive web app screens, and component specifications.',
    },
    {
      label: 'Timeline & Scope',
      detail: 'Defined milestones across discovery, design, build, and QA review.',
    },
  ];

  return (
    <div className="relative rounded-2xl border border-[#E4DFD5] bg-white p-5 shadow-[0_12px_40px_-16px_rgba(20,33,49,0.14)] sm:p-6">
      {/* Subtle window header */}
      <div className="mb-5 flex items-center justify-between border-b border-[#EFEBE3] pb-3.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#DED9CE]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#DED9CE]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#DED9CE]" />
        </div>
        <span className="text-xs font-medium tracking-wide text-[#55606E]">
          Brief Blueprint Preview
        </span>
      </div>

      {/* Stage 1: Raw Input */}
      <div className="rounded-xl border border-dashed border-[#D3CCC0] bg-[#F5F2EB]/70 p-4">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#55606E]">
          <FileText className="h-3.5 w-3.5 text-[#142131]" />
          Unstructured Client Note
        </div>
        <p className="text-sm leading-relaxed text-[#384352]">
          &ldquo;We need a cleaner portal for our clients so they can see what
          we&apos;re building, share feedback quickly, and stop losing emails before
          launch.&rdquo;
        </p>
      </div>

      {/* Connector */}
      <div className="my-3.5 flex items-center justify-center gap-2 text-[#087F78]">
        <div className="h-px flex-1 bg-[#E4DFD5]" />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F2F1] px-3 py-1 text-xs font-semibold text-[#087F78]">
          <ArrowDown className="h-3.5 w-3.5" />
          Structured Output
        </span>
        <div className="h-px flex-1 bg-[#E4DFD5]" />
      </div>

      {/* Stage 2: Structured Brief */}
      <div className="rounded-xl border border-[#DCEAE8] bg-[#FAFDFD] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#087F78]">
            <Layers className="h-3.5 w-3.5" />
            Project Brief
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#CBE4E1] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#087F78]">
            <CheckCircle2 className="h-3 w-3" />
            Ready to review
          </span>
        </div>

        <ul className="space-y-2.5">
          {briefSections.map((section) => (
            <li
              key={section.label}
              className="flex items-start gap-3 rounded-lg border border-[#E6EFEE] bg-white px-3.5 py-2.5"
            >
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#087F78]" />
              <div>
                <p className="text-xs font-semibold text-[#142131]">
                  {section.label}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#55606E]">
                  {section.detail}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 text-center text-[11px] text-[#7B8490]">
        Conceptual preview &mdash; AI brief generation will be added in a future phase.
      </p>
    </div>
  );
}
