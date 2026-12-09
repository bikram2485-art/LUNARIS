import React from 'react';
import { MlPredictionResults, PhysicsResults, RecommendationItem } from '../../types/simulation';
import { SectionCard } from '../ui/SectionCard';

interface AnalyticsInsightsRowProps {
  physics: PhysicsResults | undefined;
  ml: MlPredictionResults | undefined;
  recommendations: RecommendationItem[];
  onOpenAssistant: () => void;
}

export const AnalyticsInsightsRow: React.FC<AnalyticsInsightsRowProps> = ({
  physics,
  ml,
  recommendations,
  onOpenAssistant,
}) => {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Monte Carlo Uncertainty & Sensitivity */}
      <SectionCard className="xl:col-span-4 p-5 flex flex-col justify-between space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-white">
              Monte Carlo Uncertainty &amp; Sensitivity
            </h3>
            <span className="font-mono text-[11px] text-cyan-300">
              N = {physics?.monteCarlo.sampleCount ?? 0}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Propagated P05–P95 intervals &amp; top yield/energy sensitivity drivers
          </p>

          <div className="mt-3 grid grid-cols-2 gap-3 border-y border-slate-800 py-3 font-mono tabular-nums text-xs">
            <div>
              <span className="text-slate-400 block">H₂O Median (P05–P95)</span>
              <span className="text-cyan-300 font-semibold">
                {physics?.monteCarlo.waterMedianKg ?? '—'} kg
              </span>
              <span className="block text-[11px] text-slate-400">
                [{physics?.monteCarlo.waterP05Kg ?? '—'} – {physics?.monteCarlo.waterP95Kg ?? '—'}]
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">O₂ Median (P05–P95)</span>
              <span className="text-amber-300 font-semibold">
                {physics?.monteCarlo.oxygenMedianKg ?? '—'} kg
              </span>
              <span className="block text-[11px] text-slate-400">
                [{physics?.monteCarlo.oxygenP05Kg ?? '—'} – {physics?.monteCarlo.oxygenP95Kg ?? '—'}
                ]
              </span>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <div className="text-[11px] font-mono text-slate-400">
              OAT Sensitivity Ranking (±20% input swing)
            </div>
            {(physics?.sensitivityRanking ?? []).slice(0, 5).map((item) => {
              const maxVal = Math.max(
                item.waterSensitivityPct,
                item.oxygenSensitivityPct,
                item.energySensitivityPct,
              );
              return (
                <div key={item.parameter} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-slate-300 truncate pr-2">{item.parameter}</span>
                    <span className="text-slate-400 shrink-0">
                      W:{item.waterSensitivityPct}% · O:{item.oxygenSensitivityPct}% · E:
                      {item.energySensitivityPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400/80"
                      style={{ width: `${Math.min(100, maxVal)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] text-slate-400 leading-snug">{physics?.monteCarlo.disclaimer}</p>
      </SectionCard>

      {/* Honest Out-of-Sample Experimental ML Surrogate */}
      <SectionCard className="xl:col-span-4 p-5 flex flex-col justify-between space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-white">
              Experimental ML Surrogate
            </h3>
            <span className="font-mono text-[11px] text-amber-300">
              {ml ? `${ml.trainingSampleCount} train / ${ml.testSampleCount} test` : '—'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Separate Water, Oxygen &amp; Energy RF models · {ml?.cvFolds ?? 5}-Fold CV ·{' '}
            {ml?.featureCount ?? 12} features
          </p>

          {ml && (
            <div className="mt-3 space-y-2.5 border-y border-slate-800 py-3 font-mono tabular-nums text-xs">
              {[ml.waterModel, ml.oxygenModel, ml.energyModel].map((sub) => (
                <div
                  key={sub.targetName}
                  className="rounded border border-slate-800 bg-[#07090E] p-2.5 space-y-1"
                >
                  <div className="flex justify-between">
                    <span className="text-slate-300 font-sans font-medium">{sub.targetName}</span>
                    <span className="text-cyan-300 font-semibold">
                      {sub.predictedValue} {sub.unit}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 text-[11px] text-slate-400">
                    <span>Test R²: {sub.testR2}</span>
                    <span>CV R²: {sub.cvMeanR2}</span>
                    <span>MAE: {sub.testMae}</span>
                    <span>RMSE: {sub.testRmse}</span>
                  </div>
                  {sub.physicalBoundClamped && (
                    <div className="text-[10px] text-amber-300">
                      ▲ Clamped to mass conservation upper bound
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-[11px] text-slate-400 leading-snug">{ml?.disclaimer}</p>
      </SectionCard>

      {/* AI Optimization Recommendations */}
      <SectionCard className="xl:col-span-4 p-5 flex flex-col justify-between">
        <div>
          <h3 className="font-display text-sm font-semibold text-white mb-1">
            AI Optimization Recommendations
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Grounded in independent energy, thermal &amp; chemistry budgets
          </p>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {recommendations.map((rec) => {
              const color =
                rec.priority === 'critical'
                  ? 'text-rose-300'
                  : rec.priority === 'advisory'
                    ? 'text-amber-300'
                    : 'text-cyan-300';
              return (
                <div
                  key={rec.id}
                  className="border border-slate-800 bg-[#07090E] rounded p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className={color}>
                      {rec.priority === 'critical'
                        ? '✖ CRITICAL'
                        : rec.priority === 'advisory'
                          ? '▲ ADVISORY'
                          : '● OPTIMIZE'}
                    </span>
                    {rec.impactMetric && (
                      <span className="text-slate-400 tabular-nums">{rec.impactMetric}</span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-slate-100">{rec.title}</div>
                  <p className="text-xs text-slate-400 leading-relaxed">{rec.detail}</p>
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAssistant}
          className="mt-4 w-full rounded border border-cyan-500/35 bg-cyan-500/10 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 transition-colors"
        >
          Ask AI Mission Assistant About These Results
        </button>
      </SectionCard>
    </div>
  );
};
