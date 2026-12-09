import React from 'react';
import { SimulationInputs, ValidationIssue } from '../../types/simulation';
import { SliderNumberField } from '../ui/SliderNumberField';

interface UncertaintyBoundsSectionProps {
  inputs: SimulationInputs;
  issues: ValidationIssue[];
  onUpdate: (patch: Partial<SimulationInputs>) => void;
}

export const UncertaintyBoundsSection: React.FC<UncertaintyBoundsSectionProps> = ({
  inputs,
  issues,
  onUpdate,
}) => {
  return (
    <div className="px-4 pb-4 space-y-3.5">
      <SliderNumberField
        field="iceUncertaintyPct"
        label="Ice Concentration Spread"
        unit="±%"
        value={inputs.iceUncertaintyPct}
        min={5}
        max={80}
        step={5}
        tooltip="Relative spread applied in Monte Carlo sampling for ice heterogeneity."
        issues={issues}
        onChange={(v) => onUpdate({ iceUncertaintyPct: v })}
      />
      <SliderNumberField
        field="powerUncertaintyPct"
        label="Power Supply Spread"
        unit="±%"
        value={inputs.powerUncertaintyPct}
        min={2}
        max={35}
        step={2}
        tooltip="Solar/auxiliary power variability in Monte Carlo trials."
        issues={issues}
        onChange={(v) => onUpdate({ powerUncertaintyPct: v })}
      />
      <SliderNumberField
        field="efficiencyUncertaintyPct"
        label="Recovery Eff. Spread"
        unit="±%"
        value={inputs.efficiencyUncertaintyPct}
        min={2}
        max={30}
        step={2}
        tooltip="Thermal & reactor efficiency variability."
        issues={issues}
        onChange={(v) => onUpdate({ efficiencyUncertaintyPct: v })}
      />
    </div>
  );
};
