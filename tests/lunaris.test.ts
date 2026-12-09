import assert from 'node:assert/strict';
import test from 'node:test';
import { rankAndAnalyzeScenarios } from '../server';
import { createInputsForSite, LUNAR_SITE_PRESETS } from '../src/data/lunarSites';
import { evaluateOxygenChemistry } from '../src/server/calculations/oxygenChemistry';
import { runPhysicsSimulation } from '../src/server/calculations/physicsEngine';
import { evaluateOneDimensionalThermalModel } from '../src/server/calculations/thermalModel';
import {
  ML_DIAGNOSTICS_SNAPSHOT,
  runMlSurrogatePrediction,
} from '../src/server/models/randomForestSurrogate';
import { validateSimulationInputs } from '../src/server/validation/validateInputs';
import { SavedScenario } from '../src/types/simulation';
import {
  computeMetricDelta,
  computeMissionRiskPct,
  computeThermalMarginK,
} from '../src/utils/scenarioComparison';

test('Unit: Excavation mass M = A * D * rho and strict batch partitioning vs sequential reuse', () => {
  const base = createInputsForSite('shackleton_rim');
  base.excavationAreaM2 = 20;
  base.excavationDepthM = 0.5;
  base.regolithDensityKgM3 = 1600;
  base.waterFeedstockSharePct = 40;
  base.allowSequentialTailingsReuse = false;

  const simStrict = runPhysicsSimulation(base, {
    includeSweeps: false,
    includeUncertainty: false,
  });

  assert.equal(simStrict.excavatedVolumeM3, 10);
  assert.equal(simStrict.excavatedMassKg, 16000);
  assert.equal(simStrict.waterFeedstockMassKg, 6400);
  assert.equal(simStrict.oxygenFeedstockMassKg, 9600);
  assert.equal(
    simStrict.waterFeedstockMassKg + simStrict.oxygenFeedstockMassKg,
    simStrict.excavatedMassKg
  );

  const simSequential = runPhysicsSimulation(
    { ...base, allowSequentialTailingsReuse: true },
    { includeSweeps: false, includeUncertainty: false }
  );
  assert.equal(simSequential.waterFeedstockMassKg, 6400);
  assert.equal(simSequential.oxygenFeedstockMassKg, 16000);
});

test('Unit: 1D thermal conduction diffusivity, skin depth damping, and separation from ice presence', () => {
  const rim = createInputsForSite('shackleton_rim');
  rim.regolithThermalConductivityWmK = 0.012;
  rim.regolithDensityKgM3 = 1650;
  rim.regolithSpecificHeatJKgK = 840;

  const shallow = evaluateOneDimensionalThermalModel({ ...rim, excavationDepthM: 0.1 });
  const deep = evaluateOneDimensionalThermalModel({ ...rim, excavationDepthM: 2.0 });

  // Physical lunar regolith synodic diurnal skin depth is ~5-15 cm (~0.084 m for k=0.012 W/mK)
  assert.ok(shallow.thermalSkinDepthM > 0.04 && shallow.thermalSkinDepthM < 0.25);
  assert.ok(deep.dampingRatio < shallow.dampingRatio, 'Deeper trench must damp diurnal wave more strongly');
  assert.ok(
    deep.estimatedSubsurfaceTempK < shallow.estimatedSubsurfaceTempK,
    'Damped diurnal peak lowers peak subsurface temperature at depth'
  );

  // Cryogenic PSR thermal stability alone must NEVER create water if iceConcentrationPct = 0
  const dryPsr = createInputsForSite('shackleton_psr');
  dryPsr.iceConcentrationPct = 0;
  const drySim = runPhysicsSimulation(dryPsr, {
    includeSweeps: false,
    includeUncertainty: false,
  });
  assert.equal(drySim.thermal.thermalFeasibility, 'Cryogenic-Stable');
  assert.equal(drySim.theoreticalWaterKg, 0);
  assert.equal(drySim.achievableWaterKg, 0);
  assert.equal(drySim.waterFeasibility, 'No Ice Assumed');
});

test('Unit: Process-specific oxygen chemistry (H2 reduction intermediate H2O + electrolysis, MRE, Carbothermal)', () => {
  const mare = createInputsForSite('mare_tranquillitatis');
  const feedKg = 10000;

  // 1. Hydrogen reduction: bounded by ilmenite, intermediate H2O vapor + downstream electrolysis
  const h2 = evaluateOxygenChemistry(
    { ...mare, oxygenMethod: 'hydrogen_reduction', oxygenProcessingTempK: 1173 },
    feedKg
  );
  assert.match(h2.diagnostics.intermediateProductLabel, /H2O Vapor/i);
  assert.ok(h2.diagnostics.intermediateProductKg > h2.theoreticalOxygenKg);
  assert.ok(h2.diagnostics.gasLoopOrDownstreamEnergyKwh > 0);
  assert.ok(h2.diagnostics.reactantMakeupRequiredKg > 0);

  // 2. MRE: direct melt electrolysis (~1873 K), zero consumable reactant makeup
  const mre = evaluateOxygenChemistry(
    {
      ...mare,
      oxygenMethod: 'molten_electrolysis',
      oxygenProcessingTempK: 1873,
      recoverableOxygenFractionPct: 22,
    },
    feedKg
  );
  assert.match(mre.diagnostics.intermediateProductLabel, /Molten Oxide/i);
  assert.equal(mre.diagnostics.reactantMakeupRequiredKg, 0);
  assert.ok(mre.theoreticalOxygenKg > h2.theoreticalOxygenKg);

  // 3. Carbothermal: CO + H2 syngas + Sabatier/electrolysis loop + carbon makeup
  const carbo = evaluateOxygenChemistry(
    {
      ...mare,
      oxygenMethod: 'carbothermal',
      oxygenProcessingTempK: 1923,
      recoverableOxygenFractionPct: 16.5,
    },
    feedKg
  );
  assert.match(carbo.diagnostics.intermediateProductLabel, /Syngas/i);
  assert.ok(carbo.diagnostics.gasLoopOrDownstreamEnergyKwh > 0);
  assert.ok(carbo.diagnostics.reactantMakeupRequiredKg > 0);
});

test('Unit & Consistency: Independent energy allocation priorities (water_first vs oxygen_first vs proportional)', () => {
  const base = createInputsForSite('shackleton_rim');
  // Force energy-limited regime with both water and oxygen demand
  const limited = {
    ...base,
    iceConcentrationPct: 4.5,
    waterFeedstockSharePct: 50,
    solarPanelAreaM2: 18,
    auxiliaryPowerKw: 2,
    storedEnergyKwh: 80,
    excavationAreaM2: 30,
    excavationDepthM: 0.6,
  };

  const waterFirst = runPhysicsSimulation(
    { ...limited, energyStrategy: 'water_first' },
    { includeSweeps: false, includeUncertainty: false }
  );
  const oxygenFirst = runPhysicsSimulation(
    { ...limited, energyStrategy: 'oxygen_first' },
    { includeSweeps: false, includeUncertainty: false }
  );
  const proportional = runPhysicsSimulation(
    { ...limited, energyStrategy: 'proportional' },
    { includeSweeps: false, includeUncertainty: false }
  );

  assert.equal(waterFirst.energyFeasibility, 'Energy-Limited');
  assert.equal(oxygenFirst.energyFeasibility, 'Energy-Limited');
  assert.notEqual(
    waterFirst.waterThrottleRatio,
    waterFirst.oxygenThrottleRatio,
    'Water and oxygen must NOT share a forced common throttle multiplier under water_first'
  );
  assert.ok(
    waterFirst.achievableWaterKg > oxygenFirst.achievableWaterKg,
    'water_first must allocate more energy and yield to water than oxygen_first'
  );
  assert.ok(
    oxygenFirst.achievableOxygenKg > waterFirst.achievableOxygenKg,
    'oxygen_first must allocate more energy and yield to oxygen than water_first'
  );
  assert.ok(
    Math.abs(proportional.waterThrottleRatio - proportional.oxygenThrottleRatio) <= 0.01,
    'proportional strategy balances remaining process budget evenly'
  );

  // Verify infeasible overhead lockout when available power < mandatory overhead
  const starved = runPhysicsSimulation(
    { ...limited, solarPanelAreaM2: 1, illuminationPct: 0, auxiliaryPowerKw: 0, storedEnergyKwh: 5 },
    { includeSweeps: false, includeUncertainty: false }
  );
  assert.equal(starved.energyFeasibility, 'Infeasible');
  assert.equal(starved.excavationFeasible, false);
  assert.equal(starved.achievableWaterKg, 0);
  assert.equal(starved.achievableOxygenKg, 0);
});

test('Consistency: Mass conservation and energy conservation invariants hold across all lunar presets', () => {
  for (const preset of LUNAR_SITE_PRESETS) {
    const inputs = createInputsForSite(preset.id);
    const sim = runPhysicsSimulation(inputs, {
      includeSweeps: false,
      includeUncertainty: true,
    });

    const maxIceMass = sim.waterFeedstockMassKg * (inputs.iceConcentrationPct / 100);
    const maxBoundO2 = sim.oxygenFeedstockMassKg * (inputs.chemicallyBoundOxygenPct / 100);

    assert.ok(
      sim.achievableWaterKg <= sim.theoreticalWaterKg + 0.05,
      `${preset.id}: achievable water must not exceed theoretical yield`
    );
    assert.ok(
      sim.theoreticalWaterKg <= maxIceMass + 0.05,
      `${preset.id}: theoretical water must not exceed ice mass in batch`
    );
    assert.ok(
      sim.achievableOxygenKg <= sim.theoreticalOxygenKg + 0.05,
      `${preset.id}: achievable oxygen must not exceed theoretical yield`
    );
    assert.ok(
      sim.theoreticalOxygenKg <= maxBoundO2 + 0.05,
      `${preset.id}: theoretical oxygen must not exceed chemically bound oxygen`
    );

    if (sim.energyFeasibility !== 'Infeasible') {
      const totalAllocated =
        sim.excavationEnergyKwh +
        sim.thermalManagementEnergyKwh +
        sim.supportEnergyKwh +
        sim.waterAllocatedEnergyKwh +
        sim.oxygenAllocatedEnergyKwh;
      assert.ok(
        totalAllocated <= sim.totalAvailableEnergyKwh + 0.2,
        `${preset.id}: allocated energy (${totalAllocated}) exceeded available (${sim.totalAvailableEnergyKwh})`
      );
    }

    // Monte Carlo statistical bounds check
    assert.equal(sim.monteCarlo.sampleCount, 150);
    assert.ok(sim.monteCarlo.waterP05Kg <= sim.monteCarlo.waterMedianKg + 0.01);
    assert.ok(sim.monteCarlo.waterMedianKg <= sim.monteCarlo.waterP95Kg + 0.01);
    assert.ok(sim.monteCarlo.oxygenP05Kg <= sim.monteCarlo.oxygenMedianKg + 0.01);
    assert.ok(sim.monteCarlo.oxygenMedianKg <= sim.monteCarlo.oxygenP95Kg + 0.01);
    assert.ok(
      sim.monteCarlo.feasibilityProbabilityPct >= 0 &&
        sim.monteCarlo.feasibilityProbabilityPct <= 100
    );
    assert.ok(sim.sensitivityRanking.length >= 6);
  }
});

test('Provenance: Shackleton PSR LCROSS 5.6 wt% reference is explicitly labeled Analogous', () => {
  const psr = LUNAR_SITE_PRESETS.find((s) => s.id === 'shackleton_psr');
  assert.ok(psr, 'shackleton_psr preset must exist');
  const iceProv = psr.provenance.find((p) => p.parameterGroup.toLowerCase().includes('ice'));
  assert.ok(iceProv);
  assert.equal(iceProv.category, 'Analogous');
  assert.match(iceProv.sourceName, /Cabeus/i);
});

test('ML Validation: Strict train/test separation, un-capped out-of-sample metrics, reproducibility, and bounds', () => {
  assert.equal(ML_DIAGNOSTICS_SNAPSHOT.trainCount, 450);
  assert.equal(ML_DIAGNOSTICS_SNAPSHOT.testCount, 150);
  assert.equal(ML_DIAGNOSTICS_SNAPSHOT.cvFolds, 5);

  // Honest out-of-sample R2 (neither artificially capped at 0.99 nor garbage)
  assert.ok(ML_DIAGNOSTICS_SNAPSHOT.waterTestMetrics.r2 > 0.5);
  assert.ok(ML_DIAGNOSTICS_SNAPSHOT.waterTestMetrics.r2 !== 0.99);
  assert.ok(ML_DIAGNOSTICS_SNAPSHOT.oxygenTestMetrics.r2 > 0.5);
  assert.ok(ML_DIAGNOSTICS_SNAPSHOT.energyTestMetrics.r2 > 0.5);
  assert.ok(ML_DIAGNOSTICS_SNAPSHOT.waterTestMetrics.mae >= 0);
  assert.ok(ML_DIAGNOSTICS_SNAPSHOT.waterTestMetrics.rmse >= ML_DIAGNOSTICS_SNAPSHOT.waterTestMetrics.mae - 0.01);

  const inputs = createInputsForSite('shackleton_rim');
  const physics = runPhysicsSimulation(inputs, { includeSweeps: false, includeUncertainty: false });

  const predA = runMlSurrogatePrediction(inputs, physics);
  const predB = runMlSurrogatePrediction(inputs, physics);

  assert.equal(predA.isSyntheticTraining, true);
  assert.equal(predA.waterModel.predictedValue, predB.waterModel.predictedValue);
  assert.equal(predA.oxygenModel.predictedValue, predB.oxygenModel.predictedValue);
  assert.equal(predA.energyModel.predictedValue, predB.energyModel.predictedValue);

  // Mass conservation clamping check
  const maxWaterBound = physics.waterFeedstockMassKg * (inputs.iceConcentrationPct / 100);
  const maxOxygenBound = physics.oxygenFeedstockMassKg * (inputs.chemicallyBoundOxygenPct / 100);
  assert.ok(predA.waterModel.predictedValue >= 0 && predA.waterModel.predictedValue <= maxWaterBound + 0.05);
  assert.ok(predA.oxygenModel.predictedValue >= 0 && predA.oxygenModel.predictedValue <= maxOxygenBound + 0.05);
});

test('Pareto Scenario Comparison & Input Validation', () => {
  const { sanitized, issues } = validateSimulationInputs({
    surfaceTempK: 5, // below valid 25 K bound
    excavationDepthM: 12, // above valid 4 m bound
  });
  assert.equal(sanitized.surfaceTempK, 25);
  assert.equal(sanitized.excavationDepthM, 4);
  assert.ok(issues.length >= 2);

  const rimInputs = createInputsForSite('shackleton_rim');
  const pRim = runPhysicsSimulation(rimInputs, { includeSweeps: false, includeUncertainty: false });

  // Dominated scenario: strictly less water & oxygen while consuming strictly more energy
  const dominatedPhysics = {
    ...pRim,
    achievableWaterKg: pRim.achievableWaterKg * 0.5,
    achievableOxygenKg: pRim.achievableOxygenKg * 0.5,
    totalRequiredEnergyKwh: pRim.totalRequiredEnergyKwh * 1.5,
  };

  const scenarios: SavedScenario[] = [
    {
      id: 'opt',
      name: 'Optimal Rim',
      notes: '',
      createdAt: new Date().toISOString(),
      inputs: rimInputs,
      physics: pRim,
      ml: runMlSurrogatePrediction(rimInputs, pRim),
      recommendations: [],
    },
    {
      id: 'dom',
      name: 'Dominated Rim',
      notes: '',
      createdAt: new Date().toISOString(),
      inputs: rimInputs,
      physics: dominatedPhysics,
      ml: runMlSurrogatePrediction(rimInputs, dominatedPhysics),
      recommendations: [],
    },
  ];

  const comparison = rankAndAnalyzeScenarios(scenarios, 'balanced_utility');
  assert.ok(comparison.paretoIds.includes('opt'));
  assert.ok(!comparison.paretoIds.includes('dom'));
  assert.equal(comparison.ranked[0].id, 'opt');
});

test('Side-by-Side Comparison: Safe delta badges, zero-baseline guard, thermal margin & mission risk', () => {
  // Higher is better (e.g. Oxygen output)
  const o2Better = computeMetricDelta(150, 100, true, 'kg');
  assert.equal(o2Better.pctText, '+50.0%');
  assert.equal(o2Better.direction, 'better');

  // Lower is better (e.g. Power demand / Mission risk)
  const powerHigher = computeMetricDelta(125, 100, false, 'kWh');
  assert.equal(powerHigher.pctText, '+25.0%');
  assert.equal(powerHigher.direction, 'worse');

  const riskLower = computeMetricDelta(10, 40, false, 'pp');
  assert.equal(riskLower.pctText, '-75.0%');
  assert.equal(riskLower.direction, 'better');

  // Zero baseline must never emit NaN or Infinity
  const zeroBoth = computeMetricDelta(0, 0, true, 'kg');
  assert.equal(zeroBoth.pctText, '0.0%');
  assert.equal(zeroBoth.direction, 'neutral');

  const zeroBaseNonZeroCand = computeMetricDelta(45, 0, true, 'kg');
  assert.equal(zeroBaseNonZeroCand.pctText, 'N/A (0 base)');
  assert.equal(zeroBaseNonZeroCand.direction, 'better');
  assert.ok(!zeroBaseNonZeroCand.pctText.includes('NaN'));
  assert.ok(!zeroBaseNonZeroCand.pctText.includes('Infinity'));

  // Non-finite input guard
  const invalid = computeMetricDelta(Number.NaN, 100, true);
  assert.equal(invalid.pctText, 'N/A');
  assert.equal(invalid.direction, 'unavailable');

  // Thermal margin & risk helpers on real simulation output
  const rimInputs = createInputsForSite('shackleton_rim');
  const pRim = runPhysicsSimulation(rimInputs, { includeSweeps: false, includeUncertainty: true });
  const scenario: SavedScenario = {
    id: 'test-rim',
    name: 'Test Rim',
    notes: '',
    createdAt: pRim.timestampIso,
    inputs: rimInputs,
    physics: pRim,
    ml: runMlSurrogatePrediction(rimInputs, pRim),
    recommendations: [],
  };

  const margin = computeThermalMarginK(scenario);
  assert.equal(margin, Number((110 - pRim.thermal.estimatedSubsurfaceTempK).toFixed(1)));
  const risk = computeMissionRiskPct(scenario);
  assert.equal(risk, Number((100 - pRim.monteCarlo.feasibilityProbabilityPct).toFixed(1)));
});

test('Input Validation Edge Cases: NaN falls back safely and flags error', () => {
  const base = createInputsForSite('shackleton_rim');
  const { sanitized, issues, hasErrors } = validateSimulationInputs({
    ...base,
    surfaceTempK: Number.NaN,
    iceConcentrationPct: Number.POSITIVE_INFINITY,
  });
  assert.equal(hasErrors, true);
  assert.equal(sanitized.surfaceTempK, 112);
  assert.equal(sanitized.iceConcentrationPct, 0.8);
  assert.ok(issues.some((i) => i.field === 'surfaceTempK' && i.severity === 'error'));
  assert.ok(issues.some((i) => i.field === 'iceConcentrationPct' && i.severity === 'error'));
});

test('Input Validation Edge Cases: negative numbers clamp to minimum bounds', () => {
  const base = createInputsForSite('shackleton_rim');
  const { sanitized, issues, hasErrors } = validateSimulationInputs({
    ...base,
    excavationDepthM: -3.5,
    solarPanelAreaM2: -20,
    iceConcentrationPct: -4,
  });
  assert.equal(hasErrors, true);
  assert.equal(sanitized.excavationDepthM, 0.05);
  assert.equal(sanitized.solarPanelAreaM2, 1);
  assert.equal(sanitized.iceConcentrationPct, 0);
  assert.ok(issues.length >= 3);
});

test('Input Validation Edge Cases: huge values clamp to maximum bounds', () => {
  const base = createInputsForSite('shackleton_rim');
  const { sanitized, issues, hasErrors } = validateSimulationInputs({
    ...base,
    surfaceTempK: 999999,
    solarPanelAreaM2: 1e7,
    storedEnergyKwh: 1e9,
  });
  assert.equal(hasErrors, true);
  assert.equal(sanitized.surfaceTempK, 410);
  assert.equal(sanitized.solarPanelAreaM2, 2000);
  assert.equal(sanitized.storedEnergyKwh, 25000);
  assert.ok(issues.length >= 3);
});

test('Input Validation Edge Cases: missing fields in empty partial payload use safe defaults and flag errors', () => {
  const { sanitized, issues, hasErrors } = validateSimulationInputs({});
  assert.equal(hasErrors, true);
  assert.equal(sanitized.siteId, 'shackleton_rim');
  assert.equal(sanitized.oxygenMethod, 'hydrogen_reduction');
  assert.equal(sanitized.energyStrategy, 'proportional');
  assert.ok(issues.length > 5);
});

test('Input Validation Edge Cases: numeric strings coerce while non-numeric strings fall back with errors', () => {
  const base = createInputsForSite('shackleton_rim');
  const numericAsString = '125' as unknown as number;
  const nonNumericString = 'invalid-temp' as unknown as number;
  const { sanitized, issues, hasErrors } = validateSimulationInputs({
    ...base,
    solarExposureHours: numericAsString,
    surfaceTempK: nonNumericString,
  });
  assert.equal(hasErrors, true);
  assert.equal(sanitized.solarExposureHours, 125);
  assert.equal(sanitized.surfaceTempK, 112);
  assert.ok(issues.some((i) => i.field === 'surfaceTempK' && i.severity === 'error'));
  assert.ok(!issues.some((i) => i.field === 'solarExposureHours'));
});
