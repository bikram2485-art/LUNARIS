import { createInputsForSite } from '../../data/lunarSites';
import { MlPredictionResults, MlSubModelMetrics, SimulationInputs } from '../../types/simulation';
import { runPhysicsSimulation } from '../calculations/physicsEngine';

interface TreeNode {
  featureIndex?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
  value?: number;
}

const FEATURE_NAMES = [
  'Surface Temp (K)',
  'Illumination (%)',
  'Excavation Area (m²)',
  'Excavation Depth (m)',
  'Regolith Density (kg/m³)',
  'Excavated Mass (kg)',
  'Ice Concentration (%)',
  'Recoverable O2 (%)',
  'Available Energy (kWh)',
  'Water Recovery Eff. (%)',
  'O2 Extraction Eff. (%)',
  'Oxygen Method Code',
  'Water Feedstock Share (%)',
];

function encodeOxygenMethod(method: SimulationInputs['oxygenMethod']): number {
  if (method === 'hydrogen_reduction') return 0;
  if (method === 'molten_electrolysis') return 1;
  return 2;
}

function computeAvailableEnergyApprox(inputs: SimulationInputs): number {
  const effIrr =
    1.361 *
    Math.max(0.05, Math.cos((inputs.panelOrientationDeg * Math.PI) / 180)) *
    Math.max(0, 1 - inputs.shadingPct / 100);
  const peakSolarKw =
    effIrr * inputs.solarPanelAreaM2 * (inputs.solarPanelEfficiencyPct / 100);
  const solarKwh = peakSolarKw * inputs.solarExposureHours * (inputs.illuminationPct / 100);
  const auxKwh = inputs.auxiliaryPowerKw * inputs.solarExposureHours;
  const effStorage = inputs.storedEnergyKwh * (inputs.storageDistributionEffPct / 100);
  return Math.max(0, (solarKwh + auxKwh) * 0.97 + effStorage);
}

export function extractMlFeatures(inputs: SimulationInputs): number[] {
  const excavatedMassKg =
    inputs.excavationAreaM2 * inputs.excavationDepthM * inputs.regolithDensityKgM3;
  return [
    inputs.surfaceTempK,
    inputs.illuminationPct,
    inputs.excavationAreaM2,
    inputs.excavationDepthM,
    inputs.regolithDensityKgM3,
    excavatedMassKg,
    inputs.iceConcentrationPct,
    inputs.recoverableOxygenFractionPct,
    computeAvailableEnergyApprox(inputs),
    inputs.waterRecoveryEfficiencyPct,
    inputs.oxygenExtractionEfficiencyPct,
    encodeOxygenMethod(inputs.oxygenMethod),
    inputs.waterFeedstockSharePct,
  ];
}

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function buildCartTree(
  X: number[][],
  y: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  rng: () => number,
  importanceAccum: number[]
): TreeNode {
  if (depth >= maxDepth || indices.length <= minSamplesLeaf * 2) {
    return { value: mean(indices.map((i) => y[i])) };
  }

  const numFeatures = X[0].length;
  const featureIndices = Array.from({ length: numFeatures }, (_, i) => i);
  // mtry = 6 random candidate features per split across 13 inputs
  const candidateFeatures = featureIndices.sort(() => rng() - 0.5).slice(0, 6);

  let bestFeature = -1;
  let bestThreshold = 0;
  let bestScore = Infinity;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  const parentValues = indices.map((i) => y[i]);
  const parentMean = mean(parentValues);
  const parentVariance = parentValues.reduce((acc, v) => acc + (v - parentMean) ** 2, 0);

  for (const f of candidateFeatures) {
    const values = indices.map((i) => X[i][f]).sort((a, b) => a - b);
    for (let q = 1; q <= 11; q++) {
      const idx = Math.floor((q / 12) * values.length);
      const threshold = values[idx];
      const leftIdx: number[] = [];
      const rightIdx: number[] = [];

      for (const i of indices) {
        if (X[i][f] <= threshold) leftIdx.push(i);
        else rightIdx.push(i);
      }

      if (leftIdx.length < minSamplesLeaf || rightIdx.length < minSamplesLeaf) continue;

      const leftY = leftIdx.map((i) => y[i]);
      const rightY = rightIdx.map((i) => y[i]);
      const leftMean = mean(leftY);
      const rightMean = mean(rightY);

      const sse =
        leftY.reduce((a, v) => a + (v - leftMean) ** 2, 0) +
        rightY.reduce((a, v) => a + (v - rightMean) ** 2, 0);

      if (sse < bestScore) {
        bestScore = sse;
        bestFeature = f;
        bestThreshold = threshold;
        bestLeft = leftIdx;
        bestRight = rightIdx;
      }
    }
  }

  if (bestFeature === -1 || bestScore >= parentVariance) {
    return { value: parentMean };
  }

  importanceAccum[bestFeature] += Math.max(0, parentVariance - bestScore);

  return {
    featureIndex: bestFeature,
    threshold: bestThreshold,
    left: buildCartTree(X, y, bestLeft, depth + 1, maxDepth, minSamplesLeaf, rng, importanceAccum),
    right: buildCartTree(
      X,
      y,
      bestRight,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      rng,
      importanceAccum
    ),
  };
}

function predictTree(node: TreeNode, x: number[]): number {
  if (node.value !== undefined) return node.value;
  if (x[node.featureIndex!] <= node.threshold!) {
    return predictTree(node.left!, x);
  }
  return predictTree(node.right!, x);
}

class RandomForestRegressor {
  private trees: TreeNode[] = [];
  public importances: number[] = new Array(FEATURE_NAMES.length).fill(0);

  train(X: number[][], y: number[], numTrees = 24, seed = 42) {
    const rng = createSeededRng(seed);
    this.trees = [];
    this.importances = new Array(FEATURE_NAMES.length).fill(0);
    const n = X.length;

    for (let t = 0; t < numTrees; t++) {
      const bootIdx: number[] = [];
      for (let i = 0; i < n; i++) {
        bootIdx.push(Math.floor(rng() * n));
      }
      const tree = buildCartTree(X, y, bootIdx, 0, 8, 2, rng, this.importances);
      this.trees.push(tree);
    }
  }

  predict(x: number[]): number {
    if (this.trees.length === 0) return 0;
    const sum = this.trees.reduce((acc, tree) => acc + predictTree(tree, x), 0);
    return sum / this.trees.length;
  }
}

// Honest un-capped out-of-sample R^2, MAE, and RMSE
function evaluateMetrics(actual: number[], predicted: number[]) {
  const n = Math.max(1, actual.length);
  const m = mean(actual);
  const sst = actual.reduce((a, v) => a + (v - m) ** 2, 0);
  const sse = actual.reduce((a, v, idx) => a + (v - predicted[idx]) ** 2, 0);
  const mae = actual.reduce((a, v, idx) => a + Math.abs(v - predicted[idx]), 0) / n;
  const rmse = Math.sqrt(sse / n);
  const r2 = sst > 1e-9 ? 1 - sse / sst : 0;
  return {
    r2: Number(r2.toFixed(3)),
    mae: Number(mae.toFixed(2)),
    rmse: Number(rmse.toFixed(2)),
  };
}

function crossValidateR2(
  X: number[][],
  y: number[],
  folds: number,
  seed: number
): number {
  const n = X.length;
  const foldSize = Math.floor(n / folds);
  const r2Scores: number[] = [];

  for (let f = 0; f < folds; f++) {
    const valStart = f * foldSize;
    const valEnd = f === folds - 1 ? n : (f + 1) * foldSize;

    const foldTrainX: number[][] = [];
    const foldTrainY: number[] = [];
    const foldValX: number[][] = [];
    const foldValY: number[] = [];

    for (let i = 0; i < n; i++) {
      if (i >= valStart && i < valEnd) {
        foldValX.push(X[i]);
        foldValY.push(y[i]);
      } else {
        foldTrainX.push(X[i]);
        foldTrainY.push(y[i]);
      }
    }

    const rf = new RandomForestRegressor();
    rf.train(foldTrainX, foldTrainY, 16, seed + f * 31);
    const preds = foldValX.map((x) => rf.predict(x));
    r2Scores.push(evaluateMetrics(foldValY, preds).r2);
  }

  return Number(mean(r2Scores).toFixed(3));
}

// Generate strictly separated Train (450) and Out-of-Sample Test (150) synthetic datasets
const TRAIN_COUNT = 450;
const TEST_COUNT = 150;
const TOTAL_SYNTHETIC_SAMPLES = TRAIN_COUNT + TEST_COUNT;
const CV_FOLDS = 5;

const rng = createSeededRng(20261208);
const baseTemplate = createInputsForSite('shackleton_rim');
const methods: SimulationInputs['oxygenMethod'][] = [
  'hydrogen_reduction',
  'molten_electrolysis',
  'carbothermal',
];

const allX: number[][] = [];
const allWaterY: number[] = [];
const allOxygenY: number[] = [];
const allEnergyY: number[] = [];
const allFeasY: number[] = [];

for (let i = 0; i < TOTAL_SYNTHETIC_SAMPLES; i++) {
  const method = methods[Math.floor(rng() * methods.length)];
  const sampleInputs: SimulationInputs = {
    ...baseTemplate,
    surfaceTempK: 35 + rng() * 260,
    illuminationPct: rng() * 100,
    solarPanelAreaM2: 15 + rng() * 220,
    excavationAreaM2: 5 + rng() * 80,
    excavationDepthM: 0.1 + rng() * 2.4,
    regolithDensityKgM3: 1350 + rng() * 650,
    iceConcentrationPct: rng() * 9.0,
    waterFeedstockSharePct: 10 + rng() * 80,
    waterRecoveryEfficiencyPct: 35 + rng() * 55,
    oxygenMethod: method,
    recoverableOxygenFractionPct:
      method === 'hydrogen_reduction' ? 1.5 + rng() * 3.5 : 8 + rng() * 18,
    oxygenExtractionEfficiencyPct: 35 + rng() * 55,
    oxygenProcessingTempK: method === 'hydrogen_reduction' ? 1173 : 1873,
    auxiliaryPowerKw: rng() * 55,
    storedEnergyKwh: rng() * 1800,
  };

  const sim = runPhysicsSimulation(sampleInputs, {
    includeSweeps: false,
    includeUncertainty: false,
  });

  // Synthetic observational noise perturbation (±4.5%)
  const nW = 1 + (rng() - 0.5) * 0.09;
  const nO = 1 + (rng() - 0.5) * 0.09;
  const nE = 1 + (rng() - 0.5) * 0.07;

  allX.push(extractMlFeatures(sampleInputs));
  allWaterY.push(Math.max(0, sim.achievableWaterKg * nW));
  allOxygenY.push(Math.max(0, sim.achievableOxygenKg * nO));
  allEnergyY.push(Math.max(0, sim.totalRequiredEnergyKwh * nE));
  allFeasY.push(sim.energyThrottleRatio);
}

// Strict non-overlapping split (zero data leakage)
const trainX = allX.slice(0, TRAIN_COUNT);
const trainWaterY = allWaterY.slice(0, TRAIN_COUNT);
const trainOxygenY = allOxygenY.slice(0, TRAIN_COUNT);
const trainEnergyY = allEnergyY.slice(0, TRAIN_COUNT);
const trainFeasY = allFeasY.slice(0, TRAIN_COUNT);

const testX = allX.slice(TRAIN_COUNT);
const testWaterY = allWaterY.slice(TRAIN_COUNT);
const testOxygenY = allOxygenY.slice(TRAIN_COUNT);
const testEnergyY = allEnergyY.slice(TRAIN_COUNT);

// Train separate dedicated forests
const waterForest = new RandomForestRegressor();
const oxygenForest = new RandomForestRegressor();
const energyForest = new RandomForestRegressor();
const feasibilityForest = new RandomForestRegressor();

waterForest.train(trainX, trainWaterY, 28, 101);
oxygenForest.train(trainX, trainOxygenY, 28, 202);
energyForest.train(trainX, trainEnergyY, 28, 303);
feasibilityForest.train(trainX, trainFeasY, 20, 404);

// Out-of-sample test evaluation
const waterTestMetrics = evaluateMetrics(
  testWaterY,
  testX.map((x) => waterForest.predict(x))
);
const oxygenTestMetrics = evaluateMetrics(
  testOxygenY,
  testX.map((x) => oxygenForest.predict(x))
);
const energyTestMetrics = evaluateMetrics(
  testEnergyY,
  testX.map((x) => energyForest.predict(x))
);

// 5-Fold Cross-Validation R2 on training split
const waterCvR2 = crossValidateR2(trainX, trainWaterY, CV_FOLDS, 501);
const oxygenCvR2 = crossValidateR2(trainX, trainOxygenY, CV_FOLDS, 601);
const energyCvR2 = crossValidateR2(trainX, trainEnergyY, CV_FOLDS, 701);

const totalWImp = waterForest.importances.reduce((a, b) => a + b, 0) || 1;
const totalOImp = oxygenForest.importances.reduce((a, b) => a + b, 0) || 1;

const featureImportances = FEATURE_NAMES.map((feature, i) => {
  const wPct = (waterForest.importances[i] / totalWImp) * 100;
  const oPct = (oxygenForest.importances[i] / totalOImp) * 100;
  return {
    feature,
    waterImportancePct: Number(wPct.toFixed(1)),
    oxygenImportancePct: Number(oPct.toFixed(1)),
    importancePct: Number(((wPct + oPct) / 2).toFixed(1)),
  };
}).sort((a, b) => b.importancePct - a.importancePct);

export const ML_DIAGNOSTICS_SNAPSHOT = {
  trainCount: TRAIN_COUNT,
  testCount: TEST_COUNT,
  cvFolds: CV_FOLDS,
  waterTestMetrics,
  oxygenTestMetrics,
  energyTestMetrics,
  waterCvR2,
  oxygenCvR2,
  energyCvR2,
  featureImportances,
};

export function runMlSurrogatePrediction(
  inputs: SimulationInputs,
  physicsBaseline?: {
    achievableWaterKg: number;
    achievableOxygenKg: number;
    totalRequiredEnergyKwh: number;
    waterFeedstockMassKg: number;
    oxygenFeedstockMassKg: number;
  }
): MlPredictionResults {
  const x = extractMlFeatures(inputs);

  // Physical upper-bound enforcement
  const massKg =
    inputs.excavationAreaM2 * inputs.excavationDepthM * inputs.regolithDensityKgM3;
  const waterFeedKg =
    physicsBaseline?.waterFeedstockMassKg ?? massKg * (inputs.waterFeedstockSharePct / 100);
  const oxygenFeedKg =
    physicsBaseline?.oxygenFeedstockMassKg ??
    (inputs.allowSequentialTailingsReuse
      ? massKg
      : massKg * (1 - inputs.waterFeedstockSharePct / 100));

  const maxPhysicalWaterKg = waterFeedKg * (inputs.iceConcentrationPct / 100);
  const maxPhysicalOxygenKg = oxygenFeedKg * (inputs.chemicallyBoundOxygenPct / 100);

  const rawWater = waterForest.predict(x);
  const rawOxygen = oxygenForest.predict(x);
  const rawEnergy = energyForest.predict(x);

  const clampedWater = Math.max(0, Math.min(maxPhysicalWaterKg, rawWater));
  const clampedOxygen = Math.max(0, Math.min(maxPhysicalOxygenKg, rawOxygen));
  const clampedEnergy = Math.max(0, rawEnergy);

  const baseW = physicsBaseline?.achievableWaterKg ?? 0;
  const baseO = physicsBaseline?.achievableOxygenKg ?? 0;
  const baseE = physicsBaseline?.totalRequiredEnergyKwh ?? 0;

  const waterModel: MlSubModelMetrics = {
    targetName: 'Water-Ice Extraction Yield',
    unit: 'kg H2O',
    predictedValue: Number(clampedWater.toFixed(2)),
    physicsBaselineValue: Number(baseW.toFixed(2)),
    testR2: waterTestMetrics.r2,
    testMae: waterTestMetrics.mae,
    testRmse: waterTestMetrics.rmse,
    cvMeanR2: waterCvR2,
    residualDelta: Number((clampedWater - baseW).toFixed(2)),
    physicalBoundClamped: Math.abs(clampedWater - rawWater) > 0.01,
  };

  const oxygenModel: MlSubModelMetrics = {
    targetName: 'Oxygen Production Yield',
    unit: 'kg O2',
    predictedValue: Number(clampedOxygen.toFixed(2)),
    physicsBaselineValue: Number(baseO.toFixed(2)),
    testR2: oxygenTestMetrics.r2,
    testMae: oxygenTestMetrics.mae,
    testRmse: oxygenTestMetrics.rmse,
    cvMeanR2: oxygenCvR2,
    residualDelta: Number((clampedOxygen - baseO).toFixed(2)),
    physicalBoundClamped: Math.abs(clampedOxygen - rawOxygen) > 0.01,
  };

  const energyModel: MlSubModelMetrics = {
    targetName: 'Total Energy Demand',
    unit: 'kWh',
    predictedValue: Number(clampedEnergy.toFixed(1)),
    physicsBaselineValue: Number(baseE.toFixed(1)),
    testR2: energyTestMetrics.r2,
    testMae: energyTestMetrics.mae,
    testRmse: energyTestMetrics.rmse,
    cvMeanR2: energyCvR2,
    residualDelta: Number((clampedEnergy - baseE).toFixed(1)),
    physicalBoundClamped: rawEnergy < 0,
  };

  const predictedFeasibilityScore = Math.max(
    0,
    Math.min(1, Number(feasibilityForest.predict(x).toFixed(2)))
  );

  return {
    modelType: 'Experimental Random Forest Surrogate (3×28 CART Trees, 13 Features)',
    isSyntheticTraining: true,
    trainingSampleCount: TRAIN_COUNT,
    testSampleCount: TEST_COUNT,
    cvFolds: CV_FOLDS,
    featureCount: FEATURE_NAMES.length,
    waterModel,
    oxygenModel,
    energyModel,
    rSquaredWater: waterTestMetrics.r2,
    rSquaredEnergy: energyTestMetrics.r2,
    predictedTotalYieldKg: Number((clampedWater + clampedOxygen).toFixed(2)),
    predictedRequiredEnergyKwh: energyModel.predictedValue,
    predictedFeasibilityScore,
    featureImportances,
    disclaimer:
      'Experimental surrogate trained on 450 synthetic physics-derived samples and evaluated on 150 held-out synthetic test samples (5-fold CV). Not calibrated against empirical lunar flight telemetry; physics equations remain primary.',
    limitations: [
      'Trained on synthetic samples generated by perturbing the LUNARIS physics kernel—cannot discover physical phenomena absent from the underlying equations.',
      'Extrapolation outside sampled parameter bounds may produce larger residuals; physical upper-bound clamping prevents mass conservation violations.',
      'Separate models are maintained for Water, Oxygen, and Energy because their governing mechanisms differ substantially.',
    ],
  };
}
