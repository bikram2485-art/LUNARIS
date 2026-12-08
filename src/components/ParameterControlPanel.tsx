import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Info, RotateCcw } from 'lucide-react';
import { LUNAR_SITE_PRESETS, OXYGEN_METHOD_SPECS } from '../data/lunarSites';
import {
  EnergyPriorityStrategy,
  OxygenMethod,
  SimulationInputs,
  ValidationIssue,
} from '../types/simulation';

interface ParameterControlPanelProps {
  inputs: SimulationInputs;
  issues: ValidationIssue[];
  onUpdate: (patch: Partial<SimulationInputs>) => void;
  onSelectSite: (siteId: string) => void;
  onSetOxygenMethod: (method: OxygenMethod) => void;
}

interface SliderControlProps {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  tooltip: string;
  onChange: (val: number) => void;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  unit,
  value,
  min,
  max,
  step,
  tooltip,
  onChange,
}) => {
  const [showTip, setShowTip] = useState(false);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <label className="text-xs font-medium text-slate-300 truncate">{label}</label>
          <button
            type="button"
            onClick={() => setShowTip((p) => !p)}
            onMouseEnter={() => setShowTip(true)}
            onMouseLeave={() => setShowTip(false)}
            aria-label={`Info about ${label}`}
            className="text-slate-500 hover:text-cyan-300 shrink-0 focus-visible:outline-none"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={(e) => {
              const num = parseFloat(e.target.value);
              if (!Number.isNaN(num)) onChange(num);
            }}
            className="w-20 rounded border border-slate-700 bg-[#07090E] px-2 py-0.5 text-right font-mono text-xs tabular-nums text-slate-100 focus:border-cyan-400 focus:outline-none"
          />
          <span className="font-mono text-[11px] text-slate-500 w-12 text-right">{unit}</span>
        </div>
      </div>

      {showTip && (
        <p className="text-[11px] text-slate-400 bg-[#07090E] border border-slate-800 rounded px-2.5 py-1.5 leading-snug">
          {tooltip}
        </p>
      )}

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="lunaris-slider"
      />
    </div>
  );
};

export const ParameterControlPanel: React.FC<ParameterControlPanelProps> = ({
  inputs,
  issues,
  onUpdate,
  onSelectSite,
  onSetOxygenMethod,
}) => {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    environment: true,
    power: true,
    excavation: true,
    resources: true,
    uncertainty: false,
  });

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <aside className="w-full lg:w-[355px] shrink-0 bg-[#0B101B] border border-slate-800 rounded flex flex-col">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800">
        <div>
          <h2 className="font-display text-sm font-semibold text-white">
            Environmental &amp; ISRU Parameters
          </h2>
          <p className="text-[11px] text-slate-400">Live physics &amp; stochastic inputs</p>
        </div>
        <button
          type="button"
          onClick={() => onSelectSite(inputs.siteId)}
          title="Reset to selected site defaults"
          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset</span>
        </button>
      </div>

      {/* Site Selector */}
      <div className="p-4 border-b border-slate-800 space-y-2">
        <label className="block text-xs font-medium text-slate-300">
          Target Lunar Site Preset
        </label>
        <select
          value={inputs.siteId}
          onChange={(e) => onSelectSite(e.target.value)}
          className="w-full rounded border border-slate-700 bg-[#07090E] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
        >
          {LUNAR_SITE_PRESETS.map((site) => (
            <option key={site.id} value={site.id}>
              {site.name} ({site.dataStatusSummary})
            </option>
          ))}
        </select>
        {inputs.siteId === 'custom_site' && (
          <input
            type="text"
            value={inputs.siteName}
            onChange={(e) => onUpdate({ siteName: e.target.value })}
            placeholder="Custom site label"
            className="w-full rounded border border-slate-700 bg-[#07090E] px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
          />
        )}
      </div>

      {/* Validation Warnings */}
      {issues.length > 0 && (
        <div className="px-4 py-2.5 border-b border-slate-800 bg-amber-500/10 space-y-1">
          {issues.map((issue, idx) => (
            <p
              key={`${issue.field}-${idx}`}
              className={`text-[11px] leading-snug ${
                issue.severity === 'error' ? 'text-rose-300' : 'text-amber-300'
              }`}
            >
              {issue.severity === 'error' ? '✖ ' : '▲ '}
              {issue.message}
            </p>
          ))}
        </div>
      )}

      <div className="divide-y divide-slate-800/80">
        {/* Group 1: Surface Environment & 1D Thermal Conduction */}
        <div>
          <button
            type="button"
            onClick={() => toggleGroup('environment')}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800/30 transition-colors"
          >
            <span>01. Surface &amp; 1D Thermal Conduction</span>
            {openGroups.environment ? (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {openGroups.environment && (
            <div className="px-4 pb-4 space-y-3.5">
              <SliderControl
                label="Mean Surface Temperature"
                unit="K"
                value={inputs.surfaceTempK}
                min={25}
                max={400}
                step={1}
                tooltip="Surface mean temperature feeding 1D thermal conduction and reactor ΔT."
                onChange={(v) => onUpdate({ surfaceTempK: v })}
              />
              <SliderControl
                label="Diurnal Swing Amplitude"
                unit="K"
                value={inputs.diurnalAmplitudeK}
                min={0}
                max={150}
                step={1}
                tooltip="Peak-to-mean diurnal thermal wave amplitude attenuated by thermal skin depth z_s."
                onChange={(v) => onUpdate({ diurnalAmplitudeK: v })}
              />
              <SliderControl
                label="Thermal Conductivity (k)"
                unit="W/mK"
                value={inputs.regolithThermalConductivityWmK}
                min={0.003}
                max={0.05}
                step={0.001}
                tooltip="Effective porous lunar regolith thermal conductivity (typically 0.006–0.020 W/m·K)."
                onChange={(v) => onUpdate({ regolithThermalConductivityWmK: v })}
              />
              <SliderControl
                label="Solar Illumination"
                unit="%"
                value={inputs.illuminationPct}
                min={0}
                max={100}
                step={1}
                tooltip="Fraction of mission window with direct solar exposure (0% inside PSRs)."
                onChange={(v) => onUpdate({ illuminationPct: v })}
              />
              <SliderControl
                label="Mission Exposure Window"
                unit="h"
                value={inputs.solarExposureHours}
                min={10}
                max={708}
                step={6}
                tooltip="Total campaign operational duration in hours."
                onChange={(v) => onUpdate({ solarExposureHours: v })}
              />
              <SliderControl
                label="Terrain Shading Loss"
                unit="%"
                value={inputs.shadingPct}
                min={0}
                max={100}
                step={1}
                tooltip="Horizon/crater wall occultation reducing solar irradiance."
                onChange={(v) => onUpdate({ shadingPct: v })}
              />
            </div>
          )}
        </div>

        {/* Group 2: Power, Storage & Independent Allocation Priority */}
        <div>
          <button
            type="button"
            onClick={() => toggleGroup('power')}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800/30 transition-colors"
          >
            <span>02. Power &amp; Energy Priority</span>
            {openGroups.power ? (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {openGroups.power && (
            <div className="px-4 pb-4 space-y-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Energy Allocation Strategy
                </label>
                <select
                  value={inputs.energyStrategy}
                  onChange={(e) =>
                    onUpdate({ energyStrategy: e.target.value as EnergyPriorityStrategy })
                  }
                  className="w-full rounded border border-slate-700 bg-[#07090E] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                >
                  <option value="proportional">Proportional Split (Water &amp; O2)</option>
                  <option value="water_first">Priority: Water Extraction First</option>
                  <option value="oxygen_first">Priority: Oxygen Production First</option>
                  <option value="custom_split">Custom Energy Allocation Ratio</option>
                </select>
              </div>

              {inputs.energyStrategy === 'custom_split' && (
                <SliderControl
                  label="Water Energy Allocation"
                  unit="%"
                  value={inputs.customWaterEnergySharePct}
                  min={0}
                  max={100}
                  step={5}
                  tooltip="Share of post-overhead electrical energy allocated to water extraction; remainder routes to oxygen."
                  onChange={(v) => onUpdate({ customWaterEnergySharePct: v })}
                />
              )}

              <SliderControl
                label="Solar Panel Area"
                unit="m²"
                value={inputs.solarPanelAreaM2}
                min={5}
                max={500}
                step={5}
                tooltip="Deployed photovoltaic aperture area."
                onChange={(v) => onUpdate({ solarPanelAreaM2: v })}
              />
              <SliderControl
                label="Panel Efficiency"
                unit="%"
                value={inputs.solarPanelEfficiencyPct}
                min={10}
                max={42}
                step={0.5}
                tooltip="PV cell conversion efficiency."
                onChange={(v) => onUpdate({ solarPanelEfficiencyPct: v })}
              />
              <SliderControl
                label="Off-Axis Angle"
                unit="°"
                value={inputs.panelOrientationDeg}
                min={0}
                max={75}
                step={1}
                tooltip="Cosine incidence loss angle."
                onChange={(v) => onUpdate({ panelOrientationDeg: v })}
              />
              <SliderControl
                label="Auxiliary / Tethered Power"
                unit="kW"
                value={inputs.auxiliaryPowerKw}
                min={0}
                max={120}
                step={1}
                tooltip="Continuous non-solar or beamed/tethered rim electrical supply."
                onChange={(v) => onUpdate({ auxiliaryPowerKw: v })}
              />
              <SliderControl
                label="Battery Storage Reserve"
                unit="kWh"
                value={inputs.storedEnergyKwh}
                min={0}
                max={5000}
                step={25}
                tooltip="Pre-charged energy storage reserve."
                onChange={(v) => onUpdate({ storedEnergyKwh: v })}
              />
              <SliderControl
                label="Storage Distribution Eff."
                unit="%"
                value={inputs.storageDistributionEffPct}
                min={65}
                max={99}
                step={1}
                tooltip="Battery round-trip & converter efficiency."
                onChange={(v) => onUpdate({ storageDistributionEffPct: v })}
              />
            </div>
          )}
        </div>

        {/* Group 3: Excavation & Material Batches */}
        <div>
          <button
            type="button"
            onClick={() => toggleGroup('excavation')}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800/30 transition-colors"
          >
            <span>03. Excavation &amp; Batch Partition</span>
            {openGroups.excavation ? (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {openGroups.excavation && (
            <div className="px-4 pb-4 space-y-3.5">
              <SliderControl
                label="Excavation Area"
                unit="m²"
                value={inputs.excavationAreaM2}
                min={1}
                max={250}
                step={1}
                tooltip="Surface trench footprint."
                onChange={(v) => onUpdate({ excavationAreaM2: v })}
              />
              <SliderControl
                label="Excavation Depth"
                unit="m"
                value={inputs.excavationDepthM}
                min={0.05}
                max={3.0}
                step={0.05}
                tooltip="Trench depth; feeds 1D thermal damping and compaction drag."
                onChange={(v) => onUpdate({ excavationDepthM: v })}
              />
              <SliderControl
                label="Regolith Bulk Density"
                unit="kg/m³"
                value={inputs.regolithDensityKgM3}
                min={1200}
                max={2200}
                step={10}
                tooltip="Bulk density ρ."
                onChange={(v) => onUpdate({ regolithDensityKgM3: v })}
              />
              <SliderControl
                label="Excavator Capacity"
                unit="kg/h"
                value={inputs.excavatorCapacityKgHr}
                min={50}
                max={2000}
                step={25}
                tooltip="Excavation haulage rate."
                onChange={(v) => onUpdate({ excavatorCapacityKgHr: v })}
              />
              <SliderControl
                label="Water vs Oxygen Batch Split"
                unit="% H2O"
                value={inputs.waterFeedstockSharePct}
                min={0}
                max={100}
                step={5}
                tooltip="Share of excavated regolith assigned to water extraction; remainder routes to oxygen."
                onChange={(v) => onUpdate({ waterFeedstockSharePct: v })}
              />

              <label className="flex items-start gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inputs.allowSequentialTailingsReuse}
                  onChange={(e) =>
                    onUpdate({ allowSequentialTailingsReuse: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-700 bg-[#07090E] text-cyan-400 focus:ring-cyan-400"
                />
                <span className="text-[11px] text-slate-400 leading-snug">
                  Explicitly reuse dried water tailings for oxygen reactor (sequential batch mode)
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Group 4: Resource Processing & Chemistry */}
        <div>
          <button
            type="button"
            onClick={() => toggleGroup('resources')}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800/30 transition-colors"
          >
            <span>04. Water-Ice &amp; Oxygen Chemistry</span>
            {openGroups.resources ? (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {openGroups.resources && (
            <div className="px-4 pb-4 space-y-3.5">
              <SliderControl
                label="Assumed Ice Concentration"
                unit="% wt"
                value={inputs.iceConcentrationPct}
                min={0}
                max={15}
                step={0.1}
                tooltip="Assumed water-ice mass fraction (explicitly independent of thermal stability)."
                onChange={(v) => onUpdate({ iceConcentrationPct: v })}
              />
              <SliderControl
                label="Water Recovery Efficiency"
                unit="%"
                value={inputs.waterRecoveryEfficiencyPct}
                min={10}
                max={95}
                step={1}
                tooltip="Vapor condensation & cold-trap efficiency."
                onChange={(v) => onUpdate({ waterRecoveryEfficiencyPct: v })}
              />
              <SliderControl
                label="Thermal Containment Eff."
                unit="%"
                value={inputs.thermalContainmentEffPct}
                min={20}
                max={95}
                step={1}
                tooltip="Reactor insulation efficiency."
                onChange={(v) => onUpdate({ thermalContainmentEffPct: v })}
              />

              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <label className="block text-xs font-medium text-slate-300">
                  Oxygen Extraction Pathway
                </label>
                <select
                  value={inputs.oxygenMethod}
                  onChange={(e) => onSetOxygenMethod(e.target.value as OxygenMethod)}
                  className="w-full rounded border border-slate-700 bg-[#07090E] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                >
                  {(Object.keys(OXYGEN_METHOD_SPECS) as OxygenMethod[]).map((methodKey) => (
                    <option key={methodKey} value={methodKey}>
                      {OXYGEN_METHOD_SPECS[methodKey].shortLabel}
                    </option>
                  ))}
                </select>
              </div>

              {inputs.oxygenMethod === 'hydrogen_reduction' && (
                <>
                  <SliderControl
                    label="Ilmenite (FeTiO3) Fraction"
                    unit="% wt"
                    value={inputs.ilmeniteFractionPct}
                    min={0.5}
                    max={22}
                    step={0.5}
                    tooltip="Fe-bearing ilmenite mineral fraction bounding stoichiometric H2 reduction yield."
                    onChange={(v) => onUpdate({ ilmeniteFractionPct: v })}
                  />
                  <SliderControl
                    label="H2 Loop Recycle Eff."
                    unit="%"
                    value={inputs.hydrogenRecycleEffPct}
                    min={85}
                    max={99.8}
                    step={0.2}
                    tooltip="Closed-loop hydrogen recovery fraction after downstream water electrolysis."
                    onChange={(v) => onUpdate({ hydrogenRecycleEffPct: v })}
                  />
                </>
              )}

              {inputs.oxygenMethod === 'carbothermal' && (
                <SliderControl
                  label="Carbon/CH4 Loop Recovery"
                  unit="%"
                  value={inputs.carbonRecoveryEffPct}
                  min={80}
                  max={99.5}
                  step={0.5}
                  tooltip="Sabatier + syngas carbon retention fraction."
                  onChange={(v) => onUpdate({ carbonRecoveryEffPct: v })}
                />
              )}

              <SliderControl
                label="Recoverable O2 Ceiling"
                unit="% wt"
                value={inputs.recoverableOxygenFractionPct}
                min={0.5}
                max={32}
                step={0.5}
                tooltip="Method-specific recoverable O2 ceiling out of ~42% chemically bound oxygen."
                onChange={(v) => onUpdate({ recoverableOxygenFractionPct: v })}
              />
              <SliderControl
                label="O2 Extraction Efficiency"
                unit="%"
                value={inputs.oxygenExtractionEfficiencyPct}
                min={10}
                max={95}
                step={1}
                tooltip="Reactor conversion efficiency."
                onChange={(v) => onUpdate({ oxygenExtractionEfficiencyPct: v })}
              />
              <SliderControl
                label="O2 Reactor Temperature"
                unit="K"
                value={inputs.oxygenProcessingTempK}
                min={900}
                max={2150}
                step={25}
                tooltip="Operating reactor temperature."
                onChange={(v) => onUpdate({ oxygenProcessingTempK: v })}
              />
            </div>
          )}
        </div>

        {/* Group 5: Monte Carlo Uncertainty Config */}
        <div>
          <button
            type="button"
            onClick={() => toggleGroup('uncertainty')}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800/30 transition-colors"
          >
            <span>05. Stochastic Uncertainty Bounds</span>
            {openGroups.uncertainty ? (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {openGroups.uncertainty && (
            <div className="px-4 pb-4 space-y-3.5">
              <SliderControl
                label="Ice Concentration Spread"
                unit="±%"
                value={inputs.iceUncertaintyPct}
                min={5}
                max={80}
                step={5}
                tooltip="Relative spread applied in Monte Carlo sampling for ice heterogeneity."
                onChange={(v) => onUpdate({ iceUncertaintyPct: v })}
              />
              <SliderControl
                label="Power Supply Spread"
                unit="±%"
                value={inputs.powerUncertaintyPct}
                min={2}
                max={35}
                step={2}
                tooltip="Solar/auxiliary power variability in Monte Carlo trials."
                onChange={(v) => onUpdate({ powerUncertaintyPct: v })}
              />
              <SliderControl
                label="Recovery Eff. Spread"
                unit="±%"
                value={inputs.efficiencyUncertaintyPct}
                min={2}
                max={30}
                step={2}
                tooltip="Thermal & reactor efficiency variability."
                onChange={(v) => onUpdate({ efficiencyUncertaintyPct: v })}
              />
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
