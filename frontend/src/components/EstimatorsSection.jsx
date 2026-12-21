import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, IndianRupee, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { projectService } from '../services/projectService.js';

const money = (value) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
}).format(value || 0);

function EstimatePanel({ title, icon: Icon, loading, onGenerate, children, buttonLabel }) {
  return (
    <section className="rounded-2xl border border-[#E4DFD5] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-[#E6F2F1] p-2.5 text-[#087F78]"><Icon className="h-5 w-5" /></span>
          <div>
            <h3 className="font-semibold text-[#142131]">{title}</h3>
            <p className="text-xs text-[#75808B]">AI-assisted, indicative estimate</p>
          </div>
        </div>
        <button type="button" onClick={onGenerate} disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-[#087F78] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#066963] disabled:cursor-not-allowed disabled:opacity-60">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {loading ? 'Generating…' : buttonLabel}
        </button>
      </div>
      {children}
    </section>
  );
}

function EstimateMeta({ estimate }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#75808B]">
      <span>Generated {new Date(estimate.createdAt).toLocaleString()}</span>
      {estimate.source && <span className="rounded-full bg-[#F5F2EB] px-2.5 py-1 font-semibold text-[#55606E]">{estimate.source === 'gemini' ? 'Gemini AI' : 'Heuristic fallback'}</span>}
      <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">Indicative only</span>
    </div>
  );
}

export function EstimatorsSection({ project }) {
  const [estimates, setEstimates] = useState({ cost: [], time: [] });
  const [loading, setLoading] = useState({ cost: false, time: false, history: true });
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading((s) => ({ ...s, history: true }));
    try {
      const result = await projectService.getEstimates(project.id);
      setEstimates(result?.data || { cost: [], time: [] });
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load saved estimates.');
    } finally {
      setLoading((s) => ({ ...s, history: false }));
    }
  }, [project.id]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const generate = async (kind) => {
    setLoading((s) => ({ ...s, [kind]: true }));
    setError('');
    try {
      const result = kind === 'cost'
        ? await projectService.generateCostEstimate(project.id)
        : await projectService.generateTimeEstimate(project.id);
      setEstimates((current) => ({
        ...current,
        [kind]: [result.data, ...(current[kind] || [])],
      }));
    } catch (err) {
      setError(err.message || `Could not generate ${kind} estimate.`);
    } finally {
      setLoading((s) => ({ ...s, [kind]: false }));
    }
  };

  const cost = estimates.cost?.[0];
  const time = estimates.time?.[0];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#CBE4E1] bg-[#E6F2F1] p-4 text-sm text-[#285C58]">
        Estimates use this project’s saved details, requirements and client responses. Review assumptions before sharing; actual costs and delivery dates can vary.
      </div>
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      <EstimatePanel title="AI Cost Estimator" icon={IndianRupee} loading={loading.cost}
        onGenerate={() => generate('cost')} buttonLabel={cost ? 'Regenerate estimate' : 'Generate cost estimate'}>
        {cost ? (
          <div className="mt-5 border-t border-[#EEE9E0] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#75808B]">Estimated project cost</p>
            <p className="mt-1 text-2xl font-bold text-[#142131]">{money(cost.minCost)} – {money(cost.maxCost)}</p>
            <EstimateMeta estimate={cost} />
            <div className="mt-4 overflow-hidden rounded-xl border border-[#EEE9E0]">
              <div className="grid grid-cols-[1fr_auto] gap-3 bg-[#F5F2EB] px-3 py-2 text-xs font-semibold text-[#55606E]"><span>Feature / work area</span><span>Estimated range</span></div>
              {cost.breakdown?.map((item, index) => (
                <div key={`${item.feature}-${index}`} className="grid grid-cols-[1fr_auto] gap-3 border-t border-[#EEE9E0] px-3 py-3 text-sm">
                  <div><p className="font-medium text-[#142131]">{item.feature}</p><p className="mt-1 text-xs text-[#75808B]">{item.rationale}</p></div>
                  <p className="whitespace-nowrap text-right font-semibold text-[#142131]">{money(item.minCost)}–{money(item.maxCost)}</p>
                </div>
              ))}
            </div>
            {cost.assumptions?.length > 0 && <div className="mt-4"><h4 className="text-xs font-semibold uppercase tracking-wide text-[#55606E]">Assumptions</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#66717D]">{cost.assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul></div>}
          </div>
        ) : <p className="mt-4 text-sm text-[#75808B]">{loading.history ? 'Loading saved estimates…' : 'No cost estimate yet. Generate one using the current project scope.'}</p>}
      </EstimatePanel>

      <EstimatePanel title="AI Time Estimator" icon={CalendarDays} loading={loading.time}
        onGenerate={() => generate('time')} buttonLabel={time ? 'Regenerate timeline' : 'Generate timeline'}>
        {time ? (
          <div className="mt-5 border-t border-[#EEE9E0] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#75808B]">Estimated delivery duration</p>
            <p className="mt-1 text-2xl font-bold text-[#142131]">{time.minDays}–{time.maxDays} days</p>
            <EstimateMeta estimate={time} />
            <div className="mt-4 space-y-3">
              {time.phases?.map((phase, index) => (
                <div key={`${phase.phase}-${index}`} className="rounded-xl border border-[#EEE9E0] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold text-[#142131]">{phase.phase}</h4><span className="rounded-full bg-[#E6F2F1] px-2.5 py-1 text-xs font-semibold text-[#066963]">{phase.minDays}–{phase.maxDays} days</span></div>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#66717D]">{phase.tasks?.map((task, i) => <li key={i}>{task}</li>)}</ul>
                </div>
              ))}
            </div>
            {time.assumptions?.length > 0 && <div className="mt-4"><h4 className="text-xs font-semibold uppercase tracking-wide text-[#55606E]">Assumptions</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#66717D]">{time.assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul></div>}
          </div>
        ) : <p className="mt-4 text-sm text-[#75808B]">{loading.history ? 'Loading saved estimates…' : 'No timeline yet. Generate one using the current project scope.'}</p>}
      </EstimatePanel>
      <div className="flex justify-end">
        <button type="button" onClick={loadHistory} disabled={loading.history} className="inline-flex items-center gap-2 text-xs font-semibold text-[#55606E] hover:text-[#087F78] disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading.history ? 'animate-spin' : ''}`} /> Refresh saved estimates
        </button>
      </div>
    </div>
  );
}
