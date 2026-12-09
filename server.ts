import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApp } from './src/server/app';
import {
  type ParetoRankedScenario,
  rankAndAnalyzeScenarios,
} from './src/server/scenarios/rankScenarios';

export { createApp, rankAndAnalyzeScenarios, type ParetoRankedScenario };

const __filename = fileURLToPath(import.meta.url);

async function startServer() {
  const PORT = 3000;
  const app = await createApp();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LUNARIS server listening on http://0.0.0.0:${PORT}`);
  });
}

// Start server only when invoked directly (so unit & API tests can import safely without opening a port)
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch((err) => {
    console.error('Failed to start LUNARIS server:', err);
    process.exit(1);
  });
}
