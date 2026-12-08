import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookmarkPlus, Download, History, Sparkles } from 'lucide-react';
import { HistoryEntry } from '../hooks/useLunarisSimulation';
import { buildMarkdownReport, triggerFileDownload } from '../services/reportGenerator';
import { SimulationInputs, SimulationResponse } from '../types/simulation';
import { ParameterControlPanel } from './ParameterControlPanel';

interface MissionDashboardProps {
  inputs: SimulationInputs;
  simulation: SimulationResponse | null;
  isLoading: boolean;
  error: string | null;
  history: HistoryEntry[];
  onUpdate: (patch: Partial<SimulationInputs>) => void;
  onSelectSite: (siteId: string) => void;
  onSetOxygenMethod: (method: SimulationInputs['oxygenMethod']) => void;
  onSaveScenario: (name: string, notes: string) => void;
  onLoadHistory: (inputs: SimulationInputs) => void;
  onOpenAssistant: () => void;
}

function getFeasibilityBadgeText(status: string) {
  if (status === 'Nominal' || status === 'Feasible' || status === 'Cryogenic-Stable') {
    return { glyph: '●', label: status, cls: 'text-emerald-400' };
  }
  if (
    status === 'Energy-Limited' ||
    status === 'Thermally Unstable' ||
    status === 'Thermally-Unstable' ||
    status === 'Marginal-Volatile'
  ) {
    return { glyph: '▲', label: status, cls: 'text-amber-400' };
  }
  if (status === 'No Ice Assumed') {
    return { glyph: '○', label: status, cls: 'text-slate-400' };
  }
  return { glyph: '✖', label: status, cls: 'text-rose-400' };
}

export const MissionDashboard: React.FC<MissionDashboardProps> = ({
  inputs,
  simulation,
  isLoading,
  error,
  history,
  onUpdate,
  onSelectSite,
  onSetOxygenMethod,
  onSaveScenario,
  onLoadHistory,
  onOpenAssistant,
}) => {
  const [scenarioName, setScenarioName] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const label = scenarioName.trim() || `${inputs.siteName} · ${inputs.excavationDepthM}m`;
    onSaveScenario(label, `Subsurface ${physics?.thermal.estimatedSubsurfaceTempK ?? inputs.surfaceTempK}K`);
    setScenarioName('');
    setSavedNotice(`Saved "${label}"`);
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleDownloadReport = () => {
    if (!simulation) return;
    const md = buildMarkdownReport(simulation);
    triggerFileDownload(
      `LUNARIS_${simulation.physics.simulationId}.md`,
      md,
      'text/markdown;charset=utf-8'
    );
  };

  const physics = simulation?.physics;
  const ml = simulation?.ml;
  const recs = simulation?.recommendations ?? [];

  const energyBreakdownData = physics
    ? [
        {
          category: 'Available Supply',
          Solar: physics.solarEnergyKwh,
          Auxiliary: physics.auxiliaryEnergyKwh,
          EffectiveStorage: physics.effectiveStoredEnergyKwh,
        },
        {
          category: 'Required Demand',
          Excavation: physics.excavationEnergyKwh,
          WaterProcess: physics.waterThermalEnergyKwh,
          OxygenProcess: physics.oxygenProcessingEnergyKwh,
          ThermalMgmt: physics.thermalManagementEnergyKwh,
          Support: physics.supportEnergyKwh,
        },
        {
          category: 'Allocated Budget',
          Excavation: physics.excavationFeasible ? physics.excavationEnergyKwh : 0,
          WaterProcess: physics.waterAllocatedEnergyKwh,
          OxygenProcess: physics.oxygenAllocatedEnergyKwh,
          ThermalMgmt: physics.excavationFeasible ? physics.thermalManagementEnergyKwh : 0,
          Support: physics.excavationFeasible ? physics.supportEnergyKwh : 0,
        },
      ]
    : [];

  const energyBadge = getFeasibilityBadgeText(physics?.energyFeasibility ?? 'Nominal');
  const thermalBadge = getFeasibilityBadgeText(
    physics?.thermal.thermalFeasibility ?? 'Cryogenic-Stable'
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-6">
      {/* Top Telemetry Ribbon */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-slate-800 bg-[#0B101B] rounded px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums">
          <span className="text-slate-200 font-semibold">{inputs.siteName}</span>
          <span className="text-slate-600" aria-hidden="true">/</span>
          <span className="text-slate-400">
            SIM ID: <strong className="text-slate-200">{physics?.simulationId ?? '...'}</strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">/</span>
          <span className={energyBadge.cls}>
            {energyBadge.glyph} {energyBadge.label}
          </span>
          <span className="text-slate-600" aria-hidden="true">/</span>
          <span className="text-slate-400">
            Priority: <strong className="text-slate-200">{inputs.energyStrategy.replace('_', ' ')}</strong>
          </span>
          {isLoading && <span className="text-cyan-400">Recalculating...</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form onSubmit={handleSave} className="flex items-center gap-2">
            <input
              type="text"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              placeholder="Scenario name..."
              className="w-40 sm:w-48 rounded border border-slate-700 bg-[#07090E] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!simulation}
              className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              <span>Save Scenario</span>
            </button>
          </form>

          <button
            type="button"
            onClick={handleDownloadReport}
            disabled={!simulation}
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export MD</span>
          </button>

          <button
            type="button"
            onClick={onOpenAssistant}
            className="inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Analyst</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="mb-4 rounded border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs text-cyan-200">
          {savedNotice} — View and rank it in Scenarios.
        </div>
      )}

      {error && (
        <div className="mb-4 rounded border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          Simulation Engine Error: {error}
        </div>
      )}

      {/* Main Asymmetric Split Console */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <ParameterControlPanel
          inputs={inputs}
          issues={simulation?.issues ?? []}
          onUpdate={onUpdate}
          onSelectSite={onSelectSite}
          onSetOxygenMethod={onSetOxygenMethod}
        />

        {/* Main Telemetry & Visualization Stage */}
        <div className="flex-1 min-w-0 space-y-6 w-full">
          {/* Primary KPI Matrix: Clearly Distinguishing Theoretical vs Energy-Constrained Yields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-[#0B101B] border border-slate-800 rounded p-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Excavated &amp; Max Process Mass
              </div>
              <div className="mt-2 flex items-baseline">
                <span className="font-mono text-2xl font-semibold tabular-nums text-white">
                  {physics ? physics.maxAchievableProcessMassKg.toLocaleString() : '—'}
                </span>
                <span className="ml-1.5 font-mono text-xs text-slate-400">kg proc</span>
              </div>
              <div className="mt-2 text-xs font-mono tabular-nums text-slate-400">
                Excavated {physics?.excavatedMassKg.toLocaleString() ?? '—'} kg · {inputs.allowSequentialTailingsReuse ? 'Sequential' : 'Split'}
              </div>
            </div>

            <div className="bg-[#0B101B] border border-slate-800 rounded p-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Energy-Constrained Water
              </div>
              <div className="mt-2 flex items-baseline">
                <span className="font-mono text-2xl font-semibold tabular-nums text-cyan-300">
                  {physics ? physics.achievableWaterKg.toFixed(1) : '—'}
                </span>
                <span className="ml-1.5 font-mono text-xs text-slate-400">kg H₂O</span>
              </div>
              <div className="mt-2 text-xs font-mono tabular-nums text-slate-400">
                Theoretical {physics?.theoreticalWaterKg.toFixed(1) ?? '—'} kg · Alloc{' '}
                {physics ? `${(physics.waterThrottleRatio * 100).toFixed(0)}%` : '—'}
              </div>
            </div>

            <div className="bg-[#0B101B] border border-slate-800 rounded p-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Energy-Constrained Oxygen
              </div>
              <div className="mt-2 flex items-baseline">
                <span className="font-mono text-2xl font-semibold tabular-nums text-amber-300">
                  {physics ? physics.achievableOxygenKg.toFixed(1) : '—'}
                </span>
                <span className="ml-1.5 font-mono text-xs text-slate-400">kg O₂</span>
              </div>
              <div className="mt-2 text-xs font-mono tabular-nums text-slate-400">
                Theoretical {physics?.theoreticalOxygenKg.toFixed(1) ?? '—'} kg · Alloc{' '}
                {physics ? `${(physics.oxygenThrottleRatio * 100).toFixed(0)}%` : '—'}
              </div>
            </div>

            <div className="bg-[#0B101B] border border-slate-800 rounded p-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Net Energy &amp; Feasibility Prob.
              </div>
              <div className="mt-2 flex items-baseline">
                <span
                  className={`font-mono text-2xl font-semibold tabular-nums ${
                    (physics?.energySurplusOrDeficitKwh ?? 0) >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {physics
                    ? `${physics.energySurplusOrDeficitKwh >= 0 ? '+' : ''}${physics.energySurplusOrDeficitKwh.toFixed(0)}`
                    : '—'}
                </span>
                <span className="ml-1.5 font-mono text-xs text-slate-400">kWh</span>
              </div>
              <div className="mt-2 text-xs font-mono tabular-nums text-slate-400">
                MC Feasibility {physics?.monteCarlo.feasibilityProbabilityPct ?? '—'}% · Avail{' '}
                {physics?.totalAvailableEnergyKwh.toFixed(0) ?? '—'} kWh
              </div>
            </div>
          </div>

          {/* 1D Thermal Conduction & Independent Energy Strip */}
          <div className="bg-[#0B101B] border border-slate-800 rounded p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs font-mono tabular-nums">
            <div>
              <span className="text-slate-500 block">1D Subsurface Temp</span>
              <span className="text-slate-100 text-sm font-medium">
                {physics?.thermal.estimatedSubsurfaceTempK ?? '—'} K
              </span>
              <span className={`block text-[11px] ${thermalBadge.cls}`}>
                {thermalBadge.glyph} {thermalBadge.label}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Thermal Skin Depth</span>
              <span className="text-slate-100 text-sm font-medium">
                {physics?.thermal.thermalSkinDepthM ?? '—'} m
              </span>
              <span className="block text-[11px] text-slate-500">
                α = {physics?.thermal.thermalDiffusivityM2S ?? '—'} m²/s
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Water Specific Energy</span>
              <span className="text-cyan-300 text-sm font-medium">
                {physics?.waterSpecificEnergyKwhPerKg ?? '—'} kWh/kg
              </span>
              <span className="block text-[11px] text-slate-500">
                Alloc {physics?.waterAllocatedEnergyKwh.toFixed(0) ?? '—'} kWh
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Oxygen Specific Energy</span>
              <span className="text-amber-300 text-sm font-medium">
                {physics?.oxygenSpecificEnergyKwhPerKg ?? '—'} kWh/kg
              </span>
              <span className="block text-[11px] text-slate-500">
                Alloc {physics?.oxygenAllocatedEnergyKwh.toFixed(0) ?? '—'} kWh
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Storage &amp; Bus Losses</span>
              <span className="text-slate-200 text-sm font-medium">
                {physics?.distributionLossKwh.toFixed(1) ?? '—'} kWh
              </span>
              <span className="block text-[11px] text-slate-500">
                Thermal Mgmt {physics?.thermalManagementEnergyKwh.toFixed(0) ?? '—'} kWh
              </span>
            </div>
          </div>

          {/* Interactive Scientific Charts Row */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Depth Sensitivity Dual-Line Chart */}
            <div className="xl:col-span-7 bg-[#0B101B] border border-slate-800 rounded p-5">
              <div className="mb-4">
                <h3 className="font-display text-sm font-semibold text-white">
                  Excavation Depth Sweep (Achievable Yield &amp; Energy Demand)
                </h3>
                <p className="text-xs text-slate-400">
                  Solid cyan: Achievable H₂O (kg) · Dashed amber: Achievable O₂ (kg) · Grey: Required kWh
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={physics?.depthSweep ?? []}>
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="depthM"
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      tickFormatter={(v) => `${v}m`}
                    />
                    <YAxis yAxisId="left" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#07090E',
                        borderColor: '#1E293B',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="achievableWaterKg"
                      name="Achievable H2O (kg)"
                      stroke="#22D3EE"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="achievableOxygenKg"
                      name="Achievable O2 (kg)"
                      stroke="#F59E0B"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 3 }}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="requiredEnergyKwh"
                      name="Required Energy (kWh)"
                      stroke="#94A3B8"
                      strokeWidth={1.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Independent Energy Supply, Demand & Allocated Budget */}
            <div className="xl:col-span-5 bg-[#0B101B] border border-slate-800 rounded p-5">
              <div className="mb-4">
                <h3 className="font-display text-sm font-semibold text-white">
                  Independent Energy Supply vs. Allocated Budget (kWh)
                </h3>
                <p className="text-xs text-slate-400">
                  Separates Excavation, Water, Oxygen, Thermal Mgmt &amp; Support
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={energyBreakdownData}>
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="category"
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                    />
                    <YAxis stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#07090E',
                        borderColor: '#1E293B',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                    <Bar dataKey="Solar" stackId="a" fill="#22D3EE" />
                    <Bar dataKey="Auxiliary" stackId="a" fill="#0EA5E9" />
                    <Bar dataKey="EffectiveStorage" name="Net Storage" stackId="a" fill="#0369A1" />
                    <Bar dataKey="Excavation" stackId="b" fill="#94A3B8" />
                    <Bar dataKey="WaterProcess" name="Water" stackId="b" fill="#38BDF8" />
                    <Bar dataKey="OxygenProcess" name="Oxygen" stackId="b" fill="#F59E0B" />
                    <Bar dataKey="ThermalMgmt" name="Thermal Mgmt" stackId="b" fill="#A78BFA" />
                    <Bar dataKey="Support" stackId="b" fill="#475569" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Monte Carlo Uncertainty, Sensitivity Ranking & Honest ML Validation */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Monte Carlo Uncertainty & Sensitivity */}
            <div className="xl:col-span-4 bg-[#0B101B] border border-slate-800 rounded p-5 flex flex-col justify-between space-y-4">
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
                    <span className="text-slate-500 block">H₂O Median (P05–P95)</span>
                    <span className="text-cyan-300 font-semibold">
                      {physics?.monteCarlo.waterMedianKg ?? '—'} kg
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      [{physics?.monteCarlo.waterP05Kg ?? '—'} – {physics?.monteCarlo.waterP95Kg ?? '—'}]
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">O₂ Median (P05–P95)</span>
                    <span className="text-amber-300 font-semibold">
                      {physics?.monteCarlo.oxygenMedianKg ?? '—'} kg
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      [{physics?.monteCarlo.oxygenP05Kg ?? '—'} – {physics?.monteCarlo.oxygenP95Kg ?? '—'}]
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
                      item.energySensitivityPct
                    );
                    return (
                      <div key={item.parameter} className="space-y-1">
                        <div className="flex justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-slate-300 truncate pr-2">{item.parameter}</span>
                          <span className="text-slate-400 shrink-0">
                            W:{item.waterSensitivityPct}% · O:{item.oxygenSensitivityPct}% · E:{item.energySensitivityPct}%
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

              <p className="text-[11px] text-slate-500 leading-snug">
                {physics?.monteCarlo.disclaimer}
              </p>
            </div>

            {/* Honest Out-of-Sample Experimental ML Surrogate */}
            <div className="xl:col-span-4 bg-[#0B101B] border border-slate-800 rounded p-5 flex flex-col justify-between space-y-4">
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
                          <span className="text-slate-300 font-sans font-medium">
                            {sub.targetName}
                          </span>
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

              <p className="text-[11px] text-slate-500 leading-snug">{ml?.disclaimer}</p>
            </div>

            {/* AI Optimization Recommendations */}
            <div className="xl:col-span-4 bg-[#0B101B] border border-slate-800 rounded p-5 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-sm font-semibold text-white mb-1">
                  AI Optimization Recommendations
                </h3>
                <p className="text-xs text-slate-400 mb-3">
                  Grounded in independent energy, thermal &amp; chemistry budgets
                </p>

                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {recs.map((rec) => {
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
            </div>
          </div>

          {/* Recent Simulation History */}
          {history.length > 0 && (
            <div className="bg-[#0B101B] border border-slate-800 rounded p-5">
              <div className="flex items-center gap-2 mb-3">
                <History className="h-4 w-4 text-slate-400" />
                <h3 className="font-display text-sm font-semibold text-white">
                  Recent Simulation Runs
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-4 font-medium">Run ID</th>
                      <th className="py-2 pr-4 font-medium">Site</th>
                      <th className="py-2 pr-4 font-medium">Regolith Mass</th>
                      <th className="py-2 pr-4 font-medium">Achievable H₂O</th>
                      <th className="py-2 pr-4 font-medium">Achievable O₂</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {history.map((h) => (
                      <tr key={h.simulationId} className="text-slate-300">
                        <td className="py-2 pr-4 text-slate-400">{h.simulationId}</td>
                        <td className="py-2 pr-4 font-sans text-slate-200">{h.siteName}</td>
                        <td className="py-2 pr-4">{h.excavatedMassKg.toLocaleString()} kg</td>
                        <td className="py-2 pr-4 text-cyan-300">{h.achievableWaterKg.toFixed(1)} kg</td>
                        <td className="py-2 pr-4 text-amber-300">{h.achievableOxygenKg.toFixed(1)} kg</td>
                        <td className="py-2 pr-4">{h.energyFeasibility}</td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            onClick={() => onLoadHistory(h.inputs)}
                            className="font-sans text-cyan-300 hover:text-cyan-200 underline-offset-2 hover:underline"
                          >
                            Restore
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
