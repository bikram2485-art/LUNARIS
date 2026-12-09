import React, { useId, useState } from 'react';
import { Layers } from 'lucide-react';
import { PhysicsResults, SimulationInputs } from '../../types/simulation';
import { RangeSliderField } from '../ui/RangeSliderField';
import { SectionCard } from '../ui/SectionCard';
import { StatCard } from '../ui/StatCard';

interface ExcavationTabProps {
  inputs: SimulationInputs;
  physics: PhysicsResults | undefined;
  onUpdate: (patch: Partial<SimulationInputs>) => void;
}

export const ExcavationTab: React.FC<ExcavationTabProps> = ({ inputs, physics, onUpdate }) => {
  const [roverImgError, setRoverImgError] = useState(false);
  const sequentialId = useId();

  const depthScalePx = Math.min(130, Math.max(18, (inputs.excavationDepthM / 3.0) * 130));
  const widthScalePx = Math.min(260, Math.max(60, (Math.sqrt(inputs.excavationAreaM2) / 16) * 260));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <SectionCard className="lg:col-span-5 p-6 space-y-5">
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
          <RangeSliderField
            label="Excavation Area (A)"
            valueText={`${inputs.excavationAreaM2} m²`}
            value={inputs.excavationAreaM2}
            min={1}
            max={250}
            step={1}
            onChange={(val) => onUpdate({ excavationAreaM2: val })}
          />

          <RangeSliderField
            label="Excavation Depth (D)"
            valueText={`${inputs.excavationDepthM.toFixed(2)} m`}
            value={inputs.excavationDepthM}
            min={0.05}
            max={3.0}
            step={0.05}
            onChange={(val) => onUpdate({ excavationDepthM: val })}
          />

          <RangeSliderField
            label="Regolith Bulk Density (ρ)"
            valueText={`${inputs.regolithDensityKgM3} kg/m³`}
            value={inputs.regolithDensityKgM3}
            min={1200}
            max={2200}
            step={10}
            onChange={(val) => onUpdate({ regolithDensityKgM3: val })}
          />

          <RangeSliderField
            label="Water Batch Share"
            valueText={`${inputs.waterFeedstockSharePct}% H₂O / ${
              inputs.allowSequentialTailingsReuse
                ? '100% O₂ (tailings)'
                : `${100 - inputs.waterFeedstockSharePct}% O₂`
            }`}
            valueClassName="text-amber-300"
            value={inputs.waterFeedstockSharePct}
            min={0}
            max={100}
            step={5}
            onChange={(val) => onUpdate({ waterFeedstockSharePct: val })}
          />

          <label htmlFor={sequentialId} className="flex items-start gap-2 pt-1 cursor-pointer">
            <input
              id={sequentialId}
              type="checkbox"
              checked={inputs.allowSequentialTailingsReuse}
              onChange={(e) => onUpdate({ allowSequentialTailingsReuse: e.target.checked })}
              className="mt-0.5 rounded border-slate-700 bg-[#07090E] text-cyan-400"
            />
            <span className="text-[11px] text-slate-400 leading-snug">
              Sequential Tailings Mode: Feed dried regolith tailings from water extraction into
              oxygen reactor (unchecked = strict non-overlapping batches).
            </span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800 font-mono tabular-nums text-xs">
          <StatCard
            label="Excavated Mass"
            value={`${physics ? physics.excavatedMassKg.toLocaleString() : '—'} kg`}
            valueClassName="text-lg font-semibold text-white"
            className="p-2.5"
          />
          <StatCard
            label="Excavation Energy"
            value={`${physics ? physics.excavationEnergyKwh.toFixed(1) : '—'} kWh`}
            valueClassName="text-lg font-semibold text-cyan-300"
            className="p-2.5"
          />
          <StatCard
            label="Max Processable H₂O Batch"
            value={`${physics ? physics.maxProcessableWaterMassKg.toLocaleString() : '—'} kg`}
            valueClassName="text-sm text-cyan-200"
            className="p-2.5"
          />
          <StatCard
            label="Max Processable O₂ Batch"
            value={`${physics ? physics.maxProcessableOxygenMassKg.toLocaleString() : '—'} kg`}
            valueClassName="text-sm text-amber-200"
            className="p-2.5"
          />
        </div>
      </SectionCard>

      <div className="lg:col-span-7 space-y-6">
        <SectionCard className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-sm font-semibold text-white">
              Regolith Trench Cross-Section &amp; Material Consistency
            </h3>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              Vol: {physics?.excavatedVolumeM3 ?? '—'} m³
            </span>
          </div>

          <div className="bg-[#07090E] border border-slate-800 rounded p-4">
            <svg
              viewBox="0 0 420 190"
              className="w-full h-48"
              role="img"
              aria-label={`Regolith trench cross-section diagram showing ${inputs.excavationDepthM.toFixed(
                2,
              )} m depth and ${physics ? physics.excavatedMassKg.toLocaleString() : '0'} kg excavated mass`}
            >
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
        </SectionCard>

        <SectionCard className="overflow-hidden grid grid-cols-1 sm:grid-cols-12">
          <div className="sm:col-span-5 bg-[#111827]">
            {!roverImgError ? (
              <img
                src="/src/assets/images/lunar_excavation_rover_1796735940798.jpg"
                alt="Lunar rotary bucket-wheel excavator operating in regolith"
                width={1376}
                height={768}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setRoverImgError(true)}
                className="h-full w-full object-cover min-h-[150px]"
              />
            ) : (
              <div className="h-full w-full min-h-[150px] flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#0B101B] via-[#111827] to-[#07090E] text-xs font-mono text-slate-400 p-4 text-center">
                <Layers className="h-5 w-5 text-slate-400" aria-hidden="true" />
                <span>Lunar rotary bucket-wheel excavator operating in regolith</span>
              </div>
            )}
          </div>
          <div className="sm:col-span-7 p-5 flex flex-col justify-center">
            <h3 className="font-display text-sm font-semibold text-white">
              Depth Compaction &amp; Mass Conservation
            </h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Excavation depth controls both mechanical overburden drag (1 + 0.22 × D) and 1D
              diurnal thermal wave damping. Unless sequential tailings reuse is explicitly enabled,
              water and oxygen feedstock batches sum strictly to 100% of excavated regolith.
            </p>
          </div>
        </SectionCard>
      </div>
    </div>
  );
};
