import React, { useId } from 'react';
import { EnergyPriorityStrategy, SimulationInputs, ValidationIssue } from '../../types/simulation';
import { SliderNumberField } from '../ui/SliderNumberField';

interface PowerPrioritySectionProps {
  inputs: SimulationInputs;
  issues: ValidationIssue[];
  onUpdate: (patch: Partial<SimulationInputs>) => void;
}

export const PowerPrioritySection: React.FC<PowerPrioritySectionProps> = ({
  inputs,
  issues,
  onUpdate,
}) => {
  const strategyId = useId();

  return (
    <div className="px-4 pb-4 space-y-3.5">
      <div className="space-y-1.5">
        <label htmlFor={strategyId} className="block text-xs font-medium text-slate-300">
          Energy Allocation Strategy
        </label>
        <select
          id={strategyId}
          value={inputs.energyStrategy}
          onChange={(e) => onUpdate({ energyStrategy: e.target.value as EnergyPriorityStrategy })}
          className="w-full rounded border border-slate-700 bg-[#07090E] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
        >
          <option value="proportional">Proportional Split (Water &amp; O2)</option>
          <option value="water_first">Priority: Water Extraction First</option>
          <option value="oxygen_first">Priority: Oxygen Production First</option>
          <option value="custom_split">Custom Energy Allocation Ratio</option>
        </select>
      </div>

      {inputs.energyStrategy === 'custom_split' && (
        <SliderNumberField
          field="customWaterEnergySharePct"
          label="Water Energy Allocation"
          unit="%"
          value={inputs.customWaterEnergySharePct}
          min={0}
          max={100}
          step={5}
          tooltip="Share of post-overhead electrical energy allocated to water extraction; remainder routes to oxygen."
          issues={issues}
          onChange={(v) => onUpdate({ customWaterEnergySharePct: v })}
        />
      )}

      <SliderNumberField
        field="solarPanelAreaM2"
        label="Solar Panel Area"
        unit="m²"
        value={inputs.solarPanelAreaM2}
        min={5}
        max={500}
        step={5}
        tooltip="Deployed photovoltaic aperture area."
        issues={issues}
        onChange={(v) => onUpdate({ solarPanelAreaM2: v })}
      />
      <SliderNumberField
        field="solarPanelEfficiencyPct"
        label="Panel Efficiency"
        unit="%"
        value={inputs.solarPanelEfficiencyPct}
        min={10}
        max={42}
        step={0.5}
        tooltip="PV cell conversion efficiency."
        issues={issues}
        onChange={(v) => onUpdate({ solarPanelEfficiencyPct: v })}
      />
      <SliderNumberField
        field="panelOrientationDeg"
        label="Off-Axis Angle"
        unit="°"
        value={inputs.panelOrientationDeg}
        min={0}
        max={75}
        step={1}
        tooltip="Cosine incidence loss angle."
        issues={issues}
        onChange={(v) => onUpdate({ panelOrientationDeg: v })}
      />
      <SliderNumberField
        field="auxiliaryPowerKw"
        label="Auxiliary / Tethered Power"
        unit="kW"
        value={inputs.auxiliaryPowerKw}
        min={0}
        max={120}
        step={1}
        tooltip="Continuous non-solar or beamed/tethered rim electrical supply."
        issues={issues}
        onChange={(v) => onUpdate({ auxiliaryPowerKw: v })}
      />
      <SliderNumberField
        field="storedEnergyKwh"
        label="Battery Storage Reserve"
        unit="kWh"
        value={inputs.storedEnergyKwh}
        min={0}
        max={5000}
        step={25}
        tooltip="Pre-charged energy storage reserve."
        issues={issues}
        onChange={(v) => onUpdate({ storedEnergyKwh: v })}
      />
      <SliderNumberField
        field="storageDistributionEffPct"
        label="Storage Distribution Eff."
        unit="%"
        value={inputs.storageDistributionEffPct}
        min={65}
        max={99}
        step={1}
        tooltip="Battery round-trip & converter efficiency."
        issues={issues}
        onChange={(v) => onUpdate({ storageDistributionEffPct: v })}
      />
    </div>
  );
};
