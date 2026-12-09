import { Router } from 'express';
import { isAssistantConfigured } from '../assistant/geminiAssistant';
import { ML_DIAGNOSTICS_SNAPSHOT } from '../models/randomForestSurrogate';

export function createHealthRouter(): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'lunaris-engine',
      timestamp: new Date().toISOString(),
      assistantAvailable: isAssistantConfigured(),
    });
  });

  router.get('/ml-diagnostics', (_req, res) => {
    res.json(ML_DIAGNOSTICS_SNAPSHOT);
  });

  return router;
}
