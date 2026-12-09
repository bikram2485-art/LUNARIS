import React, { useState } from 'react';
import { Columns3, Pin, PinOff, RotateCcw, Star, X } from 'lucide-react';
import { createInputsForSite, LUNAR_SITE_PRESETS, OXYGEN_METHOD_SPECS } from '../data/lunarSites';
import type { HistoryEntry } from '../hooks/useLunarisSimulation';
import { runSimulationApi } from '../services/api';
import { SavedScenario, SimulationInputs, SimulationResponse } from '../types/simulation';
import { createPinnedRunFromSimulation } from '../utils/scenarioComparison';
import { ComparisonCardsGrid } from './scenarios/ComparisonCardsGrid';
import { ComparisonMatrixTable } from './scenarios/ComparisonMatrixTable';
import { PinnedSourcePickers } from './scenarios/PinnedSourcePickers';
import { ErrorAlertBanner } from './ui/ErrorAlertBanner';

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
      : (savedScenarios[0]?.id ?? '');

  const effectiveHistoryId =
    selectedHistoryId && history.some((h) => h.simulationId === selectedHistoryId)
      ? selectedHistoryId
      : (history[0]?.simulationId ?? '');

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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Columns3 className="h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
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
            <Pin className="h-3.5 w-3.5" aria-hidden="true" />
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
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear All</span>
            </button>
          )}
        </div>
      </div>

      <PinnedSourcePickers
        savedScenarios={savedScenarios}
        history={history}
        pinnedRuns={pinnedRuns}
        effectiveSavedId={effectiveSavedId}
        selectedPresetId={selectedPresetId}
        effectiveHistoryId={effectiveHistoryId}
        isMaxPinned={isMaxPinned}
        isRunningPin={isRunningPin}
        onSelectSavedId={setSelectedSavedId}
        onSelectPresetId={setSelectedPresetId}
        onSelectHistoryId={setSelectedHistoryId}
        onPinSaved={handlePinSaved}
        onPinPreset={handlePinPreset}
        onPinHistory={handlePinHistory}
      />

      {pinError && (
        <ErrorAlertBanner variant="error" className="px-3 py-2">
          {pinError}
        </ErrorAlertBanner>
      )}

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
                <span aria-hidden="true" className="text-slate-500">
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
                    <Star className="h-3 w-3" aria-hidden="true" />
                    <span>Set Baseline</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onUnpinRun(run.id)}
                  aria-label={`Unpin ${run.name}`}
                  className="text-slate-400 hover:text-rose-300 p-0.5"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {pinnedRuns.length < 2 || !baseline ? (
        <div className="rounded border border-dashed border-slate-700 bg-[#07090E] px-5 py-8 text-center space-y-2">
          <div className="inline-flex items-center justify-center rounded border border-slate-800 bg-[#0B101B] p-2.5 text-cyan-400">
            <PinOff className="h-5 w-5" aria-hidden="true" />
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
          <ComparisonCardsGrid
            pinnedRuns={pinnedRuns}
            baseline={baseline}
            onSetBaseline={onSetBaseline}
            onUnpinRun={onUnpinRun}
            onLoadInputs={onLoadInputs}
          />
          <ComparisonMatrixTable pinnedRuns={pinnedRuns} baseline={baseline} />
        </div>
      )}
    </section>
  );
};
