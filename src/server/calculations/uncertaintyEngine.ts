import {
  MonteCarloSummary,
  PhysicsResults,
  SensitivityRankingItem,
  SimulationInputs,
} from '../../types/simulation';

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Box-Muller normal sample truncated at +/- 2.5 sigma
function sampleNormal(rng: () => number, mean: number, relStdPct: number, min: number, max: number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const z = Math.max(-2.5, Math.min(2.5, Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)));
  // relStdPct represents ~half-width (approx 1.65 sigma) so sigma = relStdPct / 165
  const sigma = mean * (relStdPct / 165);
  return Math.min(max, Math.max(min, mean + z * sigma));
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function stats(values: number[]) {
  if (values.length === 0) {
    return { mean: 0, median: 0, stdDev: 0, p05: 0, p95: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return {
    mean: Number(mean.toFixed(2)),
    median: Number(percentile(sorted, 0.5).toFixed(2)),
    stdDev: Number(Math.sqrt(variance).toFixed(2)),
    p05: Number(percentile(sorted, 0.05).toFixed(2)),
    p95: Number(percentile(sorted, 0.95).toFixed(2)),
  };
}

export type CorePhysicsRunner = (
  inputs: SimulationInputs,
  options?: { includeSweeps?: boolean; includeUncertainty?: boolean; simulationId?: string }
) => PhysicsResults;

export function runMonteCarloUncertainty(
  inputs: SimulationInputs,
  runCore: CorePhysicsRunner,
  sampleCount = 150
): MonteCarloSummary {
  const rng = createRng(
    Math.round(
      inputs.surfaceTempK * 13 +
        inputs.excavationDepthM * 100 +
        inputs.iceConcentrationPct * 50 +
        inputs.solarPanelAreaM2 * 7
    ) + 2026
  );

  const waterSamples: number[] = [];
  const oxygenSamples: number[] = [];
  const energySamples: number[] = [];
  let feasibleCount = 0;

  for (let i = 0; i < sampleCount; i++) {
    const perturbed: SimulationInputs = {
      ...inputs,
      iceConcentrationPct: sampleNormal(rng, inputs.iceConcentrationPct, inputs.iceUncertaintyPct, 0, 25),
      regolithDensityKgM3: sampleNormal(
        rng,
        inputs.regolithDensityKgM3,
        inputs.densityUncertaintyPct,
        1000,
        2500
      ),
      excavationDepthM: sampleNormal(rng, inputs.excavationDepthM, 8, 0.05, 4.0),
      regolithThermalConductivityWmK: sampleNormal(
        rng,
        inputs.regolithThermalConductivityWmK,
        20,
        0.002,
        0.08
      ),
      waterRecoveryEfficiencyPct: sampleNormal(
        rng,
        inputs.waterRecoveryEfficiencyPct,
        inputs.efficiencyUncertaintyPct,
        5,
        98
      ),
      oxygenExtractionEfficiencyPct: sampleNormal(
        rng,
        inputs.oxygenExtractionEfficiencyPct,
        inputs.efficiencyUncertaintyPct,
        5,
        98
      ),
      recoverableOxygenFractionPct: sampleNormal(
        rng,
        inputs.recoverableOxygenFractionPct,
        12,
        0.5,
        inputs.chemicallyBoundOxygenPct
      ),
      solarPanelAreaM2: sampleNormal(rng, inputs.solarPanelAreaM2, inputs.powerUncertaintyPct, 1, 2000),
      auxiliaryPowerKw: sampleNormal(rng, inputs.auxiliaryPowerKw, inputs.powerUncertaintyPct, 0, 500),
    };

    const sim = runCore(perturbed, { includeSweeps: false, includeUncertainty: false });
    waterSamples.push(sim.achievableWaterKg);
    oxygenSamples.push(sim.achievableOxygenKg);
    energySamples.push(sim.totalRequiredEnergyKwh);
    if (sim.energyFeasibility === 'Nominal') {
      feasibleCount += 1;
    }
  }

  const wStats = stats(waterSamples);
  const oStats = stats(oxygenSamples);
  const eStats = stats(energySamples);

  return {
    sampleCount,
    waterMeanKg: wStats.mean,
    waterMedianKg: wStats.median,
    waterStdDevKg: wStats.stdDev,
    waterP05Kg: wStats.p05,
    waterP95Kg: wStats.p95,
    oxygenMeanKg: oStats.mean,
    oxygenMedianKg: oStats.median,
    oxygenStdDevKg: oStats.stdDev,
    oxygenP05Kg: oStats.p05,
    oxygenP95Kg: oStats.p95,
    energyMeanKwh: eStats.mean,
    energyP05Kwh: eStats.p05,
    energyP95Kwh: eStats.p95,
    feasibilityProbabilityPct: Number(((feasibleCount / sampleCount) * 100).toFixed(1)),
    disclaimer:
      'Monte Carlo intervals reflect propagated uncertainty from user-configured input distributions across 150 stochastic perturbations—not statistical confidence in unmeasured lunar deposits.',
  };
}

export function runSensitivityAnalysis(
  inputs: SimulationInputs,
  baseline: PhysicsResults,
  runCore: CorePhysicsRunner
): SensitivityRankingItem[] {
  const candidates: Array<{
    parameter: string;
    makeLow: (x: SimulationInputs) => SimulationInputs;
    makeHigh: (x: SimulationInputs) => SimulationInputs;
  }> = [
    {
      parameter: 'Assumed Ice Concentration (Ci)',
      makeLow: (x) => ({ ...x, iceConcentrationPct: Math.max(0, x.iceConcentrationPct * 0.8) }),
      makeHigh: (x) => ({ ...x, iceConcentrationPct: Math.min(25, x.iceConcentrationPct * 1.2) }),
    },
    {
      parameter: 'Excavation Depth (D)',
      makeLow: (x) => ({ ...x, excavationDepthM: Math.max(0.05, x.excavationDepthM * 0.8) }),
      makeHigh: (x) => ({ ...x, excavationDepthM: Math.min(4.0, x.excavationDepthM * 1.2) }),
    },
    {
      parameter: 'Excavation Area (A)',
      makeLow: (x) => ({ ...x, excavationAreaM2: Math.max(0.5, x.excavationAreaM2 * 0.8) }),
      makeHigh: (x) => ({ ...x, excavationAreaM2: Math.min(1000, x.excavationAreaM2 * 1.2) }),
    },
    {
      parameter: 'Surface Temperature (T)',
      makeLow: (x) => ({ ...x, surfaceTempK: Math.max(25, x.surfaceTempK * 0.8) }),
      makeHigh: (x) => ({ ...x, surfaceTempK: Math.min(410, x.surfaceTempK * 1.2) }),
    },
    {
      parameter: 'Solar Panel Area (Ap)',
      makeLow: (x) => ({ ...x, solarPanelAreaM2: Math.max(1, x.solarPanelAreaM2 * 0.8) }),
      makeHigh: (x) => ({ ...x, solarPanelAreaM2: Math.min(2000, x.solarPanelAreaM2 * 1.2) }),
    },
    {
      parameter: 'Auxiliary Power Supply (kW)',
      makeLow: (x) => ({ ...x, auxiliaryPowerKw: Math.max(0, x.auxiliaryPowerKw * 0.8) }),
      makeHigh: (x) => ({ ...x, auxiliaryPowerKw: Math.min(500, x.auxiliaryPowerKw * 1.2) }),
    },
    {
      parameter: 'Recoverable O2 Fraction (Co)',
      makeLow: (x) => ({
        ...x,
        recoverableOxygenFractionPct: Math.max(0.5, x.recoverableOxygenFractionPct * 0.8),
      }),
      makeHigh: (x) => ({
        ...x,
        recoverableOxygenFractionPct: Math.min(
          x.chemicallyBoundOxygenPct,
          x.recoverableOxygenFractionPct * 1.2
        ),
      }),
    },
    {
      parameter: 'Thermal Containment Eff.',
      makeLow: (x) => ({
        ...x,
        thermalContainmentEffPct: Math.max(15, x.thermalContainmentEffPct * 0.8),
      }),
      makeHigh: (x) => ({
        ...x,
        thermalContainmentEffPct: Math.min(98, x.thermalContainmentEffPct * 1.2),
      }),
    },
  ];

  const baseW = Math.max(0.1, baseline.achievableWaterKg);
  const baseO = Math.max(0.1, baseline.achievableOxygenKg);
  const baseE = Math.max(1, baseline.totalRequiredEnergyKwh);

  const items: SensitivityRankingItem[] = candidates.map((c) => {
    const lowSim = runCore(c.makeLow(inputs), { includeSweeps: false, includeUncertainty: false });
    const highSim = runCore(c.makeHigh(inputs), { includeSweeps: false, includeUncertainty: false });

    // Elasticity (% output change over +/-20% input swing -> 40% span)
    const wSens =
      baseline.achievableWaterKg > 0.01
        ? (Math.abs(highSim.achievableWaterKg - lowSim.achievableWaterKg) / baseW) * 100
        : 0;
    const oSens =
      baseline.achievableOxygenKg > 0.01
        ? (Math.abs(highSim.achievableOxygenKg - lowSim.achievableOxygenKg) / baseO) * 100
        : 0;
    const eSens = (Math.abs(highSim.totalRequiredEnergyKwh - lowSim.totalRequiredEnergyKwh) / baseE) * 100;

    const marginLow = lowSim.energySurplusOrDeficitKwh;
    const marginHigh = highSim.energySurplusOrDeficitKwh;
    const feasImpact =
      (Math.abs(marginHigh - marginLow) / Math.max(1, baseline.totalAvailableEnergyKwh)) * 100;

    return {
      parameter: c.parameter,
      waterSensitivityPct: Number(wSens.toFixed(1)),
      oxygenSensitivityPct: Number(oSens.toFixed(1)),
      energySensitivityPct: Number(eSens.toFixed(1)),
      feasibilityImpactScore: Number(feasImpact.toFixed(1)),
    };
  });

  return items.sort(
    (a, b) =>
      b.waterSensitivityPct +
      b.oxygenSensitivityPct +
      b.energySensitivityPct -
      (a.waterSensitivityPct + a.oxygenSensitivityPct + a.energySensitivityPct)
  );
}
