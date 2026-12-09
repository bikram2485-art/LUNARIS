import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Info, X } from 'lucide-react';
import { LUNAR_SITE_PRESETS } from '../../data/lunarSites';
import {
  DataProvenanceCategory,
  PhysicsResults,
  RecommendationItem,
  SimulationInputs,
} from '../../types/simulation';
import { SectionCard } from '../ui/SectionCard';
import { StatusBadge } from '../ui/StatusBadge';

const GUIDE_DISMISSED_KEY = 'lunaris_dashboard_guide_dismissed_v1';

function readGuideDismissed(): boolean {
  try {
    return localStorage.getItem(GUIDE_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveGuideDismissed(value: boolean): void {
  try {
    localStorage.setItem(GUIDE_DISMISSED_KEY, value ? 'true' : 'false');
  } catch {
    // Ignore storage unavailability
  }
}

function getProvenanceBadgeStyle(category: DataProvenanceCategory): string {
  switch (category) {
    case 'Measured':
      return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300';
    case 'Derived':
      return 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300';
    case 'Analogous':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-300';
    case 'Hypothetical':
    default:
      return 'border-slate-600 bg-slate-800/70 text-slate-300';
  }
}

function describeLimitingFactor(physics: PhysicsResults): string {
  if (!physics.excavationFeasible) {
    return 'available energy is below minimum excavation and thermal-management base load';
  }
  if (physics.energySurplusOrDeficitKwh < 0) {
    return `total power demand exceeds supply by ${Math.abs(physics.energySurplusOrDeficitKwh).toFixed(0)} kWh`;
  }
  if (physics.waterThrottleRatio < 1 || physics.oxygenThrottleRatio < 1) {
    const throttled: string[] = [];
    if (physics.waterThrottleRatio < 1) {
      throttled.push(
        `water recovery throttled to ${(physics.waterThrottleRatio * 100).toFixed(0)}%`,
      );
    }
    if (physics.oxygenThrottleRatio < 1) {
      throttled.push(
        `oxygen reactor throttled to ${(physics.oxygenThrottleRatio * 100).toFixed(0)}%`,
      );
    }
    return throttled.join(' and ');
  }
  if (physics.thermal.thermalFeasibility !== 'Cryogenic-Stable') {
    return `thermal volatility state is ${physics.thermal.thermalFeasibility.toLowerCase()} at ${physics.thermal.estimatedSubsurfaceTempK} K subsurface`;
  }
  return `energy margin holds at +${physics.energySurplusOrDeficitKwh.toFixed(0)} kWh (${physics.monteCarlo.feasibilityProbabilityPct}% Monte Carlo feasibility)`;
}

function buildVerdictSentence(
  inputs: SimulationInputs,
  physics: PhysicsResults | undefined,
  recommendations: RecommendationItem[],
): string {
  if (!physics) {
    return `Initializing simulation verdict for ${inputs.siteName}…`;
  }

  const topAction = recommendations[0]?.title ?? 'Review parameter sensitivity to refine margin';
  const limiting = describeLimitingFactor(physics);
  const yields = `${physics.achievableWaterKg.toFixed(1)} kg H₂O and ${physics.achievableOxygenKg.toFixed(1)} kg O₂`;

  if (physics.energyFeasibility === 'Nominal') {
    return `Nominal feasibility at ${inputs.siteName}: recovers ${yields}, while ${limiting}; next step: ${topAction}.`;
  }
  return `${physics.energyFeasibility} profile at ${inputs.siteName}: delivers ${yields}, limited because ${limiting}; next step: ${topAction}.`;
}

interface MissionVerdictCardProps {
  inputs: SimulationInputs;
  physics: PhysicsResults | undefined;
  recommendations: RecommendationItem[];
}

export const MissionVerdictCard: React.FC<MissionVerdictCardProps> = ({
  inputs,
  physics,
  recommendations,
}) => {
  const [guideDismissed, setGuideDismissed] = useState<boolean>(() => readGuideDismissed());

  const sitePreset = useMemo(
    () => LUNAR_SITE_PRESETS.find((site) => site.id === inputs.siteId) ?? LUNAR_SITE_PRESETS[0],
    [inputs.siteId],
  );

  const verdictSentence = useMemo(
    () => buildVerdictSentence(inputs, physics, recommendations),
    [inputs, physics, recommendations],
  );

  const hasAnalogousOrHypothetical = sitePreset.provenance.some(
    (p) => p.category === 'Analogous' || p.category === 'Hypothetical',
  );

  const handleToggleGuide = (dismiss: boolean) => {
    setGuideDismissed(dismiss);
    saveGuideDismissed(dismiss);
  };

  return (
    <div className="space-y-4">
      <SectionCard className="p-4 sm:p-5 space-y-3 border-cyan-500/25">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold text-white">Mission Verdict</h3>
            {physics && (
              <StatusBadge status={physics.energyFeasibility} className="text-[11px] font-mono" />
            )}
          </div>

          <div className="flex items-center gap-2">
            {guideDismissed && (
              <button
                type="button"
                onClick={() => handleToggleGuide(false)}
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#07090E] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors"
              >
                <BookOpen className="h-3 w-3 text-cyan-400" aria-hidden="true" />
                <span>How to read this dashboard</span>
              </button>
            )}
          </div>
        </div>

        <p className="text-sm text-slate-200 leading-relaxed">{verdictSentence}</p>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80 text-[11px] font-mono">
          <span className="text-slate-400">Site Provenance:</span>
          {sitePreset.provenance.map((row) => (
            <span
              key={row.parameterGroup}
              title={`${row.parameterGroup}: ${row.category} — ${row.sourceName} (${row.measurementLocation}). ${row.confidenceNote}`}
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 ${getProvenanceBadgeStyle(row.category)}`}
            >
              <span>{row.parameterGroup.split('&')[0].trim()}:</span>
              <span className="font-semibold">{row.category}</span>
            </span>
          ))}
        </div>

        {hasAnalogousOrHypothetical && (
          <p className="flex items-start gap-1.5 text-[11px] text-slate-400 leading-snug">
            <Info className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Analogous/Hypothetical Disclosure: Non-measured site defaults (such as Apollo mineral
              analogs, LCROSS Cabeus ejecta, or unassayed rim ice) are planning inputs rather than
              local core measurements.
            </span>
          </p>
        )}
      </SectionCard>

      {!guideDismissed && (
        <SectionCard
          aria-label="How to read this dashboard"
          className="p-4 sm:p-5 bg-[#0B101B]/95 border-slate-800"
        >
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-white">
                How to Read This Dashboard
              </h3>
            </div>
            <button
              type="button"
              onClick={() => handleToggleGuide(true)}
              aria-label="Dismiss dashboard guide"
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#07090E] px-2.5 py-1 text-[11px] text-slate-300 hover:border-slate-500 hover:text-white transition-colors"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Dismiss</span>
            </button>
          </div>

          <ol className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
            <li className="rounded border border-slate-800 bg-[#07090E] p-3 space-y-1">
              <div className="font-mono text-[11px] text-cyan-300">01 · Tune Parameters</div>
              <p className="text-slate-400 leading-relaxed">
                Adjust environment, power priority, excavation batch, and regolith chemistry on the
                left panel.
              </p>
            </li>
            <li className="rounded border border-slate-800 bg-[#07090E] p-3 space-y-1">
              <div className="font-mono text-[11px] text-cyan-300">02 · Energy-Locked Yields</div>
              <p className="text-slate-400 leading-relaxed">
                Compare achievable H₂O/O₂ against theoretical potential and check net energy surplus
                or throttling.
              </p>
            </li>
            <li className="rounded border border-slate-800 bg-[#07090E] p-3 space-y-1">
              <div className="font-mono text-[11px] text-cyan-300">
                03 · Uncertainty &amp; Provenance
              </div>
              <p className="text-slate-400 leading-relaxed">
                Review Monte Carlo P05–P95 bands, OAT drivers, and Measured vs. Analogous source
                badges.
              </p>
            </li>
            <li className="rounded border border-slate-800 bg-[#07090E] p-3 space-y-1">
              <div className="font-mono text-[11px] text-cyan-300">04 · Compare &amp; Ask AI</div>
              <p className="text-slate-400 leading-relaxed">
                Save runs for Pareto scenario ranking or ask the telemetry-grounded AI Assistant for
                trade-offs.
              </p>
            </li>
          </ol>
        </SectionCard>
      )}
    </div>
  );
};
