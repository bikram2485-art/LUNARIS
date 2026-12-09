import { Router } from 'express';
import { SavedScenario, SimulationInputs, SimulationResponse } from '../../types/simulation';
import { AssistantServiceError, queryMissionAssistant } from '../assistant/geminiAssistant';
import {
  AssistantBodySchema,
  filterValidScenarios,
  formatZodError,
} from '../validation/requestSchemas';

export function createAssistantRouter(): Router {
  const router = Router();

  router.post('/assistant', async (req, res, next) => {
    try {
      const parsed = AssistantBodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: formatZodError(parsed.error, 'Invalid assistant request payload.'),
        });
      }

      const { question, history, context } = parsed.data;
      const sanitizedContext: {
        inputs: SimulationInputs;
        physics: SimulationResponse['physics'];
        ml: SimulationResponse['ml'];
        recommendations: SimulationResponse['recommendations'];
        savedScenarios: SavedScenario[];
      } = {
        inputs: context.inputs,
        physics: context.physics,
        ml: context.ml,
        recommendations: context.recommendations ?? [],
        savedScenarios: filterValidScenarios(context.savedScenarios),
      };

      const reply = await queryMissionAssistant({
        question,
        history: history ?? [],
        context: sanitizedContext,
      });

      res.json({ reply });
    } catch (err: unknown) {
      if (err instanceof AssistantServiceError) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      next(err);
    }
  });

  return router;
}
