import { EmptyWorkspace } from '../components/EmptyWorkspace.jsx';

export default function Dashboard() {
  return (
    <div className="space-y-6">
      {/* Welcome section */}
      <section className="rounded-2xl border border-[#E4DFD5] bg-white px-6 py-6 shadow-[0_1px_3px_rgba(20,33,49,0.03)] sm:px-7">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#087F78]">
          Workspace
        </p>
        <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#142131]">
          Welcome to BriefReady
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#55606E]">
          This is your central workspace for organizing client requirements and
          structured project briefs. Additional modules will appear here as they
          are introduced.
        </p>
      </section>

      {/* Main workspace placeholder */}
      <EmptyWorkspace />
    </div>
  );
}
