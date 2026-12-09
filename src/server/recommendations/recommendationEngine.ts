import { OXYGEN_METHOD_SPECS } from '../../data/lunarSites';
import {
  PhysicsResults,
  RecommendationItem,
  SavedScenario,
  SimulationInputs,
} from '../../types/simulation';

export function generateRecommendations(
  inputs: SimulationInputs,
  physics: PhysicsResults,
  savedScenarios: SavedScenario[] = [],
): RecommendationItem[] {
  const recs: RecommendationItem[] = [];

  // 1. Independent Energy Budget & Allocation Strategy Analysis
  if (physics.energyFeasibility === 'Infeasible') {
    recs.push({
      id: 'rec-energy-infeasible',
      category: 'energy',
      priority: 'critical',
      title: 'Scenario Energy Infeasible — Overhead Exceeds Supply',
      detail: `Available energy (${physics.totalAvailableEnergyKwh.toFixed(1)} kWh after distribution losses) cannot cover mandatory excavation, thermal management, and support overhead (${(physics.excavationEnergyKwh + physics.thermalManagementEnergyKwh + physics.supportEnergyKwh).toFixed(1)} kWh). Reduce excavation footprint or increase solar/auxiliary supply.`,
      impactMetric: `Deficit: ${Math.abs(physics.energySurplusOrDeficitKwh).toFixed(1)} kWh`,
    });
  } else if (physics.energyFeasibility === 'Energy-Limited') {
    recs.push({
      id: 'rec-energy-limited',
      category: 'energy',
      priority: 'critical',
      title: `Energy Deficit Active (${inputs.energyStrategy.replace('_', ' ')} strategy)`,
      detail: `Demand (${physics.totalRequiredEnergyKwh.toFixed(1)} kWh) exceeds supply (${physics.totalAvailableEnergyKwh.toFixed(1)} kWh). Independent process throttling applied: Water at ${(physics.waterThrottleRatio * 100).toFixed(0)}% capacity (${physics.maxProcessableWaterMassKg.toFixed(0)} kg max) and Oxygen at ${(physics.oxygenThrottleRatio * 100).toFixed(0)}% capacity (${physics.maxProcessableOxygenMassKg.toFixed(0)} kg max).`,
      impactMetric: `Deficit: ${Math.abs(physics.energySurplusOrDeficitKwh).toFixed(0)} kWh`,
    });
  } else if (physics.energySurplusOrDeficitKwh > physics.totalRequiredEnergyKwh * 0.4) {
    recs.push({
      id: 'rec-energy-surplus',
      category: 'energy',
      priority: 'optimization',
      title: 'Unutilized Energy Surplus Available for Scale-Up',
      detail: `Available energy exceeds total subsystem demand by ${physics.energySurplusOrDeficitKwh.toFixed(1)} kWh (Monte Carlo feasibility probability: ${physics.monteCarlo.feasibilityProbabilityPct}%). You can safely expand excavation area or transition to MRE oxygen extraction.`,
      impactMetric: `+${physics.energySurplusOrDeficitKwh.toFixed(0)} kWh reserve`,
    });
  }

  // 2. 1D Subsurface Thermal Stability Analysis
  if (
    inputs.iceConcentrationPct > 0.1 &&
    physics.thermal.thermalFeasibility !== 'Cryogenic-Stable'
  ) {
    recs.push({
      id: 'rec-thermal-subsurface',
      category: 'thermal',
      priority:
        physics.thermal.thermalFeasibility === 'Thermally-Unstable' ? 'critical' : 'advisory',
      title: `1D Thermal Model: ${physics.thermal.thermalFeasibility} (${physics.thermal.estimatedSubsurfaceTempK} K)`,
      detail: `${physics.thermal.explanation} Thermal skin depth is ${physics.thermal.thermalSkinDepthM} m. Remember: low temperatures support stability but do not confirm ice presence.`,
      impactMetric: `Stability: ${(physics.iceThermalStabilityFactor * 100).toFixed(0)}%`,
    });
  } else if (inputs.iceConcentrationPct <= 0.05 && inputs.waterFeedstockSharePct > 10) {
    recs.push({
      id: 'rec-water-zero-ice',
      category: 'water',
      priority: 'advisory',
      title: 'Dry Regolith Allocated to Water Extraction Hopper',
      detail: `${inputs.waterFeedstockSharePct}% of excavated mass (${physics.waterFeedstockMassKg.toFixed(0)} kg) is routed to water thermal processing despite ${inputs.iceConcentrationPct}% assumed ice. Routing 100% feedstock to oxygen reduction avoids wasted thermal overhead.`,
      impactMetric: `Save ${physics.waterThermalEnergyKwh.toFixed(0)} kWh`,
    });
  }

  // 3. Process-Specific Oxygen Chemistry Insights
  const currentMethod = OXYGEN_METHOD_SPECS[inputs.oxygenMethod];
  if (
    inputs.oxygenMethod === 'hydrogen_reduction' &&
    inputs.ilmeniteFractionPct < 4.0 &&
    physics.energySurplusOrDeficitKwh > 350
  ) {
    recs.push({
      id: 'rec-oxygen-ilmenite-bound',
      category: 'oxygen',
      priority: 'optimization',
      title: 'Low Ilmenite Content Constrains Hydrogen Reduction',
      detail: `At ${inputs.ilmeniteFractionPct}% FeTiO3, stoichiometric ceiling limits Hydrogen Reduction to ${physics.oxygenChemistry.effectiveRecoverableFractionPct}% wt (requiring downstream water electrolysis of ${physics.oxygenChemistry.intermediateProductKg.toFixed(1)} kg H2O). With ${physics.energySurplusOrDeficitKwh.toFixed(0)} kWh surplus, Molten Regolith Electrolysis can access bulk silicate oxides.`,
      impactMetric: `O2: ${physics.achievableOxygenKg.toFixed(1)} kg`,
    });
  } else if (
    inputs.oxygenMethod !== 'hydrogen_reduction' &&
    physics.energyFeasibility === 'Energy-Limited'
  ) {
    recs.push({
      id: 'rec-oxygen-h2-switch',
      category: 'oxygen',
      priority: 'advisory',
      title: 'High-Temperature Silicate Reactor Straining Power Budget',
      detail: `${currentMethod.shortLabel} operates at ${inputs.oxygenProcessingTempK} K (${physics.oxygenProcessingEnergyKwh.toFixed(0)} kWh demand). Switching to Hydrogen Reduction (~1173 K) lowers sensible melt heat when electrical energy is limited.`,
      impactMetric: `${physics.oxygenSpecificEnergyKwhPerKg.toFixed(1)} kWh/kg O2`,
    });
  }

  // 4. Monte Carlo Feasibility Risk Warning
  if (
    physics.monteCarlo.sampleCount > 0 &&
    physics.energyFeasibility === 'Nominal' &&
    physics.monteCarlo.feasibilityProbabilityPct < 75
  ) {
    recs.push({
      id: 'rec-mc-risk',
      category: 'energy',
      priority: 'advisory',
      title: `Stochastic Feasibility Risk (${physics.monteCarlo.feasibilityProbabilityPct}% Probability)`,
      detail: `While deterministic baseline is nominal, Monte Carlo perturbation across configured input uncertainties shows only ${physics.monteCarlo.feasibilityProbabilityPct}% probability of maintaining full energy feasibility (P95 demand ${physics.monteCarlo.energyP95Kwh.toFixed(0)} kWh vs ${physics.totalAvailableEnergyKwh.toFixed(0)} kWh supply).`,
      impactMetric: `P95 Demand: ${physics.monteCarlo.energyP95Kwh.toFixed(0)} kWh`,
    });
  }

  // 5. Scenario Comparison Insight (using resource-specific energy efficiency, never combined kg/total energy)
  if (savedScenarios.length > 0 && physics.achievableWaterKg > 0.1) {
    const currentWaterKwhPerKg = physics.waterSpecificEnergyKwhPerKg;
    const validSaved = savedScenarios.filter((s) => s.physics.achievableWaterKg > 0.1);
    if (validSaved.length > 0) {
      const bestSavedWater = [...validSaved].sort(
        (a, b) => a.physics.waterSpecificEnergyKwhPerKg - b.physics.waterSpecificEnergyKwhPerKg,
      )[0];
      if (
        bestSavedWater &&
        bestSavedWater.physics.waterSpecificEnergyKwhPerKg > 0 &&
        bestSavedWater.physics.waterSpecificEnergyKwhPerKg < currentWaterKwhPerKg * 0.92
      ) {
        recs.push({
          id: 'rec-scenario-compare',
          category: 'comparison',
          priority: 'advisory',
          title: `"${bestSavedWater.name}" Uses Less Energy per kg of Water`,
          detail: `"${bestSavedWater.name}" requires ${bestSavedWater.physics.waterSpecificEnergyKwhPerKg.toFixed(1)} kWh/kg H2O versus ${currentWaterKwhPerKg.toFixed(1)} kWh/kg H2O in the active run.`,
          impactMetric: `${bestSavedWater.physics.achievableWaterKg.toFixed(1)} kg H2O`,
        });
      }
    }
  }

  if (recs.length === 0) {
    recs.push({
      id: 'rec-nominal',
      category: 'energy',
      priority: 'optimization',
      title: 'Balanced Nominal ISRU Configuration',
      detail: `Active mission operates within power limits (${physics.energySurplusOrDeficitKwh.toFixed(1)} kWh margin; ${physics.monteCarlo.feasibilityProbabilityPct}% stochastic feasibility) producing ${physics.achievableWaterKg.toFixed(1)} kg water and ${physics.achievableOxygenKg.toFixed(1)} kg oxygen.`,
      impactMetric: 'Nominal Balance',
    });
  }

  return recs;
}
