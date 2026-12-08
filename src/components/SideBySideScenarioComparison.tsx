import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Columns3,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import {
  createInputsForSite,
  LUNAR_SITE_PRESETS,
  OXYGEN_METHOD_SPECS,
} from '../data/lunarSites';
import type { HistoryEntry } from '../hooks/useLunarisSimulation';
import { runSimulationApi } from '../services/api';
import { SavedScenario, SimulationInputs, SimulationResponse } from '../types/simulation';
import {
  computeMetricDelta,
  computeMissionRiskPct,
  computeThermalMarginK,
  createPinnedRunFromSimulation,
  DeltaDirection,
  MetricDelta,
} from '../utils/scenarioComparison';

export const MAX_PINNED_RUNS = 3;

interface SideBySideScenarioComparisonProps {
  activeSimulation: SimulationResponse | null;
  savedScenarios: SavedScenario[];
  history?: HistoryEntry[];
  pinnedRuns: SavedScenario[];
  onPinRun: (scenario: SavedScenario) => void;
  onUnpinRun: (id: string) => void;
  onSetBaseline: (id: string) => void;
  onClearPinned: () => void;
  onLoadInputs: (inputs: SimulationInputs) => void;
}

const DeltaBadge: React.FC<{ delta: MetricDelta; contextLabel?: string }> = ({
  delta,
  contextLabel,
}) => {
  const styleMap: Record<DeltaDirection, string> = {
    better: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    worse: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    neutral: 'border-slate-700 bg-slate-800/70 text-slate-300',
    unavailable: 'border-slate-700 bg-slate-800/50 text-slate-400',
  };

  return (
    <span
      title={contextLabel ? `${contextLabel}: ${delta.diffText}` : delta.diffText}
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums whitespace-nowrap shrink-0 ${styleMap[delta.direction]}`}
    >
      {delta.direction === 'better' && <ArrowUpRight className="h-3 w-3" />}
      {delta.direction === 'worse' && <ArrowDownRight className="h-3 w-3" />}
      <span>{delta.pctText}</span>
    </span>
  );
};

export const SideBySideScenarioComparison: React.FC<SideBySideScenarioComparisonProps> = ({
  activeSimulation,
  savedScenarios,
  history = [],
  pinnedRuns,
  onPinRun,
  onUnpinRun,
  onSetBaseline,
  onClearPinned,
  onLoadInputs,
}) => {
  const [selectedSavedId, setSelectedSavedId] = useState<string>('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(LUNAR_SITE_PRESETS[0].id);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string>('');
  const [isRunningPin, setIsRunningPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const isMaxPinned = pinnedRuns.length >= MAX_PINNED_RUNS;
  const activePinId = activeSimulation ? `PIN-${activeSimulation.physics.simulationId}` : null;
  const isCurrentPinned = Boolean(activePinId && pinnedRuns.some((r) => r.id === activePinId));

  const effectiveSavedId =
    selectedSavedId && savedScenarios.some((s) => s.id === selectedSavedId)
      ? selectedSavedId
      : savedScenarios[0]?.id ?? '';

  const effectiveHistoryId =
    selectedHistoryId && history.some((h) => h.simulationId === selectedHistoryId)
      ? selectedHistoryId
      : history[0]?.simulationId ?? '';

  const handlePinCurrent = () => {
    if (!activeSimulation || isMaxPinned || isCurrentPinned) return;
    setPinError(null);
    onPinRun(createPinnedRunFromSimulation(activeSimulation));
  };

  const handlePinSaved = () => {
    if (isMaxPinned || !effectiveSavedId) return;
    const found = savedScenarios.find((s) => s.id === effectiveSavedId);
    if (!found) return;
    setPinError(null);
    onPinRun(found);
  };

  const handlePinPreset = async () => {
    if (isMaxPinned || isRunningPin) return;
    const preset = LUNAR_SITE_PRESETS.find((s) => s.id === selectedPresetId);
    if (!preset) return;

    setIsRunningPin(true);
    setPinError(null);
    try {
      const sim = await runSimulationApi(createInputsForSite(preset.id), savedScenarios);
      onPinRun({
        id: `PRESET-${preset.id}-${sim.physics.simulationId}`,
        name: `${preset.name} (Preset)`,
        createdAt: sim.physics.timestampIso,
        notes: `${preset.regionLabel} · Default site telemetry`,
        inputs: sim.inputs,
        physics: sim.physics,
        ml: sim.ml,
        recommendations: sim.recommendations,
      });
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Unable to simulate preset site.');
    } finally {
      setIsRunningPin(false);
    }
  };

  const handlePinHistory = async () => {
    if (isMaxPinned || isRunningPin || !effectiveHistoryId) return;
    const entry = history.find((h) => h.simulationId === effectiveHistoryId);
    if (!entry) return;

    setIsRunningPin(true);
    setPinError(null);
    try {
      const sim = await runSimulationApi(entry.inputs, savedScenarios);
      const methodLabel = OXYGEN_METHOD_SPECS[sim.inputs.oxygenMethod].shortLabel;
      onPinRun({
        id: `HIST-${entry.simulationId}`,
        name: `${entry.siteName} · ${methodLabel} (Recent)`,
        createdAt: entry.timestampIso,
        notes: `Recent run ${entry.simulationId}`,
        inputs: sim.inputs,
        physics: sim.physics,
        ml: sim.ml,
        recommendations: sim.recommendations,
      });
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Unable to load recent run.');
    } finally {
      setIsRunningPin(false);
    }
  };

  const baseline = pinnedRuns[0] ?? null;

  return (
    <section
      aria-labelledby="side-by-side-heading"
      className="bg-[#0B101B] border border-slate-800 rounded p-5 sm:p-6 space-y-5"
    >
      {/* Header & Pinning Action Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Columns3 className="h-4 w-4 text-cyan-400 shrink-0" />
            <h2
              id="side-by-side-heading"
              className="font-display text-base sm:text-lg font-semibold text-white"
            >
              Side-by-Side Scenario Comparison
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              {pinnedRuns.length} / {MAX_PINNED_RUNS} Pinned
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Pin 2–3 runs across lunar sites or parameter sweeps to inspect oxygen yield, power
            demand, thermal margin, and stochastic mission risk against a selected baseline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handlePinCurrent}
            disabled={!activeSimulation || isMaxPinned || isCurrentPinned}
            className="inline-flex items-center gap-1.5 rounded border border-cyan-400/50 bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Pin className="h-3.5 w-3.5" />
            <span>
              {isCurrentPinned
                ? 'Current Run Pinned'
                : isMaxPinned
                ? 'Max 3 Pinned'
                : 'Pin Current Simulation'}
            </span>
          </button>

          {pinnedRuns.length > 0 && (
            <button
              type="button"
              onClick={onClearPinned}
              className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#07090E] px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear All</span>
            </button>
          )}
        </div>
      </div>

      {/* Source Pickers: Saved Scenarios, Site Presets, Recent Runs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Pin from Saved / Seeded Scenarios */}
        <div className="rounded border border-slate-800 bg-[#07090E] p-3 space-y-2">
          <label
            htmlFor="pin-saved-select"
            className="block text-[11px] font-medium text-slate-400"
          >
            Pin from Saved Scenarios ({savedScenarios.length})
          </label>
          <div className="flex items-center gap-2">
            <select
              id="pin-saved-select"
              value={effectiveSavedId}
              onChange={(e) => setSelectedSavedId(e.target.value)}
              disabled={savedScenarios.length === 0}
              className="min-w-0 flex-1 rounded border border-slate-700 bg-[#0B101B] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none disabled:opacity-50"
            >
              {savedScenarios.length === 0 ? (
                <option value="">No saved scenarios</option>
              ) : (
                savedScenarios.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.name}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={handlePinSaved}
              disabled={
                isMaxPinned ||
                !effectiveSavedId ||
                pinnedRuns.some((r) => r.id === effectiveSavedId)
              }
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {pinnedRuns.some((r) => r.id === effectiveSavedId) ? 'Pinned' : 'Pin'}
              </span>
            </button>
          </div>
        </div>

        {/* Pin directly from Lunar Site Presets */}
        <div className="rounded border border-slate-800 bg-[#07090E] p-3 space-y-2">
          <label
            htmlFor="pin-preset-select"
            className="block text-[11px] font-medium text-slate-400"
          >
            Pin Lunar Site Preset
          </label>
          <div className="flex items-center gap-2">
            <select
              id="pin-preset-select"
              value={selectedPresetId}
              onChange={(e) => setSelectedPresetId(e.target.value)}
              className="min-w-0 flex-1 rounded border border-slate-700 bg-[#0B101B] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            >
              {LUNAR_SITE_PRESETS.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handlePinPreset}
              disabled={isMaxPinned || isRunningPin}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isRunningPin ? 'Running…' : 'Pin Site'}</span>
            </button>
          </div>
        </div>

        {/* Pin from Recent Simulation History */}
        <div className="rounded border border-slate-800 bg-[#07090E] p-3 space-y-2">
          <label
            htmlFor="pin-history-select"
            className="block text-[11px] font-medium text-slate-400"
          >
            Pin from Recent Runs ({history.length})
          </label>
          <div className="flex items-center gap-2">
            <select
              id="pin-history-select"
              value={effectiveHistoryId}
              onChange={(e) => setSelectedHistoryId(e.target.value)}
              disabled={history.length === 0}
              className="min-w-0 flex-1 rounded border border-slate-700 bg-[#0B101B] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none disabled:opacity-50"
            >
              {history.length === 0 ? (
                <option value="">No recent runs yet</option>
              ) : (
                history.map((h) => (
                  <option key={h.simulationId} value={h.simulationId}>
                    {h.siteName} · {h.achievableOxygenKg.toFixed(1)} kg O₂ ({h.simulationId})
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={handlePinHistory}
              disabled={isMaxPinned || isRunningPin || !effectiveHistoryId}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Pin Run</span>
            </button>
          </div>
        </div>
      </div>

      {pinError && (
        <div className="rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {pinError}
        </div>
      )}

      {/* Pinned Run Strip (always visible when >= 1 pinned) */}
      {pinnedRuns.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3">
          {pinnedRuns.map((run, idx) => {
            const isBase = idx === 0;
            return (
              <div
                key={run.id}
                className={`flex items-center gap-2 rounded border px-3 py-1.5 text-xs ${
                  isBase
                    ? 'border-cyan-400/50 bg-cyan-500/10 text-cyan-100'
                    : 'border-slate-700 bg-[#07090E] text-slate-200'
                }`}
              >
                <span className="font-mono text-[11px] font-semibold text-cyan-300">
                  {isBase ? 'BASELINE' : `RUN #${idx + 1}`}
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="font-medium truncate max-w-[200px]">{run.name}</span>
                {!isBase && (
                  <button
                    type="button"
                    onClick={() => onSetBaseline(run.id)}
                    title="Set as Baseline"
                    className="ml-1 inline-flex items-center gap-1 rounded border border-slate-700 bg-[#111827] px-1.5 py-0.5 text-[11px] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 whitespace-nowrap"
                  >
                    <Star className="h-3 w-3" />
                    <span>Set Baseline</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onUnpinRun(run.id)}
                  aria-label={`Unpin ${run.name}`}
                  className="text-slate-400 hover:text-rose-300 p-0.5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty / < 2 Pinned Prompt State */}
      {pinnedRuns.length < 2 ? (
        <div className="rounded border border-dashed border-slate-700 bg-[#07090E] px-5 py-8 text-center space-y-2">
          <div className="inline-flex items-center justify-center rounded border border-slate-800 bg-[#0B101B] p-2.5 text-cyan-400">
            <PinOff className="h-5 w-5" />
          </div>
          <h3 className="font-display text-sm font-semibold text-white">
            {pinnedRuns.length === 0
              ? 'No Simulation Runs Pinned for Comparison'
              : `1 Run Pinned as Baseline (${pinnedRuns[0].name}) — Pin 1 More to Compare`}
          </h3>
          <p className="mx-auto max-w-xl text-xs text-slate-400 leading-relaxed">
            {pinnedRuns.length === 0
              ? 'Pin 2 to 3 scenarios to view side-by-side cards, input differences, and percentage delta badges across oxygen output, power demand, thermal margin, and mission risk. Click "Pin Current Simulation" or choose a saved scenario, lunar site preset, or recent run above.'
              : 'Select another saved scenario, lunar site preset, recent run, or adjust parameters in Mission Control and click "Pin Current Simulation" to populate the side-by-side comparison matrix.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Side-by-Side Scenario Cards (2 or 3 columns) */}
          <div
            className={`grid grid-cols-1 gap-4 ${
              pinnedRuns.length === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
            }`}
          >
            {pinnedRuns.map((run, idx) => {
              const isBaseline = idx === 0;
              const base = baseline!;

              const o2Delta = !isBaseline
                ? computeMetricDelta(
                    run.physics.achievableOxygenKg,
                    base.physics.achievableOxygenKg,
                    true,
                    'kg'
                  )
                : null;

              const powerDelta = !isBaseline
                ? computeMetricDelta(
                    run.physics.totalRequiredEnergyKwh,
                    base.physics.totalRequiredEnergyKwh,
                    false,
                    'kWh'
                  )
                : null;

              const thermalMarginK = computeThermalMarginK(run);
              const baseThermalMarginK = computeThermalMarginK(base);
              const thermalDelta = !isBaseline
                ? computeMetricDelta(thermalMarginK, baseThermalMarginK, true, 'K')
                : null;

              const riskPct = computeMissionRiskPct(run);
              const baseRiskPct = computeMissionRiskPct(base);
              const riskDelta = !isBaseline
                ? computeMetricDelta(riskPct, baseRiskPct, false, 'pp')
                : null;

              const waterDelta = !isBaseline
                ? computeMetricDelta(
                    run.physics.achievableWaterKg,
                    base.physics.achievableWaterKg,
                    true,
                    'kg'
                  )
                : null;

              return (
                <div
                  key={run.id}
                  className={`flex flex-col justify-between rounded border p-4 space-y-4 ${
                    isBaseline
                      ? 'border-cyan-500/50 bg-[#07090E]'
                      : 'border-slate-800 bg-[#07090E]'
                  }`}
                >
                  {/* Card Header */}
                  <div className="space-y-2 border-b border-slate-800 pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <span
                            className={
                              isBaseline ? 'font-semibold text-cyan-300' : 'text-slate-400'
                            }
                          >
                            {isBaseline ? 'BASELINE' : `CANDIDATE #${idx + 1}`}
                          </span>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span className="text-slate-400 truncate">
                            {run.physics.energyFeasibility}
                          </span>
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
                          <X className="h-3.5 w-3.5" />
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
                    {/* 1. Oxygen Output */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-slate-400">Oxygen Output (O₂)</div>
                        <div className="font-mono text-base font-semibold tabular-nums text-amber-300">
                          {run.physics.achievableOxygenKg.toFixed(1)}{' '}
                          <span className="text-xs font-normal text-slate-400">kg</span>
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-slate-500">
                          {run.physics.oxygenSpecificEnergyKwhPerKg.toFixed(1)} kWh/kg · Theo{' '}
                          {run.physics.theoreticalOxygenKg.toFixed(1)} kg
                        </div>
                      </div>
                      {o2Delta && (
                        <DeltaBadge delta={o2Delta} contextLabel="Oxygen vs Baseline" />
                      )}
                    </div>

                    {/* 2. Power Demand */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-slate-400">Power Demand (Required)</div>
                        <div className="font-mono text-base font-semibold tabular-nums text-slate-100">
                          {run.physics.totalRequiredEnergyKwh.toFixed(0)}{' '}
                          <span className="text-xs font-normal text-slate-400">kWh</span>
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-slate-500">
                          Avail {run.physics.totalAvailableEnergyKwh.toFixed(0)} kWh · Balance{' '}
                          {run.physics.energySurplusOrDeficitKwh >= 0 ? '+' : ''}
                          {run.physics.energySurplusOrDeficitKwh.toFixed(0)} kWh
                        </div>
                      </div>
                      {powerDelta && (
                        <DeltaBadge delta={powerDelta} contextLabel="Power Demand vs Baseline" />
                      )}
                    </div>

                    {/* 3. Thermal Margin */}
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
                        <div className="font-mono text-[11px] tabular-nums text-slate-500">
                          T_sub {run.physics.thermal.estimatedSubsurfaceTempK.toFixed(1)} K ·{' '}
                          {run.physics.thermal.thermalFeasibility}
                        </div>
                      </div>
                      {thermalDelta && (
                        <DeltaBadge
                          delta={thermalDelta}
                          contextLabel="Thermal Margin vs Baseline"
                        />
                      )}
                    </div>

                    {/* 4. Mission Risk / Uncertainty */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-slate-400">
                          Mission Risk (Energy Deficit Risk)
                        </div>
                        <div className="font-mono text-base font-semibold tabular-nums text-slate-100">
                          {riskPct.toFixed(1)}
                          <span className="text-xs font-normal text-slate-400">%</span>
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-slate-500">
                          MC Pass {run.physics.monteCarlo.feasibilityProbabilityPct.toFixed(1)}% ·
                          O₂ P05–P95 {run.physics.monteCarlo.oxygenP05Kg.toFixed(0)}–
                          {run.physics.monteCarlo.oxygenP95Kg.toFixed(0)} kg
                        </div>
                      </div>
                      {riskDelta && (
                        <DeltaBadge delta={riskDelta} contextLabel="Mission Risk vs Baseline" />
                      )}
                    </div>

                    {/* 5. Water Output (Complementary ISRU stream) */}
                    <div className="flex items-start justify-between gap-2 pt-2 border-t border-slate-800/70">
                      <div>
                        <div className="text-[11px] text-slate-400">Water Output (H₂O)</div>
                        <div className="font-mono text-sm font-semibold tabular-nums text-cyan-200">
                          {run.physics.achievableWaterKg.toFixed(1)}{' '}
                          <span className="text-xs font-normal text-slate-400">kg</span>
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-slate-500">
                          Ci {run.inputs.iceConcentrationPct}% ·{' '}
                          {run.physics.waterSpecificEnergyKwhPerKg.toFixed(1)} kWh/kg
                        </div>
                      </div>
                      {waterDelta && (
                        <DeltaBadge delta={waterDelta} contextLabel="Water vs Baseline" />
                      )}
                    </div>
                  </div>

                  {/* Card Footer Action */}
                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-500 truncate">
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

          {/* Aligned Side-by-Side Inputs & Outputs Matrix */}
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
                            baseline!.physics.achievableOxygenKg,
                            true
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
                            baseline!.physics.achievableWaterKg,
                            true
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
                            baseline!.physics.totalRequiredEnergyKwh,
                            false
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
                  <td className="py-2 px-3 font-sans text-slate-400">
                    Thermal Margin 110 K (vs Base)
                  </td>
                  {pinnedRuns.map((run, idx) => {
                    const margin = computeThermalMarginK(run);
                    const delta =
                      idx > 0
                        ? computeMetricDelta(margin, computeThermalMarginK(baseline!), true)
                        : null;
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
                  <td className="py-2 px-3 font-sans text-slate-400">
                    Mission Risk % (vs Base)
                  </td>
                  {pinnedRuns.map((run, idx) => {
                    const risk = computeMissionRiskPct(run);
                    const delta =
                      idx > 0
                        ? computeMetricDelta(risk, computeMissionRiskPct(baseline!), false)
                        : null;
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
        </div>
      )}
    </section>
  );
};
