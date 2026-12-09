import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { OXYGEN_METHOD_SPECS } from '../data/lunarSites';
import { SimulationInputs, SimulationResponse } from '../types/simulation';
import { RangeSliderField } from './ui/RangeSliderField';

interface ExcavationDigitalTwinProps {
  inputs: SimulationInputs;
  simulation: SimulationResponse | null;
  onUpdate: (patch: Partial<SimulationInputs>) => void;
}

export const ExcavationDigitalTwin: React.FC<ExcavationDigitalTwinProps> = ({
  inputs,
  simulation,
  onUpdate,
}) => {
  const [isRunning, setIsRunning] = useState(true);
  const [progress, setProgress] = useState(0.35); // 0..1 campaign timeline

  const physics = simulation?.physics;

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setProgress((prev) => {
        const next = prev + 0.008;
        return next > 1 ? 0 : next;
      });
    }, 60);
    return () => clearInterval(interval);
  }, [isRunning]);

  const excavatedMass = (physics?.excavatedMassKg ?? 0) * progress;
  const processedWaterMass = (physics?.maxProcessableWaterMassKg ?? 0) * progress;
  const processedOxygenMass = (physics?.maxProcessableOxygenMassKg ?? 0) * progress;
  const waterRecovered = (physics?.achievableWaterKg ?? 0) * progress;
  const oxygenProduced = (physics?.achievableOxygenKg ?? 0) * progress;
  const energyConsumed =
    ((physics?.excavationEnergyKwh ?? 0) +
      (physics?.waterAllocatedEnergyKwh ?? 0) +
      (physics?.oxygenAllocatedEnergyKwh ?? 0) +
      (physics?.supportEnergyKwh ?? 0) +
      (physics?.thermalManagementEnergyKwh ?? 0)) *
    progress;

  // Rover traverse X coordinate (40 .. 190)
  const roverX = 48 + Math.sin(progress * Math.PI * 2) * 38 + progress * 40;
  const trenchDepthPx = Math.min(48, Math.max(8, (inputs.excavationDepthM / 3.0) * 48));
  const oxMethod = OXYGEN_METHOD_SPECS[inputs.oxygenMethod];

  const isFeasible = physics?.energyFeasibility !== 'Infeasible';
  const waterActive =
    (physics?.waterFeedstockMassKg ?? 0) > 0 && (physics?.waterThrottleRatio ?? 0) > 0;
  const oxygenActive =
    (physics?.oxygenFeedstockMassKg ?? 0) > 0 && (physics?.oxygenThrottleRatio ?? 0) > 0;

  return (
    <div className="bg-[#0B101B] border border-slate-800 rounded p-6 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <p className="font-mono text-xs tracking-wider text-cyan-400">
            REAL-TIME COUPLED ISRU DIGITAL TWIN
          </p>
          <h2 className="font-display text-lg font-semibold text-white">
            Surface Excavation, Material Routing &amp; Dual-Pathway Extraction
          </h2>
          <p className="text-xs text-slate-400">
            Driven live by the backend physics engine · {inputs.siteName} (
            {inputs.energyStrategy.replace('_', ' ')})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="inline-flex items-center gap-1.5 rounded border border-cyan-400/50 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
          >
            {isRunning ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isRunning ? 'Pause' : 'Start'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              setProgress(0);
            }}
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#07090E] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Interactive Quick Controls Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#07090E] border border-slate-800 rounded p-4">
        <RangeSliderField
          label="Excavation Depth (D)"
          valueText={`${inputs.excavationDepthM.toFixed(2)} m`}
          ariaValueText={`${inputs.excavationDepthM.toFixed(2)} meters`}
          min={0.05}
          max={3.0}
          step={0.05}
          value={inputs.excavationDepthM}
          onChange={(val) => onUpdate({ excavationDepthM: val })}
        />

        <RangeSliderField
          label="Excavation Area (A)"
          valueText={`${inputs.excavationAreaM2} m²`}
          ariaValueText={`${inputs.excavationAreaM2} square meters`}
          min={1}
          max={250}
          step={1}
          value={inputs.excavationAreaM2}
          onChange={(val) => onUpdate({ excavationAreaM2: val })}
        />

        <RangeSliderField
          label="Mission Timeline Scrubber"
          valueText={`${Math.round(progress * 100)}% (${((physics?.excavationDurationHours ?? 0) * progress).toFixed(1)} h)`}
          valueClassName="text-amber-300"
          ariaValueText={`${Math.round(progress * 100)} percent complete`}
          min={0}
          max={1}
          step={0.01}
          value={progress}
          onChange={(val) => {
            setIsRunning(false);
            setProgress(val);
          }}
        />
      </div>

      {/* Animated Engineering 2D Schematic */}
      <div className="bg-[#07090E] border border-slate-800 rounded p-3 overflow-x-auto">
        <svg
          viewBox="0 0 920 340"
          className="w-full min-w-[720px] h-auto select-none"
          role="img"
          aria-label="Lunar ISRU Digital Twin live schematic"
        >
          <defs>
            <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#04060A" />
              <stop offset="100%" stopColor="#0B1220" />
            </linearGradient>
            <linearGradient id="regolithGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>

          {/* Space & Surface Backdrop */}
          <rect width="920" height="240" fill="url(#skyGrad)" />
          <rect x="0" y="240" width="920" height="100" fill="url(#regolithGrad)" />
          <line x1="0" y1="240" x2="920" y2="240" stroke="#475569" strokeWidth="1.5" />

          {/* Solar Illumination Rays (visible when illuminationPct > 0) */}
          {inputs.illuminationPct > 0 && (
            <g
              opacity={Math.max(
                0.12,
                (inputs.illuminationPct / 100) * (1 - inputs.shadingPct / 100),
              )}
            >
              <line
                x1="590"
                y1="15"
                x2="670"
                y2="95"
                stroke="#FBBF24"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <line
                x1="620"
                y1="15"
                x2="700"
                y2="95"
                stroke="#FBBF24"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <circle cx="575" cy="24" r="10" fill="#F59E0B" opacity="0.85" />
            </g>
          )}
          <text x="640" y="28" fill="#94A3B8" fontSize="10" fontFamily="monospace">
            SOLAR: {inputs.illuminationPct}% · {physics?.peakSolarPowerKw ?? 0} kW PEAK
          </text>

          {/* Solar Array Wing & Battery Bank */}
          <g transform="translate(650, 88)">
            <rect x="42" y="45" width="6" height="107" fill="#64748B" />
            <polygon
              points="0,12 90,0 90,34 0,46"
              fill="#0E7490"
              stroke="#22D3EE"
              strokeWidth="1.2"
            />
            <line x1="30" y1="8" x2="30" y2="42" stroke="#164E63" strokeWidth="1" />
            <line x1="60" y1="4" x2="60" y2="38" stroke="#164E63" strokeWidth="1" />
            <text
              x="45"
              y="65"
              textAnchor="middle"
              fill="#22D3EE"
              fontSize="10"
              fontFamily="monospace"
            >
              PV: {physics?.solarEnergyKwh.toFixed(0) ?? 0} kWh
            </text>
          </g>

          {/* Battery & Power Conditioning Unit */}
          <g transform="translate(765, 165)">
            <rect
              x="0"
              y="0"
              width="130"
              height="72"
              rx="3"
              fill="#0B101B"
              stroke="#334155"
              strokeWidth="1.2"
            />
            <text
              x="10"
              y="18"
              fill="#E2E8F0"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="bold"
            >
              POWER &amp; STORAGE
            </text>
            <text x="10" y="34" fill="#38BDF8" fontSize="9.5" fontFamily="monospace">
              Avail: {physics?.totalAvailableEnergyKwh.toFixed(0) ?? 0} kWh
            </text>
            <text x="10" y="48" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
              Aux: {inputs.auxiliaryPowerKw} kW · Bat: {inputs.storedEnergyKwh} kWh
            </text>
            <text
              x="10"
              y="62"
              fill={isFeasible ? '#34D399' : '#F87171'}
              fontSize="9.5"
              fontFamily="monospace"
            >
              {physics?.energyFeasibility ?? 'Nominal'}
            </text>
          </g>

          {/* Excavated Trench */}
          <rect
            x="40"
            y="240"
            width="175"
            height={trenchDepthPx}
            fill="#05070B"
            stroke="#22D3EE"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
          <text
            x="46"
            y={240 + trenchDepthPx + 14}
            fill="#94A3B8"
            fontSize="9.5"
            fontFamily="monospace"
          >
            TRENCH DEPTH: {inputs.excavationDepthM.toFixed(2)} m · SUBSURFACE:{' '}
            {physics?.thermal.estimatedSubsurfaceTempK ?? '—'} K
          </text>

          {/* Robotic Excavator Rover */}
          <g transform={`translate(${isFeasible ? roverX : 65}, 198)`}>
            {/* Rover body */}
            <rect
              x="0"
              y="6"
              width="52"
              height="22"
              rx="2"
              fill="#D97706"
              stroke="#FBBF24"
              strokeWidth="1"
            />
            <rect
              x="8"
              y="-4"
              width="18"
              height="10"
              fill="#1E293B"
              stroke="#64748B"
              strokeWidth="1"
            />
            {/* Wheels */}
            <circle cx="10" cy="34" r="7" fill="#0F172A" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="28" cy="34" r="7" fill="#0F172A" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="44" cy="34" r="7" fill="#0F172A" stroke="#94A3B8" strokeWidth="1.5" />
            {/* Bucket-wheel digging arm */}
            <line x1="52" y1="18" x2="72" y2="34" stroke="#94A3B8" strokeWidth="2.5" />
            <circle
              cx="74"
              cy="36"
              r="9"
              fill="#1E293B"
              stroke="#22D3EE"
              strokeWidth="1.4"
              strokeDasharray="3 2"
            />
          </g>

          {/* Regolith Transport Conveyor Line */}
          <path d="M 215 232 L 305 200" stroke="#475569" strokeWidth="4" />
          {isFeasible && isRunning && (
            <circle r="3.5" fill="#94A3B8">
              <animateMotion dur="1.4s" repeatCount="indefinite" path="M 215 232 L 305 200" />
            </circle>
          )}
          <text x="208" y="188" fill="#CBD5E1" fontSize="9.5" fontFamily="monospace">
            REGOLITH FEED: {excavatedMass.toFixed(0)} kg
          </text>

          {/* Batch Splitter Hopper */}
          <g transform="translate(300, 175)">
            <polygon
              points="0,0 70,0 56,36 14,36"
              fill="#111827"
              stroke="#64748B"
              strokeWidth="1.2"
            />
            <text
              x="35"
              y="21"
              textAnchor="middle"
              fill="#E2E8F0"
              fontSize="9.5"
              fontFamily="monospace"
            >
              SPLITTER
            </text>
          </g>

          {/* Branch A -> Water Extraction Unit */}
          <path
            d="M 355 185 L 430 120"
            stroke={waterActive ? '#06B6D4' : '#334155'}
            strokeWidth="2.5"
          />
          {waterActive && isRunning && (
            <circle r="3" fill="#22D3EE">
              <animateMotion dur="1.6s" repeatCount="indefinite" path="M 355 185 L 430 120" />
            </circle>
          )}

          <g transform="translate(430, 72)">
            <rect
              x="0"
              y="0"
              width="175"
              height="82"
              rx="3"
              fill="#0B101B"
              stroke={waterActive ? '#22D3EE' : '#334155'}
              strokeWidth="1.4"
            />
            <text
              x="10"
              y="18"
              fill="#22D3EE"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="bold"
            >
              WATER THERMAL EXTRACTOR
            </text>
            <text x="10" y="34" fill="#CBD5E1" fontSize="9.5" fontFamily="monospace">
              Feed: {processedWaterMass.toFixed(0)} kg ({inputs.waterFeedstockSharePct}%)
            </text>
            <text x="10" y="48" fill="#38BDF8" fontSize="9.5" fontFamily="monospace">
              Recovered: {waterRecovered.toFixed(2)} kg H2O
            </text>
            <text x="10" y="62" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
              Alloc: {physics?.waterAllocatedEnergyKwh.toFixed(0) ?? 0} kWh (
              {((physics?.waterThrottleRatio ?? 0) * 100).toFixed(0)}%)
            </text>
            <text x="10" y="75" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
              Status: {physics?.waterFeasibility ?? '—'}
            </text>
          </g>

          {/* Branch B -> Oxygen Reactor Unit */}
          <path
            d="M 355 202 L 430 202"
            stroke={oxygenActive ? '#F59E0B' : '#334155'}
            strokeWidth="2.5"
          />
          {oxygenActive && isRunning && (
            <circle r="3" fill="#FBBF24">
              <animateMotion dur="1.6s" repeatCount="indefinite" path="M 355 202 L 430 202" />
            </circle>
          )}

          <g transform="translate(430, 168)">
            <rect
              x="0"
              y="0"
              width="175"
              height="86"
              rx="3"
              fill="#0B101B"
              stroke={oxygenActive ? '#F59E0B' : '#334155'}
              strokeWidth="1.4"
            />
            <text
              x="10"
              y="17"
              fill="#FBBF24"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="bold"
            >
              OXYGEN REACTOR ({oxMethod.shortLabel})
            </text>
            <text x="10" y="33" fill="#CBD5E1" fontSize="9.5" fontFamily="monospace">
              Feed: {processedOxygenMass.toFixed(0)} kg @ {inputs.oxygenProcessingTempK} K
            </text>
            <text x="10" y="47" fill="#F59E0B" fontSize="9.5" fontFamily="monospace">
              Produced: {oxygenProduced.toFixed(2)} kg O2
            </text>
            <text x="10" y="61" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
              Alloc: {physics?.oxygenAllocatedEnergyKwh.toFixed(0) ?? 0} kWh (
              {((physics?.oxygenThrottleRatio ?? 0) * 100).toFixed(0)}%)
            </text>
            <text x="10" y="75" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
              Status: {physics?.oxygenFeasibility ?? '—'}
            </text>
          </g>

          {/* Power Distribution Bus Lines */}
          <path d="M 765 190 L 605 115" stroke="#0EA5E9" strokeWidth="1" strokeDasharray="3 3" />
          <path d="M 765 205 L 605 205" stroke="#F59E0B" strokeWidth="1" strokeDasharray="3 3" />
        </svg>
      </div>

      {/* Live Twin Telemetry Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono tabular-nums text-xs">
        <div className="bg-[#07090E] border border-slate-800 rounded p-3">
          <span className="text-slate-400 block">Excavated To Date</span>
          <span className="text-base font-semibold text-white">{excavatedMass.toFixed(0)} kg</span>
        </div>
        <div className="bg-[#07090E] border border-slate-800 rounded p-3">
          <span className="text-slate-400 block">Processed Mass</span>
          <span className="text-base font-semibold text-slate-200">
            {(inputs.allowSequentialTailingsReuse
              ? Math.max(processedWaterMass, processedOxygenMass)
              : processedWaterMass + processedOxygenMass
            ).toFixed(0)}{' '}
            kg
          </span>
        </div>
        <div className="bg-[#07090E] border border-slate-800 rounded p-3">
          <span className="text-slate-400 block">Water Recovered</span>
          <span className="text-base font-semibold text-cyan-300">
            {waterRecovered.toFixed(2)} kg
          </span>
        </div>
        <div className="bg-[#07090E] border border-slate-800 rounded p-3">
          <span className="text-slate-400 block">Oxygen Produced</span>
          <span className="text-base font-semibold text-amber-300">
            {oxygenProduced.toFixed(2)} kg
          </span>
        </div>
        <div className="bg-[#07090E] border border-slate-800 rounded p-3">
          <span className="text-slate-400 block">Energy Consumed</span>
          <span className="text-base font-semibold text-emerald-400">
            {energyConsumed.toFixed(0)} kWh
          </span>
        </div>
      </div>
    </div>
  );
};
