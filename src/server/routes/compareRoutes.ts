import { Router } from 'express';
import { SavedScenario } from '../../types/simulation';
import { rankAndAnalyzeScenarios } from '../scenarios/rankScenarios';
import {
  CompareBodySchema,
  formatZodError,
  SavedScenarioSchema,
} from '../validation/requestSchemas';

export function createCompareRouter(): Router {
  const router = Router();

  router.post('/compare', (req, res, next) => {
    try {
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return res.status(400).json({ error: 'Request body must be a JSON object.' });
      }

      const parsedTop = CompareBodySchema.safeParse(body);
      if (!parsedTop.success) {
        return res.status(400).json({
          error: formatZodError(parsedTop.error, 'Invalid comparison request payload.'),
        });
      }

      const { scenarios: rawScenarios, objective, weights } = parsedTop.data;
      const validatedScenarios: SavedScenario[] = [];

      for (let i = 0; i < rawScenarios.length; i++) {
        const item = rawScenarios[i];
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          return res.status(400).json({ error: `Scenario at index ${i} must be an object.` });
        }
        const obj = item as Record<string, unknown>;
        if (!obj.physics || typeof obj.physics !== 'object' || Array.isArray(obj.physics)) {
          return res
            .status(400)
            .json({ error: `Scenario at index ${i} is missing physics results.` });
        }
        if (!obj.inputs || typeof obj.inputs !== 'object' || Array.isArray(obj.inputs)) {
          return res
            .status(400)
            .json({ error: `Scenario at index ${i} is missing simulation inputs.` });
        }
        const parsedScenario = SavedScenarioSchema.safeParse(item);
        if (!parsedScenario.success) {
          const detail = parsedScenario.error.issues[0];
          const pathLabel = detail?.path?.join('.') || 'fields';
          return res.status(400).json({
            error: `Scenario at index ${i} has invalid ${pathLabel}: ${detail?.message ?? 'validation failed.'}`,
          });
        }
        validatedScenarios.push(item as SavedScenario);
      }

      const result = rankAndAnalyzeScenarios(validatedScenarios, objective, weights);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
