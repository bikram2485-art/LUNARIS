export type OxygenMethod = 'hydrogen_reduction' | 'molten_electrolysis' | 'carbothermal';

export type EnergyPriorityStrategy =
  | 'proportional'
  | 'water_first'
  | 'oxygen_first'
  | 'custom_split';

export type DataProvenanceCategory = 'Measured' | 'Derived' | 'Analogous' | 'Hypothetical';

export interface ProvenanceEntry {
  parameterGroup: string;
  category: DataProvenanceCategory;
  sourceName: string;
  measurementLocation: string;
  observationPeriod: string;
  spatialResolution: string;
  scientificReference: string;
  confidenceNote: string;
}

export type SiteCategory =
  | 'south_pole_rim'
  | 'psr_interior'
  | 'sunlit_ridge'
  | 'equatorial_mare'
  | 'custom';

export interface LunarSitePreset {
  id: string;
  name: string;
  regionLabel: string;
  category: SiteCategory;
  coordinates: { lat: number; lon: number; elevationM: number };
  mapPosition: { x: number; y: number };
  dataStatusSummary: DataProvenanceCategory;
  provenance: ProvenanceEntry[];
  description: string;
  defaults: {
    surfaceTempK: number;
    diurnalAmplitudeK: number;
    illuminationPct: number;
    solarExposureHours: number;
    regolithDensityKgM3: number;
    thermalConductivityWmK: number;
    iceConcentration: number; // 0..1 mass fraction
    chemicallyBoundOxygenFraction: number;
    ilmeniteFractionPct: number;
    recoverableOxygenFraction: number;
    shadingPct: number;
    auxiliaryPowerKw: number;
    storedEnergyKwh: number;
  };
  uncertaintyNote: string;
}

export interface SimulationInputs {
  siteId: string;
  siteName: string;
  // Environment & 1D Thermal Conduction
  surfaceTempK: number; // Mean surface temp K (25 - 410)
  diurnalAmplitudeK: number; // Diurnal peak-to-mean amplitude K (0 - 150)
  regolithThermalConductivityWmK: number; // W/(m*K) (0.003 - 0.05)
  regolithSpecificHeatJKgK: number; // J/(kg*K) (550 - 1100)
  illuminationPct: number; // % (0 - 100)
  solarExposureHours: number; // hours (1 - 708)
  // Solar, Storage & Power Distribution
  solarPanelAreaM2: number; // m^2 (1 - 2000)
  solarPanelEfficiencyPct: number; // % (5 - 45)
  panelOrientationDeg: number; // deg (0 - 80)
  shadingPct: number; // % (0 - 100)
  auxiliaryPowerKw: number; // kW (0 - 500)
  storedEnergyKwh: number; // kWh (0 - 25000)
  storageDistributionEffPct: number; // % (65 - 99) battery round-trip + DC bus loss
  // Energy Allocation Priority
  energyStrategy: EnergyPriorityStrategy;
  customWaterEnergySharePct: number; // % of process energy allocated to water when strategy='custom_split'
  // Excavation & Batch Partitioning
  excavationAreaM2: number; // m^2 (0.5 - 1000)
  excavationDepthM: number; // m (0.05 - 4.0)
  regolithDensityKgM3: number; // kg/m^3 (1000 - 2500)
  excavatorCapacityKgHr: number; // kg/h (25 - 5000)
  allowSequentialTailingsReuse: boolean; // Explicit toggle: false = independent non-overlapping batches
  waterFeedstockSharePct: number; // % of excavated mass routed to water batch (0 - 100)
  // Water-Ice Pathway
  iceConcentrationPct: number; // % wt (0 - 25)
  waterRecoveryEfficiencyPct: number; // % (5 - 98)
  thermalContainmentEffPct: number; // % (15 - 98)
  // Oxygen Pathway (Process-Specific Chemistry)
  oxygenMethod: OxygenMethod;
  chemicallyBoundOxygenPct: number; // % wt (~40 - 45)
  ilmeniteFractionPct: number; // % wt FeTiO3 for H2 reduction (1 - 25)
  hydrogenRecycleEffPct: number; // % H2 loop recovery (85 - 99.8)
  carbonRecoveryEffPct: number; // % C/CH4 loop recovery (80 - 99.5)
  recoverableOxygenFractionPct: number; // % wt recoverable ceiling
  oxygenExtractionEfficiencyPct: number; // % (5 - 98)
  oxygenProcessingTempK: number; // K (800 - 2300)
  // Configurable Input Uncertainties (relative +/- % for Monte Carlo)
  iceUncertaintyPct: number; // % (5 - 80)
  densityUncertaintyPct: number; // % (1 - 25)
  powerUncertaintyPct: number; // % (1 - 35)
  efficiencyUncertaintyPct: number; // % (2 - 30)
}

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface ThermalModelDiagnostics {
  surfaceMeanTempK: number;
  diurnalAmplitudeK: number;
  estimatedSubsurfaceTempK: number;
  thermalConductivityWmK: number;
  specificHeatJKgK: number;
  thermalDiffusivityM2S: number;
  thermalSkinDepthM: number;
  dampingRatio: number;
  iceThermalStabilityFactor: number;
  thermalFeasibility: 'Cryogenic-Stable' | 'Marginal-Volatile' | 'Thermally-Unstable';
  explanation: string;
  limitations: string[];
}

export interface OxygenChemistryDiagnostics {
  method: OxygenMethod;
  methodLabel: string;
  operatingTempK: number;
  feedstockMassKg: number;
  effectiveRecoverableFractionPct: number;
  chemicallyBoundOxygenPct: number;
  intermediateProductLabel: string;
  intermediateProductKg: number;
  reactantMakeupRequiredKg: number;
  sensibleThermalEnergyKwh: number;
  reactionOrElectrolysisEnergyKwh: number;
  gasLoopOrDownstreamEnergyKwh: number;
  totalTheoreticalEnergyKwh: number;
  expectedProducts: string[];
  operationalConstraints: string[];
}

export interface MonteCarloSummary {
  sampleCount: number;
  waterMeanKg: number;
  waterMedianKg: number;
  waterStdDevKg: number;
  waterP05Kg: number;
  waterP95Kg: number;
  oxygenMeanKg: number;
  oxygenMedianKg: number;
  oxygenStdDevKg: number;
  oxygenP05Kg: number;
  oxygenP95Kg: number;
  energyMeanKwh: number;
  energyP05Kwh: number;
  energyP95Kwh: number;
  feasibilityProbabilityPct: number;
  disclaimer: string;
}

export interface SensitivityRankingItem {
  parameter: string;
  waterSensitivityPct: number;
  oxygenSensitivityPct: number;
  energySensitivityPct: number;
  feasibilityImpactScore: number;
}

export interface PhysicsResults {
  simulationId: string;
  timestampIso: string;
  // Excavation
  excavatedVolumeM3: number;
  excavatedMassKg: number;
  excavationDurationHours: number;
  excavationEnergyKwh: number;
  excavationFeasible: boolean;
  // Material Batch Consistency
  waterFeedstockMassKg: number;
  oxygenFeedstockMassKg: number;
  maxProcessableWaterMassKg: number;
  maxProcessableOxygenMassKg: number;
  maxAchievableProcessMassKg: number;
  // Thermal Diagnostics (Phase 2)
  thermal: ThermalModelDiagnostics;
  iceThermalStabilityFactor: number;
  // Water-Ice Pathway
  theoreticalWaterKg: number;
  achievableWaterKg: number;
  waterUncertaintyRangeKg: [number, number];
  waterThermalEnergyKwh: number;
  waterAllocatedEnergyKwh: number;
  waterThrottleRatio: number;
  waterSpecificEnergyKwhPerKg: number;
  waterFeasibility: 'Feasible' | 'Energy-Limited' | 'Thermally Unstable' | 'No Ice Assumed';
  // Oxygen Pathway (Phase 5)
  oxygenChemistry: OxygenChemistryDiagnostics;
  theoreticalOxygenKg: number;
  achievableOxygenKg: number;
  oxygenUncertaintyRangeKg: [number, number];
  oxygenProcessingEnergyKwh: number;
  oxygenAllocatedEnergyKwh: number;
  oxygenThrottleRatio: number;
  oxygenSpecificEnergyKwhPerKg: number;
  oxygenFeasibility: 'Feasible' | 'Energy-Limited' | 'Infeasible';
  // Independent Power, Thermal Management & Storage Budget (Phase 1)
  solarIrradianceWm2: number;
  effectiveSolarIrradianceWm2: number;
  effectiveIlluminationHours: number;
  peakSolarPowerKw: number;
  solarEnergyKwh: number;
  auxiliaryEnergyKwh: number;
  effectiveStoredEnergyKwh: number;
  distributionLossKwh: number;
  totalAvailableEnergyKwh: number;
  thermalManagementEnergyKwh: number;
  supportEnergyKwh: number;
  totalRequiredEnergyKwh: number;
  energySurplusOrDeficitKwh: number;
  energyThrottleRatio: number;
  overallProcessingEfficiencyPct: number;
  energyFeasibility: 'Nominal' | 'Energy-Limited' | 'Infeasible';
  // Uncertainty & Sensitivity (Phase 6)
  monteCarlo: MonteCarloSummary;
  sensitivityRanking: SensitivityRankingItem[];
  // Sweeps
  depthSweep: Array<{
    depthM: number;
    excavatedMassKg: number;
    subsurfaceTempK: number;
    theoreticalWaterKg: number;
    achievableWaterKg: number;
    achievableOxygenKg: number;
    requiredEnergyKwh: number;
    availableEnergyKwh: number;
  }>;
  temperatureSweep: Array<{
    tempK: number;
    stabilityFactorPct: number;
    waterEnergyKwh: number;
    achievableWaterKg: number;
  }>;
}

export interface MlSubModelMetrics {
  targetName: string;
  unit: string;
  predictedValue: number;
  physicsBaselineValue: number;
  testR2: number;
  testMae: number;
  testRmse: number;
  cvMeanR2: number;
  residualDelta: number;
  physicalBoundClamped: boolean;
}

export interface MlPredictionResults {
  modelType: string;
  isSyntheticTraining: boolean;
  trainingSampleCount: number;
  testSampleCount: number;
  cvFolds: number;
  featureCount: number;
  waterModel: MlSubModelMetrics;
  oxygenModel: MlSubModelMetrics;
  energyModel: MlSubModelMetrics;
  // Backward-compatible summary fields
  rSquaredWater: number;
  rSquaredEnergy: number;
  predictedTotalYieldKg: number;
  predictedRequiredEnergyKwh: number;
  predictedFeasibilityScore: number;
  featureImportances: Array<{
    feature: string;
    waterImportancePct: number;
    oxygenImportancePct: number;
    importancePct: number;
  }>;
  disclaimer: string;
  limitations: string[];
}

export interface RecommendationItem {
  id: string;
  category: 'energy' | 'water' | 'oxygen' | 'excavation' | 'comparison' | 'thermal';
  priority: 'critical' | 'advisory' | 'optimization';
  title: string;
  detail: string;
  impactMetric?: string;
}

export interface SimulationResponse {
  valid: boolean;
  issues: ValidationIssue[];
  inputs: SimulationInputs;
  physics: PhysicsResults;
  ml: MlPredictionResults;
  recommendations: RecommendationItem[];
  scientificAssumptions: string[];
  limitations: string[];
}

export interface SavedScenario {
  id: string;
  name: string;
  createdAt: string;
  notes: string;
  inputs: SimulationInputs;
  physics: PhysicsResults;
  ml: MlPredictionResults;
  recommendations: RecommendationItem[];
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}
