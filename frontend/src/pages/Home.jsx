import { Link } from 'react-router-dom';
import { ArrowRight, Compass, FileCheck2, MessageSquareText } from 'lucide-react';
import { BriefPreviewCard } from '../components/BriefPreviewCard.jsx';

const purposePoints = [
  {
    icon: MessageSquareText,
    title: 'Capture raw requirements',
    description:
      'Collect scattered emails, meeting notes, and early client ideas in one focused starting point.',
  },
  {
    icon: FileCheck2,
    title: 'Bring clear structure',
    description:
      'Organize vague requests into clear objectives, deliverables, scope boundaries, and open questions.',
  },
  {
    icon: Compass,
    title: 'Start aligned',
    description:
      'Give teams and clients a shared, readable project brief before design or development begins.',
  },
];

export default function Home() {
  return (
    <div>
      {/* Hero section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-20 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left copy column */}
          <div className="lg:col-span-6">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#CBE4E1] bg-white px-3.5 py-1 text-xs font-semibold text-[#087F78] shadow-[0_1px_2px_rgba(20,33,49,0.04)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#087F78]" />
              AI-Powered Project Brief Platform
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-[#142131] sm:text-5xl">
              Turn vague client ideas into{' '}
              <span className="text-[#087F78]">structured briefs.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4C5866] sm:text-lg">
              BriefReady helps agencies, product teams, and consultants transform
              unstructured client requirements into clear, actionable project
              briefs everyone can align on.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#142131] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#087F78] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F2EB]"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>

              <a
                href="#purpose"
                className="inline-flex items-center rounded-xl border border-[#D7D1C5] bg-white px-5 py-3 text-sm font-medium text-[#142131] transition-colors duration-150 hover:bg-[#EBE6DC]/60"
              >
                Why BriefReady
              </a>
            </div>
          </div>

          {/* Right visual preview column */}
          <div className="lg:col-span-6">
            <BriefPreviewCard />
          </div>
        </div>
      </section>

      {/* Purpose section */}
      <section
        id="purpose"
        className="border-t border-[#E4DFD5] bg-white/60 py-16 sm:py-22"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#087F78]">
              Purpose
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#142131] sm:text-3xl">
              Built to remove ambiguity before work starts
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#55606E]">
              Most projects lose time because early requirements live across
              disconnected messages. BriefReady provides a calm, structured
              workspace to turn those conversations into a reliable plan.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {purposePoints.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-[#E4DFD5] bg-white p-6 shadow-[0_2px_8px_rgba(20,33,49,0.03)] transition-all duration-150 hover:border-[#CFC8BA] hover:shadow-[0_6px_18px_-8px_rgba(20,33,49,0.1)]"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6F2F1] text-[#087F78]">
                    <Icon className="h-5 w-5" strokeWidth={1.8} />
                  </div>
                  <h3 className="font-display text-base font-bold text-[#142131]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#55606E]">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>

          {/* Minimal CTA band */}
          <div className="mt-14 flex flex-col items-start justify-between gap-5 rounded-2xl bg-[#142131] px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
            <div>
              <h3 className="font-display text-xl font-bold">
                Explore the BriefReady workspace
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                Open the dashboard foundation prepared for upcoming brief workflows.
              </p>
            </div>
            <Link
              to="/dashboard"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#087F78] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#066963]"
            >
              Go to Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
