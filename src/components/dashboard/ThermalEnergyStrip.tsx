import React from 'react';
import { PhysicsResults } from '../../types/simulation';
import { SectionCard } from '../ui/SectionCard';
import { StatusBadge } from '../ui/StatusBadge';

interface ThermalEnergyStripProps {
  physics: PhysicsResults | undefined;
}

export const ThermalEnergyStrip: React.FC<ThermalEnergyStripProps> = ({ physics }) => {
  return (
    <SectionCard className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs font-mono tabular-nums">
      <div>
        <span className="text-slate-400 block">1D Subsurface Temp</span>
        <span className="text-slate-100 text-sm font-medium">
          {physics?.thermal.estimatedSubsurfaceTempK ?? '—'} K
        </span>
        <StatusBadge
          status={physics?.thermal.thermalFeasibility ?? 'Cryogenic-Stable'}
          className="block text-[11px]"
        />
      </div>
      <div>
        <span className="text-slate-400 block">Thermal Skin Depth</span>
        <span className="text-slate-100 text-sm font-medium">
          {physics?.thermal.thermalSkinDepthM ?? '—'} m
        </span>
        <span className="block text-[11px] text-slate-400">
          α = {physics?.thermal.thermalDiffusivityM2S ?? '—'} m²/s
        </span>
      </div>
      <div>
        <span className="text-slate-400 block">Water Specific Energy</span>
        <span className="text-cyan-300 text-sm font-medium">
          {physics?.waterSpecificEnergyKwhPerKg ?? '—'} kWh/kg
        </span>
        <span className="block text-[11px] text-slate-400">
          Alloc {physics?.waterAllocatedEnergyKwh.toFixed(0) ?? '—'} kWh
        </span>
      </div>
      <div>
        <span className="text-slate-400 block">Oxygen Specific Energy</span>
        <span className="text-amber-300 text-sm font-medium">
          {physics?.oxygenSpecificEnergyKwhPerKg ?? '—'} kWh/kg
        </span>
        <span className="block text-[11px] text-slate-400">
          Alloc {physics?.oxygenAllocatedEnergyKwh.toFixed(0) ?? '—'} kWh
        </span>
      </div>
      <div>
        <span className="text-slate-400 block">Storage &amp; Bus Losses</span>
        <span className="text-slate-200 text-sm font-medium">
          {physics?.distributionLossKwh.toFixed(1) ?? '—'} kWh
        </span>
        <span className="block text-[11px] text-slate-400">
          Thermal Mgmt {physics?.thermalManagementEnergyKwh.toFixed(0) ?? '—'} kWh
        </span>
      </div>
    </SectionCard>
  );
};
