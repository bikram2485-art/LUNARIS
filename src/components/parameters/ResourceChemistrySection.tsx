import React, { useId } from 'react';
import { OXYGEN_METHOD_SPECS } from '../../data/lunarSites';
import { OxygenMethod, SimulationInputs, ValidationIssue } from '../../types/simulation';
import { SliderNumberField } from '../ui/SliderNumberField';

interface ResourceChemistrySectionProps {
  inputs: SimulationInputs;
  issues: ValidationIssue[];
  onUpdate: (patch: Partial<SimulationInputs>) => void;
  onSetOxygenMethod: (method: OxygenMethod) => void;
}

export const ResourceChemistrySection: React.FC<ResourceChemistrySectionProps> = ({
  inputs,
  issues,
  onUpdate,
  onSetOxygenMethod,
}) => {
  const methodId = useId();

  return (
    <div className="px-4 pb-4 space-y-3.5">
      <SliderNumberField
        field="iceConcentrationPct"
        label="Assumed Ice Concentration"
        unit="% wt"
        value={inputs.iceConcentrationPct}
        min={0}
        max={15}
        step={0.1}
        tooltip="Assumed water-ice mass fraction (explicitly independent of thermal stability)."
        issues={issues}
        onChange={(v) => onUpdate({ iceConcentrationPct: v })}
      />
      <SliderNumberField
        field="waterRecoveryEfficiencyPct"
        label="Water Recovery Efficiency"
        unit="%"
        value={inputs.waterRecoveryEfficiencyPct}
        min={10}
        max={95}
        step={1}
        tooltip="Vapor condensation & cold-trap efficiency."
        issues={issues}
        onChange={(v) => onUpdate({ waterRecoveryEfficiencyPct: v })}
      />
      <SliderNumberField
        field="thermalContainmentEffPct"
        label="Thermal Containment Eff."
        unit="%"
        value={inputs.thermalContainmentEffPct}
        min={20}
        max={95}
        step={1}
        tooltip="Reactor insulation efficiency."
        issues={issues}
        onChange={(v) => onUpdate({ thermalContainmentEffPct: v })}
      />

      <div className="pt-2 border-t border-slate-800/80 space-y-2">
        <label htmlFor={methodId} className="block text-xs font-medium text-slate-300">
          Oxygen Extraction Pathway
        </label>
        <select
          id={methodId}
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
          <SliderNumberField
            field="ilmeniteFractionPct"
            label="Ilmenite (FeTiO3) Fraction"
            unit="% wt"
            value={inputs.ilmeniteFractionPct}
            min={0.5}
            max={22}
            step={0.5}
            tooltip="Fe-bearing ilmenite mineral fraction bounding stoichiometric H2 reduction yield."
            issues={issues}
            onChange={(v) => onUpdate({ ilmeniteFractionPct: v })}
          />
          <SliderNumberField
            field="hydrogenRecycleEffPct"
            label="H2 Loop Recycle Eff."
            unit="%"
            value={inputs.hydrogenRecycleEffPct}
            min={85}
            max={99.8}
            step={0.2}
            tooltip="Closed-loop hydrogen recovery fraction after downstream water electrolysis."
            issues={issues}
            onChange={(v) => onUpdate({ hydrogenRecycleEffPct: v })}
          />
        </>
      )}

      {inputs.oxygenMethod === 'carbothermal' && (
        <SliderNumberField
          field="carbonRecoveryEffPct"
          label="Carbon/CH4 Loop Recovery"
          unit="%"
          value={inputs.carbonRecoveryEffPct}
          min={80}
          max={99.5}
          step={0.5}
          tooltip="Sabatier + syngas carbon retention fraction."
          issues={issues}
          onChange={(v) => onUpdate({ carbonRecoveryEffPct: v })}
        />
      )}

      <SliderNumberField
        field="recoverableOxygenFractionPct"
        label="Recoverable O2 Ceiling"
        unit="% wt"
        value={inputs.recoverableOxygenFractionPct}
        min={0.5}
        max={32}
        step={0.5}
        tooltip="Method-specific recoverable O2 ceiling out of ~42% chemically bound oxygen."
        issues={issues}
        onChange={(v) => onUpdate({ recoverableOxygenFractionPct: v })}
      />
      <SliderNumberField
        field="oxygenExtractionEfficiencyPct"
        label="O2 Extraction Efficiency"
        unit="%"
        value={inputs.oxygenExtractionEfficiencyPct}
        min={10}
        max={95}
        step={1}
        tooltip="Reactor conversion efficiency."
        issues={issues}
        onChange={(v) => onUpdate({ oxygenExtractionEfficiencyPct: v })}
      />
      <SliderNumberField
        field="oxygenProcessingTempK"
        label="O2 Reactor Temperature"
        unit="K"
        value={inputs.oxygenProcessingTempK}
        min={900}
        max={2150}
        step={25}
        tooltip="Operating reactor temperature."
        issues={issues}
        onChange={(v) => onUpdate({ oxygenProcessingTempK: v })}
      />
    </div>
  );
};
