import React, { useId } from 'react';
import { SimulationInputs, ValidationIssue } from '../../types/simulation';
import { SliderNumberField } from '../ui/SliderNumberField';

interface ExcavationBatchSectionProps {
  inputs: SimulationInputs;
  issues: ValidationIssue[];
  onUpdate: (patch: Partial<SimulationInputs>) => void;
}

export const ExcavationBatchSection: React.FC<ExcavationBatchSectionProps> = ({
  inputs,
  issues,
  onUpdate,
}) => {
  const reuseId = useId();

  return (
    <div className="px-4 pb-4 space-y-3.5">
      <SliderNumberField
        field="excavationAreaM2"
        label="Excavation Area"
        unit="m²"
        value={inputs.excavationAreaM2}
        min={1}
        max={250}
        step={1}
        tooltip="Surface trench footprint."
        issues={issues}
        onChange={(v) => onUpdate({ excavationAreaM2: v })}
      />
      <SliderNumberField
        field="excavationDepthM"
        label="Excavation Depth"
        unit="m"
        value={inputs.excavationDepthM}
        min={0.05}
        max={3.0}
        step={0.05}
        tooltip="Trench depth; feeds 1D thermal damping and compaction drag."
        issues={issues}
        onChange={(v) => onUpdate({ excavationDepthM: v })}
      />
      <SliderNumberField
        field="regolithDensityKgM3"
        label="Regolith Bulk Density"
        unit="kg/m³"
        value={inputs.regolithDensityKgM3}
        min={1200}
        max={2200}
        step={10}
        tooltip="Bulk density ρ."
        issues={issues}
        onChange={(v) => onUpdate({ regolithDensityKgM3: v })}
      />
      <SliderNumberField
        field="excavatorCapacityKgHr"
        label="Excavator Capacity"
        unit="kg/h"
        value={inputs.excavatorCapacityKgHr}
        min={50}
        max={2000}
        step={25}
        tooltip="Excavation haulage rate."
        issues={issues}
        onChange={(v) => onUpdate({ excavatorCapacityKgHr: v })}
      />
      <SliderNumberField
        field="waterFeedstockSharePct"
        label="Water vs Oxygen Batch Split"
        unit="% H2O"
        value={inputs.waterFeedstockSharePct}
        min={0}
        max={100}
        step={5}
        tooltip="Share of excavated regolith assigned to water extraction; remainder routes to oxygen."
        issues={issues}
        onChange={(v) => onUpdate({ waterFeedstockSharePct: v })}
      />

      <label htmlFor={reuseId} className="flex items-start gap-2 pt-1 cursor-pointer">
        <input
          id={reuseId}
          type="checkbox"
          checked={inputs.allowSequentialTailingsReuse}
          onChange={(e) => onUpdate({ allowSequentialTailingsReuse: e.target.checked })}
          className="mt-0.5 rounded border-slate-700 bg-[#07090E] text-cyan-400 focus:ring-cyan-400"
        />
        <span className="text-[11px] text-slate-400 leading-snug">
          Explicitly reuse dried water tailings for oxygen reactor (sequential batch mode)
        </span>
      </label>
    </div>
  );
};
