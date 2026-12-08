import { OXYGEN_METHOD_SPECS } from '../data/lunarSites';
import { SavedScenario, SimulationResponse } from '../types/simulation';

export type DeltaDirection = 'better' | 'worse' | 'neutral' | 'unavailable';

export interface MetricDelta {
  pctText: string;
  diffText: string;
  direction: DeltaDirection;
  rawDiff: number;
}

export const CRYOGENIC_STABILITY_THRESHOLD_K = 110;

/**
 * Computes thermal margin relative to the 110 K vacuum cryogenic ice-stability threshold.
 * Positive values (e.g. +66.7 K at 43.3 K) indicate cryogenic safety margin below 110 K;
 * negative values indicate thermal exceedance above 110 K.
 */
export function computeThermalMarginK(scenario: SavedScenario): number {
  const tSub = scenario.physics?.thermal?.estimatedSubsurfaceTempK;
  if (!Number.isFinite(tSub)) return 0;
  return Number((CRYOGENIC_STABILITY_THRESHOLD_K - tSub).toFixed(1));
}

/**
 * Computes stochastic mission energy-deficit risk (%) from Monte Carlo feasibility pass rate.
 * Lower risk (0% = 100% feasible trials) is better.
 */
export function computeMissionRiskPct(scenario: SavedScenario): number {
  const passPct = scenario.physics?.monteCarlo?.feasibilityProbabilityPct;
  if (!Number.isFinite(passPct)) return 100;
  return Number(Math.max(0, Math.min(100, 100 - passPct)).toFixed(1));
}

/**
 * Computes safe percentage delta vs baseline without ever returning NaN or Infinity.
 */
export function computeMetricDelta(
  candidateVal: number,
  baselineVal: number,
  higherIsBetter: boolean,
  unit = ''
): MetricDelta {
  if (!Number.isFinite(candidateVal) || !Number.isFinite(baselineVal)) {
    return {
      pctText: 'N/A',
      diffText: 'Unavailable',
      direction: 'unavailable',
      rawDiff: 0,
    };
  }

  const rawDiff = candidateVal - baselineVal;
  const diffSign = rawDiff > 0 ? '+' : '';
  const diffFormatted = `${diffSign}${rawDiff.toFixed(1)}${unit ? ` ${unit}` : ''}`;

  // Zero-baseline guard: never divide by zero
  if (Math.abs(baselineVal) < 1e-6) {
    if (Math.abs(candidateVal) < 1e-6) {
      return {
        pctText: '0.0%',
        diffText: `0.0${unit ? ` ${unit}` : ''}`,
        direction: 'neutral',
        rawDiff: 0,
      };
    }

    const improved = higherIsBetter ? candidateVal > baselineVal : candidateVal < baselineVal;
    return {
      pctText: 'N/A (0 base)',
      diffText: diffFormatted,
      direction: improved ? 'better' : 'worse',
      rawDiff,
    };
  }

  const pct = (rawDiff / Math.abs(baselineVal)) * 100;
  if (!Number.isFinite(pct)) {
    return {
      pctText: 'N/A',
      diffText: diffFormatted,
      direction: 'unavailable',
      rawDiff,
    };
  }

  if (Math.abs(pct) < 0.05) {
    return {
      pctText: '0.0%',
      diffText: `0.0${unit ? ` ${unit}` : ''}`,
      direction: 'neutral',
      rawDiff: 0,
    };
  }

  const pctSign = pct > 0 ? '+' : '';
  const isImproved = higherIsBetter ? rawDiff > 0 : rawDiff < 0;

  return {
    pctText: `${pctSign}${pct.toFixed(1)}%`,
    diffText: diffFormatted,
    direction: isImproved ? 'better' : 'worse',
    rawDiff,
  };
}

export function createPinnedRunFromSimulation(sim: SimulationResponse): SavedScenario {
  const methodLabel = OXYGEN_METHOD_SPECS[sim.inputs.oxygenMethod].shortLabel;
  return {
    id: `PIN-${sim.physics.simulationId}`,
    name: `${sim.inputs.siteName} · ${methodLabel}`,
    createdAt: sim.physics.timestampIso,
    notes: `${sim.inputs.excavationAreaM2} m² × ${sim.inputs.excavationDepthM} m · ${sim.inputs.energyStrategy}`,
    inputs: sim.inputs,
    physics: sim.physics,
    ml: sim.ml,
    recommendations: sim.recommendations,
  };
}
