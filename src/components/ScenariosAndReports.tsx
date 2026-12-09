import React, { useEffect, useId, useMemo, useState } from 'react';
import { BookmarkPlus } from 'lucide-react';
import { LUNAR_SITE_PRESETS } from '../data/lunarSites';
import type { HistoryEntry } from '../hooks/useLunarisSimulation';
import { CompareResponse, compareScenariosApi } from '../services/api';
import { buildMarkdownReport } from '../services/reportGenerator';
import { SavedScenario, SimulationInputs, SimulationResponse } from '../types/simulation';
import { MAX_PINNED_RUNS, SideBySideScenarioComparison } from './SideBySideScenarioComparison';
import { MissionReportSection } from './scenarios/MissionReportSection';
import { PrintableMissionReport } from './scenarios/PrintableMissionReport';
import { ScenarioMatrixTable } from './scenarios/ScenarioMatrixTable';
import { ScenarioTradeStudySection } from './scenarios/ScenarioTradeStudySection';
import { RangeSliderField } from './ui/RangeSliderField';
import { SectionCard } from './ui/SectionCard';

interface ScenariosAndReportsProps {
  simulation: SimulationResponse | null;
  savedScenarios: SavedScenario[];
  history?: HistoryEntry[];
  onSaveScenario: (name: string, notes: string) => void;
  onDeleteScenario: (id: string) => void;
  onLoadScenario: (inputs: SimulationInputs) => void;
}

export const ScenariosAndReports: React.FC<ScenariosAndReportsProps> = ({
  simulation,
  savedScenarios,
  history = [],
  onSaveScenario,
  onDeleteScenario,
  onLoadScenario,
}) => {
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [objective, setObjective] = useState('balanced_utility');
  const [weights, setWeights] = useState({
    waterWeight: 0.5,
    oxygenWeight: 0.5,
    energyPenaltyWeight: 0.25,
  });

  const [compareResult, setCompareResult] = useState<CompareResponse | null>(null);
  const [pinnedRuns, setPinnedRuns] = useState<SavedScenario[]>([]);

  const objectiveSelectId = useId();
  const scenarioNameInputId = useId();
  const notesInputId = useId();

  const handlePinRun = (scenario: SavedScenario) => {
    setPinnedRuns((prev) => {
      if (prev.some((r) => r.id === scenario.id) || prev.length >= MAX_PINNED_RUNS) {
        return prev;
      }
      return [...prev, scenario];
    });
  };

  const handleUnpinRun = (id: string) => {
    setPinnedRuns((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSetBaseline = (id: string) => {
    setPinnedRuns((prev) => {
      const target = prev.find((r) => r.id === id);
      if (!target) return prev;
      return [target, ...prev.filter((r) => r.id !== id)];
    });
  };

  const handleClearPinned = () => {
    setPinnedRuns([]);
  };

  useEffect(() => {
    let cancelled = false;
    const rank = async () => {
      if (savedScenarios.length === 0) {
        setCompareResult(null);
        return;
      }
      try {
        const res = await compareScenariosApi(savedScenarios, objective, weights);
        if (!cancelled) setCompareResult(res);
      } catch {
        // non-fatal
      }
    };
    rank();
    return () => {
      cancelled = true;
    };
  }, [savedScenarios, objective, weights]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simulation) return;
    const label =
      name.trim() || `${simulation.inputs.siteName} · ${simulation.inputs.excavationDepthM}m`;
    onSaveScenario(label, notes);
    setName('');
    setNotes('');
  };

  const details = compareResult?.details ?? [];
  const paretoIds = new Set(compareResult?.paretoIds ?? []);

  const chartData = useMemo(() => {
    const safeFinite = (v: number) => (Number.isFinite(v) ? v : 0);
    return details.map((d) => ({
      name: d.scenario.name.length > 20 ? `${d.scenario.name.slice(0, 18)}…` : d.scenario.name,
      waterKg: safeFinite(d.scenario.physics.achievableWaterKg),
      oxygenKg: safeFinite(d.scenario.physics.achievableOxygenKg),
      waterEnergyKwh: Number(
        (safeFinite(d.scenario.physics.waterAllocatedEnergyKwh) / 10).toFixed(1),
      ),
      oxygenEnergyKwh: Number(
        (safeFinite(d.scenario.physics.oxygenAllocatedEnergyKwh) / 10).toFixed(1),
      ),
    }));
  }, [details]);

  const reportMarkdown = simulation ? buildMarkdownReport(simulation) : '';
  const activeSitePreset = simulation
    ? LUNAR_SITE_PRESETS.find((s) => s.id === simulation.inputs.siteId)
    : undefined;

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-8 space-y-8 print:max-w-none print:p-0 print:space-y-0">
      <div className="print:hidden space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <p className="font-mono text-xs tracking-wider text-cyan-400 mb-2">
              PARETO OPTIMIZATION &amp; AEROSPACE REPORTING
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Multi-Objective Scenario Trade-Study &amp; Reports
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Compare water and oxygen independently using resource-specific kWh/kg efficiency,
              Pareto frontier dominance, and configurable mission utility weights.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <label htmlFor={objectiveSelectId} className="text-xs text-slate-400 whitespace-nowrap">
              Mission Objective:
            </label>
            <select
              id={objectiveSelectId}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="rounded border border-slate-700 bg-[#0B101B] px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            >
              <option value="balanced_utility">Balanced Utility (Configurable Weights)</option>
              <option value="max_water">Maximize Water Production (kg)</option>
              <option value="max_oxygen">Maximize Oxygen Production (kg)</option>
              <option value="water_efficiency">Maximize Water per kWh</option>
              <option value="oxygen_efficiency">Maximize Oxygen per kWh</option>
              <option value="min_energy">Minimize Total Energy Demand</option>
            </select>
          </div>
        </div>

        {/* Configurable Utility Weights when Balanced Strategy is Selected */}
        {objective === 'balanced_utility' && (
          <SectionCard className="p-4 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
            <RangeSliderField
              label="Water Utility Weight"
              valueText={weights.waterWeight.toFixed(2)}
              value={weights.waterWeight}
              min={0}
              max={1}
              step={0.05}
              onChange={(val) => setWeights((w) => ({ ...w, waterWeight: val }))}
            />
            <RangeSliderField
              label="Oxygen Utility Weight"
              valueText={weights.oxygenWeight.toFixed(2)}
              valueClassName="text-amber-300"
              value={weights.oxygenWeight}
              min={0}
              max={1}
              step={0.05}
              onChange={(val) => setWeights((w) => ({ ...w, oxygenWeight: val }))}
            />
            <RangeSliderField
              label="Energy Consumption Penalty"
              valueText={weights.energyPenaltyWeight.toFixed(2)}
              valueClassName="text-slate-200"
              value={weights.energyPenaltyWeight}
              min={0}
              max={1}
              step={0.05}
              onChange={(val) => setWeights((w) => ({ ...w, energyPenaltyWeight: val }))}
            />
          </SectionCard>
        )}

        {/* Save Current Scenario Form */}
        <form
          onSubmit={handleCreate}
          className="bg-[#0B101B] border border-slate-800 rounded p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-4 space-y-1.5">
            <label
              htmlFor={scenarioNameInputId}
              className="text-xs font-medium text-slate-300 block"
            >
              Save Current Active Configuration
            </label>
            <input
              id={scenarioNameInputId}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Polar Rim · Water Priority 1.0m"
              className="w-full rounded border border-slate-700 bg-[#07090E] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="md:col-span-6 space-y-1.5">
            <label htmlFor={notesInputId} className="text-xs font-medium text-slate-300 block">
              Mission Notes
            </label>
            <input
              id={notesInputId}
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Assumptions, oxygen method, or energy priority"
              className="w-full rounded border border-slate-700 bg-[#07090E] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={!simulation}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded border border-cyan-400/50 bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors disabled:opacity-50"
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save Run</span>
            </button>
          </div>
        </form>

        <SideBySideScenarioComparison
          activeSimulation={simulation}
          savedScenarios={savedScenarios}
          history={history}
          pinnedRuns={pinnedRuns}
          onPinRun={handlePinRun}
          onUnpinRun={handleUnpinRun}
          onSetBaseline={handleSetBaseline}
          onClearPinned={handleClearPinned}
          onLoadInputs={onLoadScenario}
        />

        <ScenarioTradeStudySection
          compareResult={compareResult}
          chartData={chartData}
          paretoIds={paretoIds}
        />

        <ScenarioMatrixTable
          details={details}
          pinnedRuns={pinnedRuns}
          maxPinnedRuns={MAX_PINNED_RUNS}
          onPinRun={handlePinRun}
          onUnpinRun={handleUnpinRun}
          onLoadScenario={onLoadScenario}
          onDeleteScenario={onDeleteScenario}
        />

        {simulation && (
          <MissionReportSection
            simulation={simulation}
            reportMarkdown={reportMarkdown}
            details={details}
          />
        )}
      </div>

      {simulation && (
        <PrintableMissionReport
          simulation={simulation}
          activeSitePreset={activeSitePreset}
          details={details}
        />
      )}
    </div>
  );
};
