import React from 'react';
import { OXYGEN_METHOD_SPECS } from '../../data/lunarSites';
import { SavedScenario } from '../../types/simulation';
import {
  computeMetricDelta,
  computeMissionRiskPct,
  computeThermalMarginK,
} from '../../utils/scenarioComparison';
import { DeltaBadge } from './DeltaBadge';

interface ComparisonMatrixTableProps {
  pinnedRuns: SavedScenario[];
  baseline: SavedScenario;
}

export const ComparisonMatrixTable: React.FC<ComparisonMatrixTableProps> = ({
  pinnedRuns,
  baseline,
}) => {
  return (
    <div className="overflow-x-auto rounded border border-slate-800 bg-[#07090E]">
      <table className="w-full text-left text-xs font-mono tabular-nums">
        <thead>
          <tr className="border-b border-slate-800 text-slate-400 bg-[#0B101B]">
            <th className="py-2.5 px-3 font-sans font-medium w-48">Parameter / Telemetry</th>
            {pinnedRuns.map((run, idx) => (
              <th key={run.id} className="py-2.5 px-3 font-sans font-medium min-w-[180px]">
                <div className="text-[11px] font-mono text-cyan-300">
                  {idx === 0 ? 'BASELINE' : `RUN #${idx + 1}`}
                </div>
                <div className="text-slate-100 truncate max-w-[220px]">{run.name}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70 text-slate-300">
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Lunar Site</td>
            {pinnedRuns.map((run) => (
              <td key={run.id} className="py-2 px-3 font-sans text-slate-100">
                {run.inputs.siteName}
              </td>
            ))}
          </tr>
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Surface Temp / Sun</td>
            {pinnedRuns.map((run) => (
              <td key={run.id} className="py-2 px-3">
                {run.inputs.surfaceTempK} K · {run.inputs.illuminationPct}%
              </td>
            ))}
          </tr>
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Excavation (A × D / Mass)</td>
            {pinnedRuns.map((run) => (
              <td key={run.id} className="py-2 px-3">
                {run.inputs.excavationAreaM2}m² × {run.inputs.excavationDepthM}m (
                {run.physics.excavatedMassKg.toLocaleString()} kg)
              </td>
            ))}
          </tr>
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Feedstock (Ci / O₂ Recov)</td>
            {pinnedRuns.map((run) => (
              <td key={run.id} className="py-2 px-3">
                {run.inputs.iceConcentrationPct}% H₂O ·{' '}
                {run.physics.oxygenChemistry.effectiveRecoverableFractionPct}% O₂
              </td>
            ))}
          </tr>
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Oxygen Process &amp; Temp</td>
            {pinnedRuns.map((run) => (
              <td key={run.id} className="py-2 px-3">
                {OXYGEN_METHOD_SPECS[run.inputs.oxygenMethod].shortLabel} (
                {run.inputs.oxygenProcessingTempK} K)
              </td>
            ))}
          </tr>
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Power Priority Strategy</td>
            {pinnedRuns.map((run) => (
              <td key={run.id} className="py-2 px-3">
                {run.inputs.energyStrategy}
              </td>
            ))}
          </tr>
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Oxygen Yield (vs Base)</td>
            {pinnedRuns.map((run, idx) => {
              const delta =
                idx > 0
                  ? computeMetricDelta(
                      run.physics.achievableOxygenKg,
                      baseline.physics.achievableOxygenKg,
                      true,
                    )
                  : null;
              return (
                <td key={run.id} className="py-2 px-3 text-amber-300">
                  <div className="flex items-center justify-between gap-2">
                    <span>{run.physics.achievableOxygenKg.toFixed(1)} kg</span>
                    {delta && <DeltaBadge delta={delta} />}
                  </div>
                </td>
              );
            })}
          </tr>
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Water Yield (vs Base)</td>
            {pinnedRuns.map((run, idx) => {
              const delta =
                idx > 0
                  ? computeMetricDelta(
                      run.physics.achievableWaterKg,
                      baseline.physics.achievableWaterKg,
                      true,
                    )
                  : null;
              return (
                <td key={run.id} className="py-2 px-3 text-cyan-300">
                  <div className="flex items-center justify-between gap-2">
                    <span>{run.physics.achievableWaterKg.toFixed(1)} kg</span>
                    {delta && <DeltaBadge delta={delta} />}
                  </div>
                </td>
              );
            })}
          </tr>
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Power Demand (vs Base)</td>
            {pinnedRuns.map((run, idx) => {
              const delta =
                idx > 0
                  ? computeMetricDelta(
                      run.physics.totalRequiredEnergyKwh,
                      baseline.physics.totalRequiredEnergyKwh,
                      false,
                    )
                  : null;
              return (
                <td key={run.id} className="py-2 px-3">
                  <div className="flex items-center justify-between gap-2">
                    <span>{run.physics.totalRequiredEnergyKwh.toFixed(0)} kWh</span>
                    {delta && <DeltaBadge delta={delta} />}
                  </div>
                </td>
              );
            })}
          </tr>
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Thermal Margin 110 K (vs Base)</td>
            {pinnedRuns.map((run, idx) => {
              const margin = computeThermalMarginK(run);
              const delta =
                idx > 0 ? computeMetricDelta(margin, computeThermalMarginK(baseline), true) : null;
              return (
                <td key={run.id} className="py-2 px-3">
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      {margin >= 0 ? '+' : ''}
                      {margin.toFixed(1)} K
                    </span>
                    {delta && <DeltaBadge delta={delta} />}
                  </div>
                </td>
              );
            })}
          </tr>
          <tr>
            <td className="py-2 px-3 font-sans text-slate-400">Mission Risk % (vs Base)</td>
            {pinnedRuns.map((run, idx) => {
              const risk = computeMissionRiskPct(run);
              const delta =
                idx > 0 ? computeMetricDelta(risk, computeMissionRiskPct(baseline), false) : null;
              return (
                <td key={run.id} className="py-2 px-3">
                  <div className="flex items-center justify-between gap-2">
                    <span>{risk.toFixed(1)}%</span>
                    {delta && <DeltaBadge delta={delta} />}
                  </div>
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
};
