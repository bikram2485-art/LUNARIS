import React from 'react';
import { X } from 'lucide-react';
import { OXYGEN_METHOD_SPECS } from '../../data/lunarSites';
import { SavedScenario, SimulationInputs } from '../../types/simulation';
import {
  computeMetricDelta,
  computeMissionRiskPct,
  computeThermalMarginK,
} from '../../utils/scenarioComparison';
import { DeltaBadge } from './DeltaBadge';

interface ComparisonCardsGridProps {
  pinnedRuns: SavedScenario[];
  baseline: SavedScenario;
  onSetBaseline: (id: string) => void;
  onUnpinRun: (id: string) => void;
  onLoadInputs: (inputs: SimulationInputs) => void;
}

export const ComparisonCardsGrid: React.FC<ComparisonCardsGridProps> = ({
  pinnedRuns,
  baseline,
  onSetBaseline,
  onUnpinRun,
  onLoadInputs,
}) => {
  return (
    <div
      className={`grid grid-cols-1 gap-4 ${
        pinnedRuns.length === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
      }`}
    >
      {pinnedRuns.map((run, idx) => {
        const isBaseline = idx === 0;

        const o2Delta = !isBaseline
          ? computeMetricDelta(
              run.physics.achievableOxygenKg,
              baseline.physics.achievableOxygenKg,
              true,
              'kg',
            )
          : null;

        const powerDelta = !isBaseline
          ? computeMetricDelta(
              run.physics.totalRequiredEnergyKwh,
              baseline.physics.totalRequiredEnergyKwh,
              false,
              'kWh',
            )
          : null;

        const thermalMarginK = computeThermalMarginK(run);
        const baseThermalMarginK = computeThermalMarginK(baseline);
        const thermalDelta = !isBaseline
          ? computeMetricDelta(thermalMarginK, baseThermalMarginK, true, 'K')
          : null;

        const riskPct = computeMissionRiskPct(run);
        const baseRiskPct = computeMissionRiskPct(baseline);
        const riskDelta = !isBaseline
          ? computeMetricDelta(riskPct, baseRiskPct, false, 'pp')
          : null;

        const waterDelta = !isBaseline
          ? computeMetricDelta(
              run.physics.achievableWaterKg,
              baseline.physics.achievableWaterKg,
              true,
              'kg',
            )
          : null;

        return (
          <div
            key={run.id}
            className={`flex flex-col justify-between rounded border p-4 space-y-4 ${
              isBaseline ? 'border-cyan-500/50 bg-[#07090E]' : 'border-slate-800 bg-[#07090E]'
            }`}
          >
            {/* Card Header */}
            <div className="space-y-2 border-b border-slate-800 pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className={isBaseline ? 'font-semibold text-cyan-300' : 'text-slate-400'}>
                      {isBaseline ? 'BASELINE' : `CANDIDATE #${idx + 1}`}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">
                      ·
                    </span>
                    <span className="text-slate-400 truncate">{run.physics.energyFeasibility}</span>
                  </div>
                  <h3 className="mt-0.5 font-display text-sm font-semibold text-white truncate">
                    {run.name}
                  </h3>
                  <p className="text-xs text-slate-400 truncate">{run.inputs.siteName}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!isBaseline && (
                    <button
                      type="button"
                      onClick={() => onSetBaseline(run.id)}
                      className="rounded border border-slate-700 bg-[#0B101B] px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 whitespace-nowrap"
                    >
                      Make Baseline
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onUnpinRun(run.id)}
                    aria-label={`Unpin ${run.name}`}
                    className="rounded border border-slate-800 bg-[#0B101B] p-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-slate-400">
                <span>{OXYGEN_METHOD_SPECS[run.inputs.oxygenMethod].shortLabel}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {run.inputs.excavationAreaM2}m² × {run.inputs.excavationDepthM}m
                </span>
                <span aria-hidden="true">·</span>
                <span>{run.inputs.energyStrategy}</span>
              </div>
            </div>

            {/* Key Output Metrics with Delta Badges */}
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] text-slate-400">Oxygen Output (O₂)</div>
                  <div className="font-mono text-base font-semibold tabular-nums text-amber-300">
                    {run.physics.achievableOxygenKg.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-slate-400">kg</span>
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-400">
                    {run.physics.oxygenSpecificEnergyKwhPerKg.toFixed(1)} kWh/kg · Theo{' '}
                    {run.physics.theoreticalOxygenKg.toFixed(1)} kg
                  </div>
                </div>
                {o2Delta && <DeltaBadge delta={o2Delta} contextLabel="Oxygen vs Baseline" />}
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] text-slate-400">Power Demand (Required)</div>
                  <div className="font-mono text-base font-semibold tabular-nums text-slate-100">
                    {run.physics.totalRequiredEnergyKwh.toFixed(0)}{' '}
                    <span className="text-xs font-normal text-slate-400">kWh</span>
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-400">
                    Avail {run.physics.totalAvailableEnergyKwh.toFixed(0)} kWh · Balance{' '}
                    {run.physics.energySurplusOrDeficitKwh >= 0 ? '+' : ''}
                    {run.physics.energySurplusOrDeficitKwh.toFixed(0)} kWh
                  </div>
                </div>
                {powerDelta && (
                  <DeltaBadge delta={powerDelta} contextLabel="Power Demand vs Baseline" />
                )}
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] text-slate-400">
                    Cryogenic Thermal Margin (vs 110 K)
                  </div>
                  <div className="font-mono text-base font-semibold tabular-nums text-cyan-300">
                    {thermalMarginK >= 0 ? '+' : ''}
                    {thermalMarginK.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-slate-400">K</span>
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-400">
                    T_sub {run.physics.thermal.estimatedSubsurfaceTempK.toFixed(1)} K ·{' '}
                    {run.physics.thermal.thermalFeasibility}
                  </div>
                </div>
                {thermalDelta && (
                  <DeltaBadge delta={thermalDelta} contextLabel="Thermal Margin vs Baseline" />
                )}
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] text-slate-400">
                    Mission Risk (Energy Deficit Risk)
                  </div>
                  <div className="font-mono text-base font-semibold tabular-nums text-slate-100">
                    {riskPct.toFixed(1)}
                    <span className="text-xs font-normal text-slate-400">%</span>
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-400">
                    MC Pass {run.physics.monteCarlo.feasibilityProbabilityPct.toFixed(1)}% · O₂
                    P05–P95 {run.physics.monteCarlo.oxygenP05Kg.toFixed(0)}–
                    {run.physics.monteCarlo.oxygenP95Kg.toFixed(0)} kg
                  </div>
                </div>
                {riskDelta && (
                  <DeltaBadge delta={riskDelta} contextLabel="Mission Risk vs Baseline" />
                )}
              </div>

              <div className="flex items-start justify-between gap-2 pt-2 border-t border-slate-800/70">
                <div>
                  <div className="text-[11px] text-slate-400">Water Output (H₂O)</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-cyan-200">
                    {run.physics.achievableWaterKg.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-slate-400">kg</span>
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-400">
                    Ci {run.inputs.iceConcentrationPct}% ·{' '}
                    {run.physics.waterSpecificEnergyKwhPerKg.toFixed(1)} kWh/kg
                  </div>
                </div>
                {waterDelta && <DeltaBadge delta={waterDelta} contextLabel="Water vs Baseline" />}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-slate-400 truncate">
                Mass {run.physics.excavatedMassKg.toLocaleString()} kg
              </span>
              <button
                type="button"
                onClick={() => onLoadInputs(run.inputs)}
                className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
              >
                Load Into Simulator →
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
