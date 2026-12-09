import { SavedScenario } from '../../types/simulation';

export interface ParetoRankedScenario {
  scenario: SavedScenario;
  isParetoOptimal: boolean;
  utilityScore: number;
  waterPerKwh: number;
  oxygenPerKwh: number;
}

export function rankAndAnalyzeScenarios(
  scenarios: SavedScenario[],
  objective: string,
  weights = { waterWeight: 0.5, oxygenWeight: 0.5, energyPenaltyWeight: 0.25 },
): {
  ranked: SavedScenario[];
  paretoIds: string[];
  details: ParetoRankedScenario[];
  summary: string;
} {
  if (scenarios.length === 0) {
    return {
      ranked: [],
      paretoIds: [],
      details: [],
      summary: 'No scenarios provided for comparison.',
    };
  }

  // Pareto dominance across 3 independent objectives:
  // Maximize achievableWaterKg, maximize achievableOxygenKg, minimize totalRequiredEnergyKwh
  const paretoIds: string[] = [];
  for (const cand of scenarios) {
    const dominated = scenarios.some((other) => {
      if (other.id === cand.id) return false;
      const betterOrEqualAll =
        other.physics.achievableWaterKg >= cand.physics.achievableWaterKg &&
        other.physics.achievableOxygenKg >= cand.physics.achievableOxygenKg &&
        other.physics.totalRequiredEnergyKwh <= cand.physics.totalRequiredEnergyKwh;
      const strictlyBetterOne =
        other.physics.achievableWaterKg > cand.physics.achievableWaterKg ||
        other.physics.achievableOxygenKg > cand.physics.achievableOxygenKg ||
        other.physics.totalRequiredEnergyKwh < cand.physics.totalRequiredEnergyKwh;
      return betterOrEqualAll && strictlyBetterOne;
    });
    if (!dominated) {
      paretoIds.push(cand.id);
    }
  }

  const maxW = Math.max(1, ...scenarios.map((s) => s.physics.achievableWaterKg));
  const maxO = Math.max(1, ...scenarios.map((s) => s.physics.achievableOxygenKg));
  const maxE = Math.max(1, ...scenarios.map((s) => s.physics.totalRequiredEnergyKwh));

  const details: ParetoRankedScenario[] = scenarios.map((s) => {
    const wEnergy = Math.max(
      0.1,
      s.physics.waterAllocatedEnergyKwh || s.physics.waterThermalEnergyKwh,
    );
    const oEnergy = Math.max(
      0.1,
      s.physics.oxygenAllocatedEnergyKwh || s.physics.oxygenProcessingEnergyKwh,
    );
    const waterPerKwh = s.physics.achievableWaterKg > 0 ? s.physics.achievableWaterKg / wEnergy : 0;
    const oxygenPerKwh =
      s.physics.achievableOxygenKg > 0 ? s.physics.achievableOxygenKg / oEnergy : 0;

    let utilityScore = 0;
    switch (objective) {
      case 'max_water':
        utilityScore = s.physics.achievableWaterKg;
        break;
      case 'max_oxygen':
        utilityScore = s.physics.achievableOxygenKg;
        break;
      case 'min_energy':
        utilityScore = -s.physics.totalRequiredEnergyKwh;
        break;
      case 'water_efficiency':
        utilityScore = waterPerKwh;
        break;
      case 'oxygen_efficiency':
        utilityScore = oxygenPerKwh;
        break;
      case 'balanced_utility':
      default: {
        // Transparent normalized multi-objective utility with user weights
        const normW = s.physics.achievableWaterKg / maxW;
        const normO = s.physics.achievableOxygenKg / maxO;
        const normE = s.physics.totalRequiredEnergyKwh / maxE;
        const feasMultiplier = s.physics.energyFeasibility === 'Infeasible' ? 0.25 : 1.0;
        utilityScore =
          (weights.waterWeight * normW +
            weights.oxygenWeight * normO -
            weights.energyPenaltyWeight * normE) *
          feasMultiplier;
        break;
      }
    }

    return {
      scenario: s,
      isParetoOptimal: paretoIds.includes(s.id),
      utilityScore: Number(utilityScore.toFixed(4)),
      waterPerKwh: Number(waterPerKwh.toFixed(4)),
      oxygenPerKwh: Number(oxygenPerKwh.toFixed(4)),
    };
  });

  details.sort((a, b) => b.utilityScore - a.utilityScore);
  const ranked = details.map((d) => d.scenario);
  const best = details[0];

  const summary = `Evaluated ${ranked.length} scenarios (${paretoIds.length} Pareto-optimal) by "${objective}". Top candidate: "${best.scenario.name}" (${best.scenario.inputs.siteName}) achieving ${best.scenario.physics.achievableWaterKg.toFixed(1)} kg H2O (${best.scenario.physics.waterSpecificEnergyKwhPerKg.toFixed(1)} kWh/kg) and ${best.scenario.physics.achievableOxygenKg.toFixed(1)} kg O2 (${best.scenario.physics.oxygenSpecificEnergyKwhPerKg.toFixed(1)} kWh/kg).`;

  return { ranked, paretoIds, details, summary };
}
