import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Droplets, Flame, Layers, Zap } from 'lucide-react';
import { OXYGEN_METHOD_SPECS } from '../data/lunarSites';
import {
  EnergyPriorityStrategy,
  OxygenMethod,
  SimulationInputs,
  SimulationResponse,
} from '../types/simulation';
import { ExcavationDigitalTwin } from './ExcavationDigitalTwin';

interface ProcessSimulatorsProps {
  inputs: SimulationInputs;
  simulation: SimulationResponse | null;
  onUpdate: (patch: Partial<SimulationInputs>) => void;
  onSetOxygenMethod: (method: OxygenMethod) => void;
}

type SimulatorTab = 'twin' | 'excavation' | 'water' | 'oxygen' | 'power';

export const ProcessSimulators: React.FC<ProcessSimulatorsProps> = ({
  inputs,
  simulation,
  onUpdate,
  onSetOxygenMethod,
}) => {
  const [activeTab, setActiveTab] = useState<SimulatorTab>('twin');
  const [roverImgError, setRoverImgError] = useState(false);

  const physics = simulation?.physics;
  const oxSpec = OXYGEN_METHOD_SPECS[inputs.oxygenMethod];

  const tabs: Array<{ id: SimulatorTab; label: string; icon: React.ElementType }> = [
    { id: 'twin', label: 'Digital Twin', icon: Activity },
    { id: 'excavation', label: 'Excavation', icon: Layers },
    { id: 'water', label: 'Water-Ice & Thermal', icon: Droplets },
    { id: 'oxygen', label: 'Oxygen Chemistry', icon: Flame },
    { id: 'power', label: 'Power & Allocation', icon: Zap },
  ];

  const depthScalePx = Math.min(130, Math.max(18, (inputs.excavationDepthM / 3.0) * 130));
  const widthScalePx = Math.min(260, Math.max(60, (Math.sqrt(inputs.excavationAreaM2) / 16) * 260));

  const oxygenComparisonData = (Object.keys(OXYGEN_METHOD_SPECS) as OxygenMethod[]).map((key) => {
    const spec = OXYGEN_METHOD_SPECS[key];
    const feed = physics?.oxygenFeedstockMassKg ?? 0;
    const estTheoretical =
      feed * (spec.defaultRecoverablePct / 100) * (spec.defaultEfficiencyPct / 100);
    return {
      method: spec.shortLabel,
      boundOxygenPct: inputs.chemicallyBoundOxygenPct,
      recoverablePct: spec.defaultRecoverablePct,
      estimatedO2Kg: Number(estTheoretical.toFixed(1)),
    };
  });

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <p className="font-mono text-xs tracking-wider text-cyan-400 mb-2">
            COUPLED ISRU SUBSYSTEM WORKBENCH
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Digital Twin &amp; Subsystem Physics Simulators
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Inspect the live extraction digital twin, 1D thermal conduction, process-specific oxygen
            chemistry, and independent energy budgets for {inputs.siteName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0B101B] border border-slate-800 rounded">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 0: EXCAVATION DIGITAL TWIN */}
      {activeTab === 'twin' && (
        <ExcavationDigitalTwin inputs={inputs} simulation={simulation} onUpdate={onUpdate} />
      )}

      {/* TAB 1: REGOLITH EXCAVATION SIMULATOR */}
      {activeTab === 'excavation' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#0B101B] border border-slate-800 rounded p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Excavation Geometry &amp; Batch Partitioning
              </h2>
              <p className="text-xs text-slate-400 mt-1 font-mono">
                M = A × D × ρ = {inputs.excavationAreaM2} m² × {inputs.excavationDepthM} m ×{' '}
                {inputs.regolithDensityKgM3} kg/m³
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Excavation Area (A)</span>
                  <span className="font-mono tabular-nums text-cyan-300">{inputs.excavationAreaM2} m²</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={250}
                  step={1}
                  value={inputs.excavationAreaM2}
                  onChange={(e) => onUpdate({ excavationAreaM2: parseFloat(e.target.value) })}
                  className="lunaris-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Excavation Depth (D)</span>
                  <span className="font-mono tabular-nums text-cyan-300">{inputs.excavationDepthM.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={3.0}
                  step={0.05}
                  value={inputs.excavationDepthM}
                  onChange={(e) => onUpdate({ excavationDepthM: parseFloat(e.target.value) })}
                  className="lunaris-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Regolith Bulk Density (ρ)</span>
                  <span className="font-mono tabular-nums text-cyan-300">{inputs.regolithDensityKgM3} kg/m³</span>
                </div>
                <input
                  type="range"
                  min={1200}
                  max={2200}
                  step={10}
                  value={inputs.regolithDensityKgM3}
                  onChange={(e) => onUpdate({ regolithDensityKgM3: parseFloat(e.target.value) })}
                  className="lunaris-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Water Batch Share</span>
                  <span className="font-mono tabular-nums text-amber-300">
                    {inputs.waterFeedstockSharePct}% H₂O /{' '}
                    {inputs.allowSequentialTailingsReuse ? '100% O₂ (tailings)' : `${100 - inputs.waterFeedstockSharePct}% O₂`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={inputs.waterFeedstockSharePct}
                  onChange={(e) => onUpdate({ waterFeedstockSharePct: parseFloat(e.target.value) })}
                  className="lunaris-slider"
                />
              </div>

              <label className="flex items-start gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inputs.allowSequentialTailingsReuse}
                  onChange={(e) =>
                    onUpdate({ allowSequentialTailingsReuse: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-700 bg-[#07090E] text-cyan-400"
                />
                <span className="text-[11px] text-slate-400 leading-snug">
                  Sequential Tailings Mode: Feed dried regolith tailings from water extraction into
                  oxygen reactor (unchecked = strict non-overlapping batches).
                </span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800 font-mono tabular-nums text-xs">
              <div>
                <span className="text-slate-500 block">Excavated Mass</span>
                <span className="text-lg font-semibold text-white">
                  {physics ? physics.excavatedMassKg.toLocaleString() : '—'} kg
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Excavation Energy</span>
                <span className="text-lg font-semibold text-cyan-300">
                  {physics ? physics.excavationEnergyKwh.toFixed(1) : '—'} kWh
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Max Processable H₂O Batch</span>
                <span className="text-sm text-cyan-200">
                  {physics ? physics.maxProcessableWaterMassKg.toLocaleString() : '—'} kg
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Max Processable O₂ Batch</span>
                <span className="text-sm text-amber-200">
                  {physics ? physics.maxProcessableOxygenMassKg.toLocaleString() : '—'} kg
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="bg-[#0B101B] border border-slate-800 rounded p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-sm font-semibold text-white">
                  Regolith Trench Cross-Section &amp; Material Consistency
                </h3>
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  Vol: {physics?.excavatedVolumeM3 ?? '—'} m³
                </span>
              </div>

              <div className="bg-[#07090E] border border-slate-800 rounded p-4">
                <svg viewBox="0 0 420 190" className="w-full h-48">
                  <rect x="0" y="30" width="420" height="160" fill="#111827" />
                  <line x1="0" y1="30" x2="420" y2="30" stroke="#475569" strokeWidth="1.5" />
                  <text x="12" y="20" fill="#94A3B8" fontSize="10" fontFamily="monospace">
                    LUNAR SURFACE (g = 1.62 m/s²)
                  </text>
                  <line x1="0" y1="80" x2="420" y2="80" stroke="#1E293B" strokeDasharray="4 4" />
                  <line x1="0" y1="130" x2="420" y2="130" stroke="#1E293B" strokeDasharray="4 4" />

                  <rect
                    x={210 - widthScalePx / 2}
                    y="30"
                    width={widthScalePx}
                    height={depthScalePx}
                    fill="#07090E"
                    stroke="#22D3EE"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                  <text
                    x="210"
                    y={30 + Math.max(16, depthScalePx / 2)}
                    textAnchor="middle"
                    fill="#22D3EE"
                    fontSize="11"
                    fontFamily="monospace"
                  >
                    {physics ? `${physics.excavatedMassKg.toLocaleString()} kg` : ''}
                  </text>
                </svg>
              </div>
            </div>

            <div className="bg-[#0B101B] border border-slate-800 rounded overflow-hidden grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5 bg-[#111827]">
                {!roverImgError ? (
                  <img
                    src="/src/assets/images/lunar_excavation_rover_1796735940798.jpg"
                    alt="Lunar rotary bucket-wheel excavator operating in regolith"
                    referrerPolicy="no-referrer"
                    onError={() => setRoverImgError(true)}
                    className="h-full w-full object-cover min-h-[150px]"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-xs font-mono text-slate-500 p-4">
                    Excavation Rover Hardware
                  </div>
                )}
              </div>
              <div className="sm:col-span-7 p-5 flex flex-col justify-center">
                <h4 className="font-display text-sm font-semibold text-white">
                  Depth Compaction &amp; Mass Conservation
                </h4>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  Excavation depth controls both mechanical overburden drag (1 + 0.22 × D) and 1D
                  diurnal thermal wave damping. Unless sequential tailings reuse is explicitly
                  enabled, water and oxygen feedstock batches sum strictly to 100% of excavated
                  regolith.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: WATER-ICE YIELD & 1D THERMAL CONDUCTION */}
      {activeTab === 'water' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#0B101B] border border-slate-800 rounded p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                1D Thermal Conduction &amp; Water-Ice Stability
              </h2>
              <p className="text-xs text-slate-400 mt-1 font-mono">
                α = k / (ρ·c_p) · z_s = √(α·P / π)
              </p>
            </div>

            <div className="space-y-3.5">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Assumed Ice Concentration (Ci)</span>
                  <span className="font-mono tabular-nums text-cyan-300">{inputs.iceConcentrationPct}% wt</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={15}
                  step={0.1}
                  value={inputs.iceConcentrationPct}
                  onChange={(e) => onUpdate({ iceConcentrationPct: parseFloat(e.target.value) })}
                  className="lunaris-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Mean Surface Temp (T)</span>
                  <span className="font-mono tabular-nums text-cyan-300">{inputs.surfaceTempK} K</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={380}
                  step={1}
                  value={inputs.surfaceTempK}
                  onChange={(e) => onUpdate({ surfaceTempK: parseFloat(e.target.value) })}
                  className="lunaris-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Thermal Conductivity (k)</span>
                  <span className="font-mono tabular-nums text-cyan-300">
                    {inputs.regolithThermalConductivityWmK} W/m·K
                  </span>
                </div>
                <input
                  type="range"
                  min={0.003}
                  max={0.05}
                  step={0.001}
                  value={inputs.regolithThermalConductivityWmK}
                  onChange={(e) =>
                    onUpdate({ regolithThermalConductivityWmK: parseFloat(e.target.value) })
                  }
                  className="lunaris-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Water Recovery Efficiency (ηw)</span>
                  <span className="font-mono tabular-nums text-cyan-300">{inputs.waterRecoveryEfficiencyPct}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={95}
                  step={1}
                  value={inputs.waterRecoveryEfficiencyPct}
                  onChange={(e) => onUpdate({ waterRecoveryEfficiencyPct: parseFloat(e.target.value) })}
                  className="lunaris-slider"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800 font-mono tabular-nums text-xs">
              <div>
                <span className="text-slate-500 block">Subsurface Temp (1D)</span>
                <span className="text-lg font-semibold text-white">
                  {physics?.thermal.estimatedSubsurfaceTempK ?? '—'} K
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Diurnal Skin Depth</span>
                <span className="text-lg font-semibold text-cyan-300">
                  {physics?.thermal.thermalSkinDepthM ?? '—'} m
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Achievable Water</span>
                <span className="text-sm font-semibold text-cyan-300">
                  {physics ? `${physics.achievableWaterKg.toFixed(2)} kg` : '—'} (Theor.{' '}
                  {physics ? `${physics.theoreticalWaterKg.toFixed(2)} kg` : '—'})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">MC P05–P95 Interval</span>
                <span className="text-sm text-slate-200">
                  {physics
                    ? `${physics.monteCarlo.waterP05Kg}–${physics.monteCarlo.waterP95Kg} kg`
                    : '—'}
                </span>
              </div>
            </div>

            <div className="rounded border border-slate-800 bg-[#07090E] p-3 text-xs text-slate-400 space-y-1.5">
              <div className="font-semibold text-slate-200">
                Thermal Assessment: {physics?.thermal.thermalFeasibility}
              </div>
              <p className="leading-relaxed">{physics?.thermal.explanation}</p>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-500">
                {(physics?.thermal.limitations ?? []).map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#0B101B] border border-slate-800 rounded p-6">
            <h3 className="font-display text-sm font-semibold text-white mb-1">
              Temperature Influence on 1D Thermal Ice Stability &amp; Achievable Recovery
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Thermal stability models persistence only; ice presence must be measured or explicitly assumed
            </p>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={physics?.temperatureSweep ?? []}>
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="tempK"
                    stroke="#64748B"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    tickFormatter={(v) => `${v}K`}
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
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="stabilityFactorPct"
                    name="Ice Stability Retention (%)"
                    stroke="#38BDF8"
                    fill="#38BDF8"
                    fillOpacity={0.18}
                  />
                  <Area
                    yAxisId="right"
                    type="monotone"
                    dataKey="achievableWaterKg"
                    name="Achievable Water (kg)"
                    stroke="#22D3EE"
                    fill="#22D3EE"
                    fillOpacity={0.12}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PROCESS-SPECIFIC OXYGEN CHEMISTRY */}
      {activeTab === 'oxygen' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#0B101B] border border-slate-800 rounded p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Process-Specific Oxygen Chemistry
              </h2>
              <p className="text-xs text-slate-400 mt-1 font-mono">
                {oxSpec.chemicalFormula}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {(Object.keys(OXYGEN_METHOD_SPECS) as OxygenMethod[]).map((method) => {
                const spec = OXYGEN_METHOD_SPECS[method];
                const active = inputs.oxygenMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => onSetOxygenMethod(method)}
                    className={`text-left rounded border p-3 transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/10'
                        : 'border-slate-800 bg-[#07090E] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">{spec.label}</span>
                      <span className="font-mono text-[11px] text-amber-300">
                        {spec.defaultTempK} K
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{spec.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 pt-2">
              {inputs.oxygenMethod === 'hydrogen_reduction' && (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Ilmenite (FeTiO₃) Fraction</span>
                    <span className="font-mono tabular-nums text-amber-300">
                      {inputs.ilmeniteFractionPct}% wt
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={22}
                    step={0.5}
                    value={inputs.ilmeniteFractionPct}
                    onChange={(e) => onUpdate({ ilmeniteFractionPct: parseFloat(e.target.value) })}
                    className="lunaris-slider"
                  />
                </div>
              )}

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Effective Recoverable O₂ Fraction</span>
                  <span className="font-mono tabular-nums text-amber-300">
                    {physics?.oxygenChemistry.effectiveRecoverableFractionPct ?? inputs.recoverableOxygenFractionPct}% wt
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={32}
                  step={0.5}
                  value={inputs.recoverableOxygenFractionPct}
                  onChange={(e) =>
                    onUpdate({ recoverableOxygenFractionPct: parseFloat(e.target.value) })
                  }
                  className="lunaris-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Extraction Efficiency (ηo)</span>
                  <span className="font-mono tabular-nums text-amber-300">
                    {inputs.oxygenExtractionEfficiencyPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={95}
                  step={1}
                  value={inputs.oxygenExtractionEfficiencyPct}
                  onChange={(e) =>
                    onUpdate({ oxygenExtractionEfficiencyPct: parseFloat(e.target.value) })
                  }
                  className="lunaris-slider"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800 font-mono tabular-nums text-xs">
              <div>
                <span className="text-slate-500 block">Achievable O₂</span>
                <span className="text-lg font-semibold text-amber-300">
                  {physics ? physics.achievableOxygenKg.toFixed(2) : '—'} kg
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Intermediate Product</span>
                <span className="text-sm text-slate-200">
                  {physics?.oxygenChemistry.intermediateProductKg ?? '—'} kg
                </span>
                <span className="block text-[10px] text-slate-500">
                  {physics?.oxygenChemistry.intermediateProductLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="bg-[#0B101B] border border-slate-800 rounded p-6">
              <div className="mb-4">
                <h3 className="font-display text-sm font-semibold text-white">
                  Chemically Bound Oxygen vs. Pathway Recoverable Mass
                </h3>
                <p className="text-xs text-slate-400">
                  Bound oxygen (~{inputs.chemicallyBoundOxygenPct}% wt) is strictly separated from
                  process-recoverable yields.
                </p>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={oxygenComparisonData}>
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                    <XAxis dataKey="method" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <YAxis stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#07090E',
                        borderColor: '#1E293B',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="boundOxygenPct" name="Bound O2 (% wt)" fill="#334155" />
                    <Bar dataKey="recoverablePct" name="Recoverable Co (% wt)" fill="#F59E0B" />
                    <Bar dataKey="estimatedO2Kg" name="Theoretical O2 (kg)" fill="#22D3EE" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {physics && (
              <div className="bg-[#0B101B] border border-slate-800 rounded p-5 space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
                  <div className="bg-[#07090E] border border-slate-800 rounded p-3">
                    <span className="text-slate-500 block">Sensible / Melt Heat</span>
                    <span className="text-sm font-semibold text-white">
                      {physics.oxygenChemistry.sensibleThermalEnergyKwh} kWh
                    </span>
                  </div>
                  <div className="bg-[#07090E] border border-slate-800 rounded p-3">
                    <span className="text-slate-500 block">Primary Reactor</span>
                    <span className="text-sm font-semibold text-amber-300">
                      {physics.oxygenChemistry.reactionOrElectrolysisEnergyKwh} kWh
                    </span>
                  </div>
                  <div className="bg-[#07090E] border border-slate-800 rounded p-3">
                    <span className="text-slate-500 block">Downstream H₂O Electrolysis / Loop</span>
                    <span className="text-sm font-semibold text-cyan-300">
                      {physics.oxygenChemistry.gasLoopOrDownstreamEnergyKwh} kWh
                    </span>
                  </div>
                  <div className="bg-[#07090E] border border-slate-800 rounded p-3">
                    <span className="text-slate-500 block">Reactant Makeup Loss</span>
                    <span className="text-sm font-semibold text-slate-200">
                      {physics.oxygenChemistry.reactantMakeupRequiredKg} kg
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="font-semibold text-slate-200 mb-1">Expected Products</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-400">
                      {physics.oxygenChemistry.expectedProducts.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-200 mb-1">
                      Operational Constraints ({oxSpec.reference})
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-400">
                      {physics.oxygenChemistry.operationalConstraints.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: INDEPENDENT POWER & ENERGY ALLOCATION */}
      {activeTab === 'power' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#0B101B] border border-slate-800 rounded p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Independent Power &amp; Strategy Allocation
              </h2>
              <p className="text-xs text-slate-400 mt-1 font-mono">
                Total Req = Excav + Water + Oxygen + Thermal Mgmt + Support
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Energy Allocation Strategy
                </label>
                <select
                  value={inputs.energyStrategy}
                  onChange={(e) =>
                    onUpdate({ energyStrategy: e.target.value as EnergyPriorityStrategy })
                  }
                  className="w-full rounded border border-slate-700 bg-[#07090E] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                >
                  <option value="proportional">Proportional Split</option>
                  <option value="water_first">Water Extraction First</option>
                  <option value="oxygen_first">Oxygen Production First</option>
                  <option value="custom_split">Custom Process Split</option>
                </select>
              </div>

              {inputs.energyStrategy === 'custom_split' && (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Water Budget Share</span>
                    <span className="font-mono tabular-nums text-cyan-300">
                      {inputs.customWaterEnergySharePct}% H₂O / {100 - inputs.customWaterEnergySharePct}% O₂
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={inputs.customWaterEnergySharePct}
                    onChange={(e) =>
                      onUpdate({ customWaterEnergySharePct: parseFloat(e.target.value) })
                    }
                    className="lunaris-slider"
                  />
                </div>
              )}

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Solar Panel Area (Ap)</span>
                  <span className="font-mono tabular-nums text-cyan-300">{inputs.solarPanelAreaM2} m²</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={500}
                  step={5}
                  value={inputs.solarPanelAreaM2}
                  onChange={(e) => onUpdate({ solarPanelAreaM2: parseFloat(e.target.value) })}
                  className="lunaris-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Auxiliary Power Supply</span>
                  <span className="font-mono tabular-nums text-cyan-300">{inputs.auxiliaryPowerKw} kW</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={120}
                  step={1}
                  value={inputs.auxiliaryPowerKw}
                  onChange={(e) => onUpdate({ auxiliaryPowerKw: parseFloat(e.target.value) })}
                  className="lunaris-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Battery Storage Reserve</span>
                  <span className="font-mono tabular-nums text-cyan-300">{inputs.storedEnergyKwh} kWh</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5000}
                  step={25}
                  value={inputs.storedEnergyKwh}
                  onChange={(e) => onUpdate({ storedEnergyKwh: parseFloat(e.target.value) })}
                  className="lunaris-slider"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#0B101B] border border-slate-800 rounded p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Independent Subsystem Budgets &amp; Achievable Throttling
                </h3>
                <p className="text-xs text-slate-400">
                  Water and oxygen receive independent energy limits based on your selected priority.
                </p>
              </div>
              <span
                className={`font-mono text-sm font-semibold ${
                  physics?.energyFeasibility === 'Nominal'
                    ? 'text-emerald-400'
                    : physics?.energyFeasibility === 'Energy-Limited'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {physics?.energyFeasibility ?? '—'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 font-mono tabular-nums text-xs">
              <div className="bg-[#07090E] border border-slate-800 rounded p-3.5">
                <span className="text-slate-500 block">Total Available (Net)</span>
                <span className="text-base font-semibold text-emerald-400">
                  {physics?.totalAvailableEnergyKwh.toFixed(1) ?? '—'} kWh
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Loss: -{physics?.distributionLossKwh.toFixed(1) ?? '0'} kWh
                </span>
              </div>
              <div className="bg-[#07090E] border border-slate-800 rounded p-3.5">
                <span className="text-slate-500 block">Total Required</span>
                <span className="text-base font-semibold text-white">
                  {physics?.totalRequiredEnergyKwh.toFixed(1) ?? '—'} kWh
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Overhead: {physics ? (physics.excavationEnergyKwh + physics.supportEnergyKwh + physics.thermalManagementEnergyKwh).toFixed(0) : '0'} kWh
                </span>
              </div>
              <div className="bg-[#07090E] border border-slate-800 rounded p-3.5">
                <span className="text-slate-500 block">Water Alloc / Req</span>
                <span className="text-base font-semibold text-cyan-300">
                  {physics?.waterAllocatedEnergyKwh.toFixed(0) ?? '—'} /{' '}
                  {physics?.waterThermalEnergyKwh.toFixed(0) ?? '—'} kWh
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Cap: {physics ? `${(physics.waterThrottleRatio * 100).toFixed(0)}%` : '—'}
                </span>
              </div>
              <div className="bg-[#07090E] border border-slate-800 rounded p-3.5">
                <span className="text-slate-500 block">Oxygen Alloc / Req</span>
                <span className="text-base font-semibold text-amber-300">
                  {physics?.oxygenAllocatedEnergyKwh.toFixed(0) ?? '—'} /{' '}
                  {physics?.oxygenProcessingEnergyKwh.toFixed(0) ?? '—'} kWh
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Cap: {physics ? `${(physics.oxygenThrottleRatio * 100).toFixed(0)}%` : '—'}
                </span>
              </div>
              <div className="bg-[#07090E] border border-slate-800 rounded p-3.5">
                <span className="text-slate-500 block">Max Processable H₂O Batch</span>
                <span className="text-base font-semibold text-cyan-200">
                  {physics?.maxProcessableWaterMassKg.toLocaleString() ?? '—'} kg
                </span>
              </div>
              <div className="bg-[#07090E] border border-slate-800 rounded p-3.5">
                <span className="text-slate-500 block">Max Processable O₂ Batch</span>
                <span className="text-base font-semibold text-amber-200">
                  {physics?.maxProcessableOxygenMassKg.toLocaleString() ?? '—'} kg
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
