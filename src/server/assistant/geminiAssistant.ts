import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  MlPredictionResults,
  PhysicsResults,
  RecommendationItem,
  SavedScenario,
  SimulationInputs,
} from '../../types/simulation';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface AssistantRequestPayload {
  question: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  context: {
    inputs: SimulationInputs;
    physics: PhysicsResults;
    ml: MlPredictionResults;
    recommendations: RecommendationItem[];
    savedScenarios?: SavedScenario[];
  };
}

export async function queryMissionAssistant(payload: AssistantRequestPayload): Promise<string> {
  const ai = getGeminiClient();
  const { inputs, physics, ml, recommendations, savedScenarios = [] } = payload.context;

  const scenarioSummary =
    savedScenarios.length > 0
      ? savedScenarios
          .slice(0, 6)
          .map(
            (s) =>
              `- "${s.name}" (${s.inputs.siteName}): Mass=${s.physics.excavatedMassKg} kg, H2O=${s.physics.achievableWaterKg} kg (${s.physics.waterSpecificEnergyKwhPerKg} kWh/kg), O2=${s.physics.achievableOxygenKg} kg (${s.physics.oxygenSpecificEnergyKwhPerKg} kWh/kg), ReqE=${s.physics.totalRequiredEnergyKwh} kWh, AvailE=${s.physics.totalAvailableEnergyKwh} kWh, Status=${s.physics.energyFeasibility}`
          )
          .join('\n')
      : 'No saved scenarios yet.';

  const systemInstruction = `You are the LUNARIS AI Mission Assistant, an aerospace ISRU (In-Situ Resource Utilization) decision-support scientist.
Your role is to interpret the user's ACTIVE LUNARIS simulation results and answer engineering and mission-planning questions accurately.

CRITICAL SCIENTIFIC INTEGRITY RULES:
1. Always ground your answer in the exact numbers from the active simulation context below.
2. Explicitly distinguish between:
   - Measured orbital/sample data vs. Derived values vs. Analogous references (e.g., LCROSS Cabeus 5.6% is an analog, NOT a direct Shackleton measurement) vs. Hypothetical user assumptions.
   - Theoretical resource yield (pre-power) vs. Energy-Constrained Achievable yield (post-allocation).
   - Deterministic physics engine estimates vs. Monte Carlo input-uncertainty ranges vs. Experimental Random Forest synthetic surrogates.
3. Never claim that synthetic ML outputs or hypothetical site assumptions are verified lunar measurements.
4. Keep responses concise, structured, and engineering-focused with exact units (kg, kWh, K, m², W/m·K).

ACTIVE SIMULATION TELEMETRY:
- Simulation ID: ${physics.simulationId} | Site: ${inputs.siteName} (${inputs.siteId})
- 1D Thermal Conduction Model: SurfaceMean=${inputs.surfaceTempK} K, DiurnalAmp=${inputs.diurnalAmplitudeK} K, Conductivity=${inputs.regolithThermalConductivityWmK} W/(m·K), ThermalSkinDepth=${physics.thermal.thermalSkinDepthM} m, EstimatedSubsurfaceTemp=${physics.thermal.estimatedSubsurfaceTempK} K, StabilityFactor=${physics.iceThermalStabilityFactor} (${physics.thermal.thermalFeasibility})
- Illumination & Solar: Illum=${inputs.illuminationPct}%, Exposure=${inputs.solarExposureHours} h, Shading=${inputs.shadingPct}%, PanelArea=${inputs.solarPanelAreaM2} m² @ ${inputs.solarPanelEfficiencyPct}%, AuxPower=${inputs.auxiliaryPowerKw} kW, Battery=${inputs.storedEnergyKwh} kWh (${inputs.storageDistributionEffPct}% dist eff)
- Excavation & Batches: Area=${inputs.excavationAreaM2} m², Depth=${inputs.excavationDepthM} m, Density=${inputs.regolithDensityKgM3} kg/m³, Mass=${physics.excavatedMassKg} kg, SequentialTailingsReuse=${inputs.allowSequentialTailingsReuse}, WaterFeed=${physics.waterFeedstockMassKg} kg, OxygenFeed=${physics.oxygenFeedstockMassKg} kg
- Water Pathway: AssumedIce=${inputs.iceConcentrationPct}%, RecoveryEff=${inputs.waterRecoveryEfficiencyPct}%, TheoreticalH2O=${physics.theoreticalWaterKg} kg, AchievableH2O=${physics.achievableWaterKg} kg, WaterEnergyReq=${physics.waterThermalEnergyKwh} kWh, Allocated=${physics.waterAllocatedEnergyKwh} kWh, WaterThrottle=${physics.waterThrottleRatio}, SpecificEnergy=${physics.waterSpecificEnergyKwhPerKg} kWh/kg H2O, Status=${physics.waterFeasibility}
- Oxygen Pathway (${physics.oxygenChemistry.methodLabel}): Temp=${inputs.oxygenProcessingTempK} K, BoundO2=${inputs.chemicallyBoundOxygenPct}%, EffectiveRecoverable=${physics.oxygenChemistry.effectiveRecoverableFractionPct}%, Intermediate=${physics.oxygenChemistry.intermediateProductLabel} (${physics.oxygenChemistry.intermediateProductKg} kg), TheoreticalO2=${physics.theoreticalOxygenKg} kg, AchievableO2=${physics.achievableOxygenKg} kg, OxygenEnergyReq=${physics.oxygenProcessingEnergyKwh} kWh (Sensible=${physics.oxygenChemistry.sensibleThermalEnergyKwh}, Reaction=${physics.oxygenChemistry.reactionOrElectrolysisEnergyKwh}, Downstream=${physics.oxygenChemistry.gasLoopOrDownstreamEnergyKwh}), Allocated=${physics.oxygenAllocatedEnergyKwh} kWh, OxygenThrottle=${physics.oxygenThrottleRatio}, SpecificEnergy=${physics.oxygenSpecificEnergyKwhPerKg} kWh/kg O2, Status=${physics.oxygenFeasibility}
- Independent Energy Balance (Priority Strategy: ${inputs.energyStrategy}): Available=${physics.totalAvailableEnergyKwh} kWh (Solar=${physics.solarEnergyKwh}, Aux=${physics.auxiliaryEnergyKwh}, EffStorage=${physics.effectiveStoredEnergyKwh}, DistLoss=${physics.distributionLossKwh}), Required=${physics.totalRequiredEnergyKwh} kWh (Excav=${physics.excavationEnergyKwh}, ThermalMgmt=${physics.thermalManagementEnergyKwh}, Support=${physics.supportEnergyKwh}), Balance=${physics.energySurplusOrDeficitKwh} kWh, Status=${physics.energyFeasibility}
- Monte Carlo Uncertainty (${physics.monteCarlo.sampleCount} trials): H2O P05–P95=${physics.monteCarlo.waterP05Kg}–${physics.monteCarlo.waterP95Kg} kg (Mean ${physics.monteCarlo.waterMeanKg}), O2 P05–P95=${physics.monteCarlo.oxygenP05Kg}–${physics.monteCarlo.oxygenP95Kg} kg (Mean ${physics.monteCarlo.oxygenMeanKg}), FeasibilityProb=${physics.monteCarlo.feasibilityProbabilityPct}%
- Experimental ML Surrogate (${ml.trainingSampleCount} train / ${ml.testSampleCount} held-out test, ${ml.cvFolds}-fold CV): WaterPred=${ml.waterModel.predictedValue} kg (Test R²=${ml.waterModel.testR2}, MAE=${ml.waterModel.testMae}), OxygenPred=${ml.oxygenModel.predictedValue} kg (Test R²=${ml.oxygenModel.testR2}, MAE=${ml.oxygenModel.testMae}), EnergyPred=${ml.energyModel.predictedValue} kWh (Test R²=${ml.energyModel.testR2})
- Active Recommendations: ${recommendations.map((r) => `[${r.priority}] ${r.title}: ${r.detail}`).join(' | ')}

SAVED SCENARIOS:
${scenarioSummary}`;

  const historyText = (payload.history ?? [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Mission Engineer' : 'LUNARIS Assistant'}: ${m.content}`)
    .join('\n\n');

  const prompt = historyText
    ? `${historyText}\n\nMission Engineer: ${payload.question}`
    : payload.question;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }
  return text;
}
