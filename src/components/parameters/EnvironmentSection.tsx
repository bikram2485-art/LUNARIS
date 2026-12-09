import React from 'react';
import { SimulationInputs, ValidationIssue } from '../../types/simulation';
import { SliderNumberField } from '../ui/SliderNumberField';

interface EnvironmentSectionProps {
  inputs: SimulationInputs;
  issues: ValidationIssue[];
  onUpdate: (patch: Partial<SimulationInputs>) => void;
}

export const EnvironmentSection: React.FC<EnvironmentSectionProps> = ({
  inputs,
  issues,
  onUpdate,
}) => {
  return (
    <div className="px-4 pb-4 space-y-3.5">
      <SliderNumberField
        field="surfaceTempK"
        label="Mean Surface Temperature"
        unit="K"
        value={inputs.surfaceTempK}
        min={25}
        max={400}
        step={1}
        tooltip="Surface mean temperature feeding 1D thermal conduction and reactor ΔT."
        issues={issues}
        onChange={(v) => onUpdate({ surfaceTempK: v })}
      />
      <SliderNumberField
        field="diurnalAmplitudeK"
        label="Diurnal Swing Amplitude"
        unit="K"
        value={inputs.diurnalAmplitudeK}
        min={0}
        max={150}
        step={1}
        tooltip="Peak-to-mean diurnal thermal wave amplitude attenuated by thermal skin depth z_s."
        issues={issues}
        onChange={(v) => onUpdate({ diurnalAmplitudeK: v })}
      />
      <SliderNumberField
        field="regolithThermalConductivityWmK"
        label="Thermal Conductivity (k)"
        unit="W/mK"
        value={inputs.regolithThermalConductivityWmK}
        min={0.003}
        max={0.05}
        step={0.001}
        tooltip="Effective porous lunar regolith thermal conductivity (typically 0.006–0.020 W/m·K)."
        issues={issues}
        onChange={(v) => onUpdate({ regolithThermalConductivityWmK: v })}
      />
      <SliderNumberField
        field="illuminationPct"
        label="Solar Illumination"
        unit="%"
        value={inputs.illuminationPct}
        min={0}
        max={100}
        step={1}
        tooltip="Fraction of mission window with direct solar exposure (0% inside PSRs)."
        issues={issues}
        onChange={(v) => onUpdate({ illuminationPct: v })}
      />
      <SliderNumberField
        field="solarExposureHours"
        label="Mission Exposure Window"
        unit="h"
        value={inputs.solarExposureHours}
        min={10}
        max={708}
        step={6}
        tooltip="Total campaign operational duration in hours."
        issues={issues}
        onChange={(v) => onUpdate({ solarExposureHours: v })}
      />
      <SliderNumberField
        field="shadingPct"
        label="Terrain Shading Loss"
        unit="%"
        value={inputs.shadingPct}
        min={0}
        max={100}
        step={1}
        tooltip="Horizon/crater wall occultation reducing solar irradiance."
        issues={issues}
        onChange={(v) => onUpdate({ shadingPct: v })}
      />
    </div>
  );
};
