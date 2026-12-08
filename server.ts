import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createInputsForSite } from './src/data/lunarSites';
import { queryMissionAssistant } from './src/server/assistant/geminiAssistant';
import { runPhysicsSimulation } from './src/server/calculations/physicsEngine';
import {
  ML_DIAGNOSTICS_SNAPSHOT,
  runMlSurrogatePrediction,
} from './src/server/models/randomForestSurrogate';
import { generateRecommendations } from './src/server/recommendations/recommendationEngine';
import { validateSimulationInputs } from './src/server/validation/validateInputs';
import { SavedScenario, SimulationInputs, SimulationResponse } from './src/types/simulation';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SCIENTIFIC_ASSUMPTIONS = [
  '1 AU solar irradiance modeled at 1361 W/m² adjusted for panel orientation cos(θ) and terrain shading; 3% bus conditioning loss and configurable storage distribution efficiency applied.',
  '1D semi-infinite Fourier thermal conduction computes thermal diffusivity α = k/(ρ·c_p) and synodic diurnal skin depth z_s = sqrt(α·P/π) to estimate subsurface temperature and vacuum sublimation stability.',
  'Subsurface thermal stability evaluates physical persistence only; ice presence and concentration C_i must be supplied via measured/analogous references or explicit assumptions.',
  'Water and oxygen extraction operate on partitioned material batches unless sequential tailings reuse is explicitly enabled, preventing hidden double-processing.',
  'Independent energy budgets separate excavation, thermal management, avionics support, water thermal extraction, and oxygen chemical processing (including downstream water electrolysis in H2 reduction & carbothermal loops).',
  'Monte Carlo uncertainty propagates user-configured input distributions across 150 stochastic trials to report P05/P50/P95 intervals and feasibility probability.',
];

const SIMULATION_LIMITATIONS = [
  'Site presets distinguish Measured, Derived, Analogous (e.g., LCROSS Cabeus vs. Shackleton PSR), and Hypothetical data; analogous or hypothetical assumptions are not local ground-truth assays.',
  '1D homogeneous thermal conduction neglects lateral crater-wall infrared scattering, rock abundance, and temperature-dependent radiative conductivity (T³).',
  'Experimental Random Forest models are trained on 450 synthetic physics-derived samples and evaluated on 150 held-out synthetic samples; they cannot substitute for flight hardware telemetry.',
  'Monte Carlo intervals reflect sensitivity to assumed input distributions rather than true geological reserve confidence.',
];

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
  weights = { waterWeight: 0.5, oxygenWeight: 0.5, energyPenaltyWeight: 0.25 }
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
    const wEnergy = Math.max(0.1, s.physics.waterAllocatedEnergyKwh || s.physics.waterThermalEnergyKwh);
    const oEnergy = Math.max(0.1, s.physics.oxygenAllocatedEnergyKwh || s.physics.oxygenProcessingEnergyKwh);
    const waterPerKwh = s.physics.achievableWaterKg > 0 ? s.physics.achievableWaterKg / wEnergy : 0;
    const oxygenPerKwh = s.physics.achievableOxygenKg > 0 ? s.physics.achievableOxygenKg / oEnergy : 0;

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

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'lunaris-engine', timestamp: new Date().toISOString() });
  });

  app.get('/api/ml-diagnostics', (_req, res) => {
    res.json(ML_DIAGNOSTICS_SNAPSHOT);
  });

  app.post('/api/simulate', (req, res) => {
    try {
      const body = req.body ?? {};
      const rawInputs: Partial<SimulationInputs> =
        body.inputs ?? createInputsForSite('shackleton_rim');
      const savedScenarios: SavedScenario[] = Array.isArray(body.savedScenarios)
        ? body.savedScenarios
        : [];

      const { sanitized, issues, hasErrors } = validateSimulationInputs(rawInputs);
      const physics = runPhysicsSimulation(sanitized, {
        includeSweeps: true,
        includeUncertainty: true,
      });
      const ml = runMlSurrogatePrediction(sanitized, {
        achievableWaterKg: physics.achievableWaterKg,
        achievableOxygenKg: physics.achievableOxygenKg,
        totalRequiredEnergyKwh: physics.totalRequiredEnergyKwh,
        waterFeedstockMassKg: physics.waterFeedstockMassKg,
        oxygenFeedstockMassKg: physics.oxygenFeedstockMassKg,
      });
      const recommendations = generateRecommendations(sanitized, physics, savedScenarios);

      const response: SimulationResponse = {
        valid: !hasErrors,
        issues,
        inputs: sanitized,
        physics,
        ml,
        recommendations,
        scientificAssumptions: SCIENTIFIC_ASSUMPTIONS,
        limitations: SIMULATION_LIMITATIONS,
      };

      res.json(response);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Simulation execution failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/compare', (req, res) => {
    try {
      const { scenarios = [], objective = 'balanced_utility', weights } = req.body ?? {};
      if (!Array.isArray(scenarios)) {
        return res.status(400).json({ error: 'scenarios must be an array.' });
      }
      const result = rankAndAnalyzeScenarios(scenarios, objective, weights);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Scenario comparison failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/assistant', async (req, res) => {
    try {
      const { question, history, context } = req.body ?? {};
      if (!question || typeof question !== 'string' || !question.trim()) {
        return res.status(400).json({ error: 'Question prompt is required.' });
      }
      if (!context?.inputs || !context?.physics || !context?.ml) {
        return res.status(400).json({ error: 'Active simulation context is required.' });
      }

      const reply = await queryMissionAssistant({
        question: question.trim(),
        history: Array.isArray(history) ? history : [],
        context,
      });

      res.json({ reply });
    } catch (err: unknown) {
      console.error('Gemini assistant error:', err);
      const message =
        err instanceof Error ? err.message : 'Failed to query Gemini Mission Assistant.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LUNARIS server listening on http://0.0.0.0:${PORT}`);
  });
}

// Start server only when invoked directly (so unit tests can import rankAndAnalyzeScenarios cleanly)
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch((err) => {
    console.error('Failed to start LUNARIS server:', err);
    process.exit(1);
  });
}
