import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookmarkPlus, Download, FileText, Pin, Printer, Trash2 } from 'lucide-react';
import { LUNAR_SITE_PRESETS, OXYGEN_METHOD_SPECS } from '../data/lunarSites';
import type { HistoryEntry } from '../hooks/useLunarisSimulation';
import { CompareResponse, compareScenariosApi } from '../services/api';
import { buildMarkdownReport, triggerFileDownload } from '../services/reportGenerator';
import { SavedScenario, SimulationInputs, SimulationResponse } from '../types/simulation';
import { MAX_PINNED_RUNS, SideBySideScenarioComparison } from './SideBySideScenarioComparison';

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

  const chartData = details.map((d) => ({
    name: d.scenario.name.length > 20 ? `${d.scenario.name.slice(0, 18)}…` : d.scenario.name,
    waterKg: d.scenario.physics.achievableWaterKg,
    oxygenKg: d.scenario.physics.achievableOxygenKg,
    waterEnergyKwh: Number((d.scenario.physics.waterAllocatedEnergyKwh / 10).toFixed(1)),
    oxygenEnergyKwh: Number((d.scenario.physics.oxygenAllocatedEnergyKwh / 10).toFixed(1)),
  }));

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
          <label className="text-xs text-slate-400 whitespace-nowrap">Mission Objective:</label>
          <select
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
        <div className="bg-[#0B101B] border border-slate-800 rounded p-4 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-300">Water Utility Weight</span>
              <span className="font-mono tabular-nums text-cyan-300">{weights.waterWeight.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={weights.waterWeight}
              onChange={(e) =>
                setWeights((w) => ({ ...w, waterWeight: parseFloat(e.target.value) }))
              }
              className="lunaris-slider"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-300">Oxygen Utility Weight</span>
              <span className="font-mono tabular-nums text-amber-300">{weights.oxygenWeight.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={weights.oxygenWeight}
              onChange={(e) =>
                setWeights((w) => ({ ...w, oxygenWeight: parseFloat(e.target.value) }))
              }
              className="lunaris-slider"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-300">Energy Consumption Penalty</span>
              <span className="font-mono tabular-nums text-slate-200">
                {weights.energyPenaltyWeight.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={weights.energyPenaltyWeight}
              onChange={(e) =>
                setWeights((w) => ({ ...w, energyPenaltyWeight: parseFloat(e.target.value) }))
              }
              className="lunaris-slider"
            />
          </div>
        </div>
      )}

      {/* Save Current Scenario Form */}
      <form
        onSubmit={handleCreate}
        className="bg-[#0B101B] border border-slate-800 rounded p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-4 space-y-1.5">
          <label className="text-xs font-medium text-slate-300 block">
            Save Current Active Configuration
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Polar Rim · Water Priority 1.0m"
            className="w-full rounded border border-slate-700 bg-[#07090E] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <div className="md:col-span-6 space-y-1.5">
          <label className="text-xs font-medium text-slate-300 block">Mission Notes</label>
          <input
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
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span>Save Run</span>
          </button>
        </div>
      </form>

      {/* Side-by-Side Scenario Comparison (2-3 Pinned Runs) */}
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

      {/* Comparison Charts & Ranked Leaderboard */}
      {details.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#0B101B] border border-slate-800 rounded p-5">
            <h2 className="font-display text-sm font-semibold text-white mb-1">
              Independent Yield &amp; Process Energy Comparison
            </h2>
            <p className="text-xs text-slate-400 mb-4">{compareResult?.summary}</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#07090E',
                      borderColor: '#1E293B',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="waterKg" name="Achievable H2O (kg)" fill="#22D3EE" />
                  <Bar dataKey="oxygenKg" name="Achievable O2 (kg)" fill="#F59E0B" />
                  <Bar dataKey="waterEnergyKwh" name="Water Energy (×10 kWh)" fill="#38BDF8" />
                  <Bar dataKey="oxygenEnergyKwh" name="Oxygen Energy (×10 kWh)" fill="#D97706" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#0B101B] border border-slate-800 rounded p-5">
            <h3 className="font-display text-sm font-semibold text-white mb-2">
              Pareto Frontier &amp; Ranked Candidates
            </h3>
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {details.map((d, idx) => {
                const sc = d.scenario;
                const isPareto = paretoIds.has(sc.id);
                return (
                  <div
                    key={sc.id}
                    className={`rounded border p-3 ${
                      idx === 0
                        ? 'border-cyan-500/50 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#07090E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-white">
                        #{idx + 1} · {sc.name}
                      </span>
                      <span className="font-mono text-[11px] text-emerald-400">
                        {isPareto ? '★ Pareto Optimal' : sc.physics.energyFeasibility}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums text-slate-300">
                      <span className="text-cyan-300">
                        H₂O: {sc.physics.achievableWaterKg.toFixed(1)} kg ({sc.physics.waterSpecificEnergyKwhPerKg} kWh/kg)
                      </span>
                      <span className="text-amber-300">
                        O₂: {sc.physics.achievableOxygenKg.toFixed(1)} kg ({sc.physics.oxygenSpecificEnergyKwhPerKg} kWh/kg)
                      </span>
                      <span>Score: {d.utilityScore}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Detailed Independent Comparison Matrix Table */}
      <div className="bg-[#0B101B] border border-slate-800 rounded p-5">
        <h3 className="font-display text-sm font-semibold text-white mb-4">
          Independent Resource &amp; Energy Matrix
        </h3>
        {details.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            No saved scenarios yet. Save your active run above to compare candidates.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Scenario</th>
                  <th className="py-2 pr-3 font-medium">Mass (kg)</th>
                  <th className="py-2 pr-3 font-medium">H₂O (kg)</th>
                  <th className="py-2 pr-3 font-medium">H₂O kWh/kg</th>
                  <th className="py-2 pr-3 font-medium">O₂ (kg)</th>
                  <th className="py-2 pr-3 font-medium">O₂ kWh/kg</th>
                  <th className="py-2 pr-3 font-medium">Req / Avail kWh</th>
                  <th className="py-2 pr-3 font-medium">MC Feas %</th>
                  <th className="py-2 pr-3 font-medium">Pareto</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {details.map((d) => {
                  const sc = d.scenario;
                  return (
                    <tr key={sc.id} className="text-slate-300">
                      <td className="py-2.5 pr-3 font-sans font-medium text-slate-100">
                        {sc.name}
                      </td>
                      <td className="py-2.5 pr-3">{sc.physics.excavatedMassKg.toLocaleString()}</td>
                      <td className="py-2.5 pr-3 text-cyan-300">
                        {sc.physics.achievableWaterKg.toFixed(1)}
                      </td>
                      <td className="py-2.5 pr-3">{sc.physics.waterSpecificEnergyKwhPerKg.toFixed(1)}</td>
                      <td className="py-2.5 pr-3 text-amber-300">
                        {sc.physics.achievableOxygenKg.toFixed(1)}
                      </td>
                      <td className="py-2.5 pr-3">{sc.physics.oxygenSpecificEnergyKwhPerKg.toFixed(1)}</td>
                      <td className="py-2.5 pr-3">
                        {sc.physics.totalRequiredEnergyKwh.toFixed(0)} /{' '}
                        {sc.physics.totalAvailableEnergyKwh.toFixed(0)}
                      </td>
                      <td className="py-2.5 pr-3">
                        {sc.physics.monteCarlo?.feasibilityProbabilityPct ?? '—'}%
                      </td>
                      <td className="py-2.5 pr-3 text-emerald-400">
                        {d.isParetoOptimal ? 'Optimal' : 'Dominated'}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() =>
                            pinnedRuns.some((r) => r.id === sc.id)
                              ? handleUnpinRun(sc.id)
                              : handlePinRun(sc)
                          }
                          disabled={
                            !pinnedRuns.some((r) => r.id === sc.id) &&
                            pinnedRuns.length >= MAX_PINNED_RUNS
                          }
                          className="font-sans text-slate-300 hover:text-cyan-200 inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Pin className="h-3 w-3" />
                          <span>
                            {pinnedRuns.some((r) => r.id === sc.id) ? 'Unpin' : 'Pin'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onLoadScenario(sc.inputs)}
                          className="font-sans text-cyan-300 hover:text-cyan-200"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleUnpinRun(sc.id);
                            onDeleteScenario(sc.id);
                          }}
                          aria-label={`Delete ${sc.name}`}
                          className="text-slate-500 hover:text-rose-400 inline-flex items-center"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Professional Aerospace Mission Report */}
      {simulation && (
        <div className="bg-[#0B101B] border border-slate-800 rounded p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-cyan-400" />
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  LUNARIS Aerospace Mission Report ({simulation.physics.simulationId})
                </h3>
                <p className="text-xs text-slate-400">
                  100% numeric parity with active physics, provenance, Monte Carlo, and ML validation
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  triggerFileDownload(
                    `LUNARIS_${simulation.physics.simulationId}.md`,
                    reportMarkdown,
                    'text/markdown;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Markdown</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerFileDownload(
                    `LUNARIS_${simulation.physics.simulationId}.json`,
                    JSON.stringify({ simulation, scenarioComparison: details }, null, 2),
                    'application/json;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download JSON</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>

          <pre className="max-h-96 overflow-y-auto rounded border border-slate-800 bg-[#07090E] p-4 font-mono text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
            {reportMarkdown}
          </pre>
        </div>
      )}
      </div>

      {/* Dedicated Light-Paper Aerospace Mission Report for Print / Save PDF */}
      {simulation && (
        <article className="hidden print:block text-slate-900 bg-white space-y-5 font-sans text-[10.5pt] leading-snug">
          <header className="border-b-2 border-slate-900 pb-3 flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[9pt] uppercase tracking-widest text-slate-600">
                LUNARIS · Lunar Resource Intelligence System
              </p>
              <h1 className="text-xl font-bold text-slate-950 mt-0.5">
                Aerospace ISRU Mission Feasibility &amp; Yield Report
              </h1>
              <p className="text-[9.5pt] text-slate-700 mt-1">
                Site: <strong>{simulation.inputs.siteName}</strong> ({simulation.inputs.siteId}) ·
                Method: <strong>{OXYGEN_METHOD_SPECS[simulation.inputs.oxygenMethod].label}</strong> ·
                Priority: <strong>{simulation.inputs.energyStrategy}</strong>
              </p>
            </div>
            <div className="text-right font-mono text-[8.5pt] text-slate-700">
              <div>ID: {simulation.physics.simulationId}</div>
              <div>UTC: {simulation.physics.timestampIso}</div>
              <div className="font-bold text-slate-950 mt-0.5">
                Status: {simulation.physics.energyFeasibility}
              </div>
            </div>
          </header>

          {/* Executive Summary KPIs */}
          <section className="print-section">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
              1. Executive Mission Summary
            </h2>
            <div className="grid grid-cols-4 gap-3 font-mono text-[9.5pt]">
              <div className="border border-slate-300 p-2">
                <div className="text-[8pt] text-slate-600">Excavated Mass</div>
                <div className="text-sm font-bold text-slate-950">
                  {simulation.physics.excavatedMassKg.toLocaleString()} kg
                </div>
                <div className="text-[8pt] text-slate-600">
                  {simulation.physics.excavatedVolumeM3} m³ @ {simulation.inputs.regolithDensityKgM3} kg/m³
                </div>
              </div>
              <div className="border border-slate-300 p-2">
                <div className="text-[8pt] text-slate-600">Achievable H₂O</div>
                <div className="text-sm font-bold text-slate-950">
                  {simulation.physics.achievableWaterKg} kg
                </div>
                <div className="text-[8pt] text-slate-600">
                  Theoretical: {simulation.physics.theoreticalWaterKg} kg ({(simulation.physics.waterThrottleRatio * 100).toFixed(0)}%)
                </div>
              </div>
              <div className="border border-slate-300 p-2">
                <div className="text-[8pt] text-slate-600">Achievable O₂</div>
                <div className="text-sm font-bold text-slate-950">
                  {simulation.physics.achievableOxygenKg} kg
                </div>
                <div className="text-[8pt] text-slate-600">
                  Theoretical: {simulation.physics.theoreticalOxygenKg} kg ({(simulation.physics.oxygenThrottleRatio * 100).toFixed(0)}%)
                </div>
              </div>
              <div className="border border-slate-300 p-2">
                <div className="text-[8pt] text-slate-600">Net Energy Balance</div>
                <div className="text-sm font-bold text-slate-950">
                  {simulation.physics.energySurplusOrDeficitKwh >= 0 ? '+' : ''}
                  {simulation.physics.energySurplusOrDeficitKwh} kWh
                </div>
                <div className="text-[8pt] text-slate-600">
                  Avail {simulation.physics.totalAvailableEnergyKwh} / Req {simulation.physics.totalRequiredEnergyKwh} kWh
                </div>
              </div>
            </div>
          </section>

          {/* 1D Thermal & Independent Energy Breakdown */}
          <section className="print-section grid grid-cols-2 gap-4">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
                2. 1D Thermal Conduction &amp; Stability
              </h2>
              <table className="w-full text-[9pt] border-collapse">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-1 text-slate-600">Mean Surface / Diurnal Swing</td>
                    <td className="py-1 text-right font-mono">
                      {simulation.inputs.surfaceTempK} K / ±{simulation.inputs.diurnalAmplitudeK} K
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 text-slate-600">Conductivity / Diffusivity</td>
                    <td className="py-1 text-right font-mono">
                      {simulation.inputs.regolithThermalConductivityWmK} W/m·K · {simulation.physics.thermal.thermalDiffusivityM2S} m²/s
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 text-slate-600">Synodic Skin Depth (z_s)</td>
                    <td className="py-1 text-right font-mono">
                      {simulation.physics.thermal.thermalSkinDepthM} m
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 text-slate-600">Est. Subsurface Temperature</td>
                    <td className="py-1 text-right font-mono font-semibold">
                      {simulation.physics.thermal.estimatedSubsurfaceTempK} K ({simulation.physics.thermal.thermalFeasibility})
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 text-slate-600">Vacuum Retention f(T_sub)</td>
                    <td className="py-1 text-right font-mono">
                      {(simulation.physics.iceThermalStabilityFactor * 100).toFixed(1)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
                3. Independent Energy &amp; Chemistry Budget
              </h2>
              <table className="w-full text-[9pt] border-collapse">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-1 text-slate-600">Excavation / Thermal Mgmt / Support</td>
                    <td className="py-1 text-right font-mono">
                      {simulation.physics.excavationEnergyKwh} / {simulation.physics.thermalManagementEnergyKwh} / {simulation.physics.supportEnergyKwh} kWh
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 text-slate-600">Water Demand / Allocated</td>
                    <td className="py-1 text-right font-mono">
                      {simulation.physics.waterThermalEnergyKwh} / {simulation.physics.waterAllocatedEnergyKwh} kWh ({simulation.physics.waterSpecificEnergyKwhPerKg} kWh/kg)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 text-slate-600">Oxygen Demand / Allocated</td>
                    <td className="py-1 text-right font-mono">
                      {simulation.physics.oxygenProcessingEnergyKwh} / {simulation.physics.oxygenAllocatedEnergyKwh} kWh ({simulation.physics.oxygenSpecificEnergyKwhPerKg} kWh/kg)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 text-slate-600">Chemistry Intermediate &amp; Makeup</td>
                    <td className="py-1 text-right font-mono">
                      {simulation.physics.oxygenChemistry.intermediateProductKg} kg ({simulation.physics.oxygenChemistry.reactantMakeupRequiredKg} kg makeup)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 text-slate-600">Bus &amp; Storage Distribution Loss</td>
                    <td className="py-1 text-right font-mono">
                      -{simulation.physics.distributionLossKwh} kWh
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Monte Carlo & Out-of-Sample ML */}
          <section className="print-section grid grid-cols-2 gap-4">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
                4. Monte Carlo Uncertainty ({simulation.physics.monteCarlo.sampleCount} Trials)
              </h2>
              <table className="w-full text-[9pt] border-collapse font-mono">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600 text-left">
                    <th className="py-1">Output</th>
                    <th className="py-1">Mean</th>
                    <th className="py-1">P05–P95 Range</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-1 font-sans">Water (kg)</td>
                    <td className="py-1">{simulation.physics.monteCarlo.waterMeanKg}</td>
                    <td className="py-1">
                      {simulation.physics.monteCarlo.waterP05Kg} – {simulation.physics.monteCarlo.waterP95Kg}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans">Oxygen (kg)</td>
                    <td className="py-1">{simulation.physics.monteCarlo.oxygenMeanKg}</td>
                    <td className="py-1">
                      {simulation.physics.monteCarlo.oxygenP05Kg} – {simulation.physics.monteCarlo.oxygenP95Kg}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans">Feasibility Probability</td>
                    <td colSpan={2} className="py-1 font-bold">
                      {simulation.physics.monteCarlo.feasibilityProbabilityPct}% stochastic pass rate
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
                5. Out-of-Sample RF Surrogate ({simulation.ml.trainingSampleCount}/{simulation.ml.testSampleCount} Split)
              </h2>
              <table className="w-full text-[9pt] border-collapse font-mono">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600 text-left">
                    <th className="py-1">Sub-Model</th>
                    <th className="py-1">Pred</th>
                    <th className="py-1">Test R²</th>
                    <th className="py-1">MAE / RMSE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-1 font-sans">Water RF</td>
                    <td className="py-1">{simulation.ml.waterModel.predictedValue} kg</td>
                    <td className="py-1">{simulation.ml.waterModel.testR2}</td>
                    <td className="py-1">
                      {simulation.ml.waterModel.testMae} / {simulation.ml.waterModel.testRmse}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans">Oxygen RF</td>
                    <td className="py-1">{simulation.ml.oxygenModel.predictedValue} kg</td>
                    <td className="py-1">{simulation.ml.oxygenModel.testR2}</td>
                    <td className="py-1">
                      {simulation.ml.oxygenModel.testMae} / {simulation.ml.oxygenModel.testRmse}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans">Energy RF</td>
                    <td className="py-1">{simulation.ml.energyModel.predictedValue} kWh</td>
                    <td className="py-1">{simulation.ml.energyModel.testR2}</td>
                    <td className="py-1">
                      {simulation.ml.energyModel.testMae} / {simulation.ml.energyModel.testRmse}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Site Provenance */}
          {activeSitePreset && (
            <section className="print-section">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
                6. Site Parameter Provenance ({activeSitePreset.name})
              </h2>
              <table className="w-full text-[8.5pt] border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600 text-left">
                    <th className="py-1 pr-2">Parameter Group</th>
                    <th className="py-1 pr-2">Class</th>
                    <th className="py-1 pr-2">Source &amp; Location</th>
                    <th className="py-1">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeSitePreset.provenance.map((p) => (
                    <tr key={p.parameterGroup}>
                      <td className="py-1 pr-2 font-medium">{p.parameterGroup}</td>
                      <td className="py-1 pr-2 font-mono font-semibold">{p.category}</td>
                      <td className="py-1 pr-2">
                        {p.sourceName} ({p.measurementLocation})
                      </td>
                      <td className="py-1 text-slate-600">{p.scientificReference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Scenario Trade-Study Summary if available */}
          {details.length > 0 && (
            <section className="print-section">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
                7. Scenario Trade-Study &amp; Pareto Dominance
              </h2>
              <table className="w-full text-[8.5pt] border-collapse font-mono">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600 text-left">
                    <th className="py-1 pr-2">Scenario</th>
                    <th className="py-1 pr-2">H₂O (kg)</th>
                    <th className="py-1 pr-2">H₂O kWh/kg</th>
                    <th className="py-1 pr-2">O₂ (kg)</th>
                    <th className="py-1 pr-2">O₂ kWh/kg</th>
                    <th className="py-1 pr-2">Feasibility</th>
                    <th className="py-1">Pareto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {details.map((d) => (
                    <tr key={d.scenario.id}>
                      <td className="py-1 pr-2 font-sans font-medium">{d.scenario.name}</td>
                      <td className="py-1 pr-2">{d.scenario.physics.achievableWaterKg.toFixed(1)}</td>
                      <td className="py-1 pr-2">{d.scenario.physics.waterSpecificEnergyKwhPerKg.toFixed(1)}</td>
                      <td className="py-1 pr-2">{d.scenario.physics.achievableOxygenKg.toFixed(1)}</td>
                      <td className="py-1 pr-2">{d.scenario.physics.oxygenSpecificEnergyKwhPerKg.toFixed(1)}</td>
                      <td className="py-1 pr-2">{d.scenario.physics.energyFeasibility}</td>
                      <td className="py-1">{d.isParetoOptimal ? 'Optimal' : 'Dominated'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Recommendations & Limitations */}
          <section className="print-section">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
              8. Engineering Recommendations &amp; Model Limitations
            </h2>
            <ul className="list-disc pl-4 space-y-1 text-[9pt]">
              {simulation.recommendations.map((rec) => (
                <li key={rec.id}>
                  <strong>[{rec.priority.toUpperCase()}] {rec.title}:</strong> {rec.detail}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[8.5pt] text-slate-600 border-t border-slate-200 pt-1.5">
              <strong>Key Limitations:</strong> {simulation.limitations.join(' ')}
            </p>
          </section>
        </article>
      )}
    </div>
  );
};
