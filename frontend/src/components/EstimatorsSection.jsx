import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, IndianRupee, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { projectService } from '../services/projectService.js';

const money = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value || 0);

function EstimatePanel({ title, subtitle, icon: Icon, loading, onGenerate, children, buttonLabel }) {
  return (
    <section className="rounded-2xl border border-[#E4DFD5] bg-white p-5 shadow-[0_2px_10px_rgba(20,33,49,0.03)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F2F1] text-[#087F78]">
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-[#142131]">{title}</h3>
            <p className="text-xs text-[#55606E]">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-[#087F78] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#066963] disabled:cursor-not-allowed disabled:opacity-60"
        >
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
    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[#7B8490]">
      <span>Generated {new Date(estimate.createdAt).toLocaleString()}</span>
      {estimate.source && (
        <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-2.5 py-0.5 font-semibold text-[#55606E]">
          {estimate.source === 'gemini' ? 'Gemini AI' : 'Heuristic fallback'}
        </span>
      )}
      <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
        Indicative only
      </span>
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

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const generate = async (kind) => {
    setLoading((s) => ({ ...s, [kind]: true }));
    setError('');
    try {
      const result =
        kind === 'cost'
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
  const maxItemCost = Math.max(
    1,
    ...(cost?.breakdown || []).map((item) => item.maxCost || 0)
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-[#CBE4E1] bg-[#E6F2F1]/75 px-4 py-3 text-xs text-[#066963]">
        <span className="min-w-0">
          Calculated from saved requirements &amp; client responses. Review assumptions before quoting.
        </span>
        <button
          type="button"
          onClick={loadHistory}
          disabled={loading.history}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#CBE4E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#066963] hover:bg-[#FAFDFC] disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading.history ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Top executive summary cards when estimates exist */}
      {(cost || time) && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E4DFD5] bg-white p-5 shadow-[0_2px_10px_rgba(20,33,49,0.03)]">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#55606E]">
              Estimated Cost Range (INR)
            </p>
            <p className="mt-1.5 font-display text-2xl font-extrabold tabular-nums text-[#142131]">
              {cost ? `${money(cost.minCost)} – ${money(cost.maxCost)}` : 'Not generated yet'}
            </p>
            {cost && (
              <p className="mt-1 text-xs text-[#7B8490]">
                {cost.breakdown?.length || 0} feature work areas estimated
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[#E4DFD5] bg-white p-5 shadow-[0_2px_10px_rgba(20,33,49,0.03)]">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#55606E]">
              Estimated Delivery Window
            </p>
            <p className="mt-1.5 font-display text-2xl font-extrabold tabular-nums text-[#087F78]">
              {time ? `${time.minDays}–${time.maxDays} calendar days` : 'Not generated yet'}
            </p>
            {time && (
              <p className="mt-1 text-xs text-[#7B8490]">
                Across {time.phases?.length || 0} delivery phases
              </p>
            )}
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Cost Breakdown Panel */}
      <EstimatePanel
        title="AI Cost Estimator"
        subtitle="Feature-level INR budget range and key assumptions"
        icon={IndianRupee}
        loading={loading.cost}
        onGenerate={() => generate('cost')}
        buttonLabel={cost ? 'Regenerate estimate' : 'Generate cost estimate'}
      >
        {cost ? (
          <div className="mt-5 border-t border-[#EFEBE3] pt-4">
            <EstimateMeta estimate={cost} />
            <div className="mt-4 overflow-hidden rounded-xl border border-[#E4DFD5]">
              <div className="grid grid-cols-[1fr_auto] gap-3 bg-[#FAF9F6] px-4 py-2.5 text-xs font-semibold text-[#55606E]">
                <span>Feature / work area</span>
                <span>Estimated range</span>
              </div>
              {cost.breakdown?.map((item, index) => {
                const barPct = Math.max(8, Math.round(((item.maxCost || 0) / maxItemCost) * 100));
                return (
                  <div
                    key={`${item.feature}-${index}`}
                    className="grid grid-cols-[1fr_auto] gap-4 border-t border-[#EFEBE3] px-4 py-3 text-sm transition-colors hover:bg-[#FAF9F6]/60"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#142131]">{item.feature}</p>
                      <p className="mt-0.5 text-xs text-[#55606E]">{item.rationale}</p>
                      <div className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[#EFEBE3]">
                        <div
                          className="h-full rounded-full bg-[#087F78]"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                    <p className="whitespace-nowrap text-right font-display font-bold tabular-nums text-[#142131]">
                      {money(item.minCost)}–{money(item.maxCost)}
                    </p>
                  </div>
                );
              })}
            </div>

            {cost.assumptions?.length > 0 && (
              <div className="mt-4 rounded-xl border border-[#EFEBE3] bg-[#FAF9F6] p-3.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-[#55606E]">
                  Assumptions
                </h4>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#4C5866]">
                  {cost.assumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[#7B8490]">
            {loading.history
              ? 'Loading saved estimates…'
              : 'No cost estimate yet. Generate one using the current project scope.'}
          </p>
        )}
      </EstimatePanel>

      {/* Timeline Panel */}
      <EstimatePanel
        title="AI Time Estimator"
        subtitle="Phase-by-phase delivery schedule in calendar days"
        icon={CalendarDays}
        loading={loading.time}
        onGenerate={() => generate('time')}
        buttonLabel={time ? 'Regenerate timeline' : 'Generate timeline'}
      >
        {time ? (
          <div className="mt-5 border-t border-[#EFEBE3] pt-4">
            <EstimateMeta estimate={time} />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {time.phases?.map((phase, index) => (
                <div
                  key={`${phase.phase}-${index}`}
                  className="rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-[#142131]">
                      {index + 1}. {phase.phase}
                    </h4>
                    <span className="rounded-full border border-[#CBE4E1] bg-[#E6F2F1] px-2.5 py-0.5 text-xs font-semibold text-[#066963]">
                      {phase.minDays}–{phase.maxDays} days
                    </span>
                  </div>
                  <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-[#4C5866]">
                    {phase.tasks?.map((task, i) => (
                      <li key={i}>{task}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {time.assumptions?.length > 0 && (
              <div className="mt-4 rounded-xl border border-[#EFEBE3] bg-[#FAF9F6] p-3.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-[#55606E]">
                  Assumptions
                </h4>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#4C5866]">
                  {time.assumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[#7B8490]">
            {loading.history
              ? 'Loading saved estimates…'
              : 'No timeline yet. Generate one using the current project scope.'}
          </p>
        )}
      </EstimatePanel>
    </div>
  );
}
