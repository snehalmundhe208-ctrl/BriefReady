import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Download,
  FolderPlus,
  MessageSquareText,
  ScanText,
  Sparkles,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Create a project or start from Instant Brief',
    icon: FolderPlus,
    detail:
      'Open Projects or Dashboard and click New Project (or analyze a message in the Instant Brief Tool and click Save to Dashboard).',
    link: { to: '/dashboard', label: 'Go to Dashboard' },
  },
  {
    step: '02',
    title: 'Paste client notes & run AI analysis',
    icon: ScanText,
    detail:
      'Paste raw emails, call transcripts, or WhatsApp messages. BriefReady extracts Confirmed, Unclear, and Missing requirements while verifying quotes verbatim against the original text.',
    link: { to: '/instant-brief', label: 'Try Instant Brief Tool' },
  },
  {
    step: '03',
    title: 'Review, edit & classify requirements',
    icon: ClipboardList,
    detail:
      'Edit requirement wording, reclassify items between Confirmed, Unclear, and Missing, or add manual requirements. Original quotes and initial wording stay preserved.',
  },
  {
    step: '04',
    title: 'Collect client answers & approve AI updates',
    icon: MessageSquareText,
    detail:
      'Record client responses to open questions, click Suggest Update to propose revised wording, and approve or reject before anything updates the brief.',
  },
  {
    step: '05',
    title: 'Generate Cost & Time Estimates',
    icon: Calculator,
    detail:
      'Open Cost & Time Estimates to generate indicative INR budget breakdowns and calendar-day phase schedules with explicit assumptions.',
  },
  {
    step: '06',
    title: 'Generate Final Brief & Export A4 PDF',
    icon: Download,
    detail:
      'Generate the snapshot in Final Brief & PDF, review the print-ready preview (including estimates and next steps), copy as text/Markdown, or export the A4 PDF report.',
  },
];

export default function HelpGuide() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-[#142131] sm:text-2xl">
            Help &amp; Workflow Guide
          </h2>
          <p className="mt-0.5 text-[13px] text-[#55606E]">
            Step-by-step guide from raw client message to an approved project scoping report.
          </p>
        </div>

        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 rounded-lg bg-[#087F78] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066963]"
        >
          Open Workspace
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* 6-step actual workflow */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {WORKFLOW_STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <section
              key={item.step}
              className="flex flex-col justify-between rounded-xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(20,33,49,0.03)]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-[#087F78]">
                    STEP {item.step}
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6F2F1] text-[#087F78]">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-[#142131]">
                  {item.title}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#4C5866]">
                  {item.detail}
                </p>
              </div>

              {item.link && (
                <div className="mt-4 border-t border-[#EFEBE3] pt-3">
                  <Link
                    to={item.link.to}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F78] hover:text-[#066963]"
                  >
                    {item.link.label}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Color & Shortcut Reference */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5E0D5] bg-white p-5">
          <h3 className="font-display text-sm font-bold text-[#142131]">
            Requirement Status Meanings
          </h3>
          <ul className="mt-3 space-y-2.5 text-[13px] text-[#4C5866]">
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-green-600" />
              <span>
                <strong className="text-[#142131]">Confirmed:</strong> Explicitly stated and actionable; included in scope and deliverables.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500" />
              <span>
                <strong className="text-[#142131]">Unclear:</strong> Subjective or tentative wording (e.g. &ldquo;modern&rdquo;, &ldquo;maybe later&rdquo;) needing clarification.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-red-600" />
              <span>
                <strong className="text-[#142131]">Missing:</strong> Essential details omitted by the client (timeline, budget, user roles, integrations).
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-[#E5E0D5] bg-white p-5">
          <h3 className="font-display text-sm font-bold text-[#142131]">
            Standalone Tools vs. Saved Projects
          </h3>
          <ul className="mt-3 space-y-2.5 text-[13px] text-[#4C5866]">
            <li className="flex items-start gap-2">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#087F78]" />
              <span>
                <strong className="text-[#142131]">Instant Brief Tool:</strong> Stateless &amp; works even without saving to the database. Ideal for fast discovery calls.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#087F78]" />
              <span>
                <strong className="text-[#142131]">Q&amp;A Analyzer:</strong> Session-only tool focused on functional/non-functional extraction and WhatsApp/email question formatting.
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
