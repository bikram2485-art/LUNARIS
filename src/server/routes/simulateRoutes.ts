import { Router } from 'express';
import { createInputsForSite } from '../../data/lunarSites';
import { SimulationInputs, SimulationResponse } from '../../types/simulation';
import { runPhysicsSimulation } from '../calculations/physicsEngine';
import { SCIENTIFIC_ASSUMPTIONS, SIMULATION_LIMITATIONS } from '../constants';
import { runMlSurrogatePrediction } from '../models/randomForestSurrogate';
import { generateRecommendations } from '../recommendations/recommendationEngine';
import { filterValidScenarios } from '../validation/requestSchemas';
import { validateSimulationInputs } from '../validation/validateInputs';

export function createSimulateRouter(): Router {
  const router = Router();

  // Note: /api/simulate intentionally avoids response caching because runPhysicsSimulation
  // generates per-run simulationId (Date.now()) and timestampIso (new Date().toISOString())
  // used downstream by pinning, history entries, and exported mission reports.
  router.post('/simulate', (req, res, next) => {
    try {
      const body = req.body;
      if (
        body !== undefined &&
        (typeof body !== 'object' || body === null || Array.isArray(body))
      ) {
        return res.status(400).json({ error: 'Request body must be a JSON object.' });
      }
      const payload = (body ?? {}) as Record<string, unknown>;
      if (
        payload.inputs !== undefined &&
        (typeof payload.inputs !== 'object' ||
          payload.inputs === null ||
          Array.isArray(payload.inputs))
      ) {
        return res.status(400).json({ error: 'inputs must be a JSON object.' });
      }

      const rawInputs: Partial<SimulationInputs> =
        (payload.inputs as Partial<SimulationInputs> | undefined) ??
        createInputsForSite('shackleton_rim');
      const savedScenarios = filterValidScenarios(payload.savedScenarios);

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
      next(err);
    }
  });

  return router;
}
