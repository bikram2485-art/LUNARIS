import compression from 'compression';
import express, { Express, Request } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createAssistantRouter } from './routes/assistantRoutes';
import { createCompareRouter } from './routes/compareRoutes';
import { createHealthRouter } from './routes/healthRoutes';
import { createSimulateRouter } from './routes/simulateRoutes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../..');

function extractForwardedClientIp(forwardedHeader: string | undefined): string | null {
  if (!forwardedHeader) return null;
  const match = forwardedHeader.match(/for=("?\[[^\]]+\](?::\d+)?"?|"?[^;,\s"]+"?)/i);
  if (!match?.[1]) return null;
  const raw = match[1].replace(/^"|"$/g, '').trim();
  if (!raw || raw === 'unknown' || raw.startsWith('_')) {
    return null;
  }
  if (raw.startsWith('[')) {
    const endIdx = raw.indexOf(']');
    return endIdx > 1 ? raw.slice(1, endIdx) : null;
  }
  // Strip optional port from IPv4:port while keeping bare IPv6 intact
  const colonCount = (raw.match(/:/g) ?? []).length;
  return colonCount === 1 ? raw.split(':')[0] : raw;
}

function getClientRateLimitKey(req: Request): string {
  const forwardedHeader =
    typeof req.headers.forwarded === 'string' ? req.headers.forwarded : undefined;
  const forwardedIp = extractForwardedClientIp(forwardedHeader);
  const candidateIp = forwardedIp ?? req.ip ?? req.socket?.remoteAddress ?? '127.0.0.1';
  return ipKeyGenerator(candidateIp);
}

export interface CreateAppOptions {
  enableVite?: boolean;
}

export async function createApp(options?: CreateAppOptions): Promise<Express> {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const isTest = process.env.NODE_ENV === 'test';

  // Trust the first reverse-proxy hop (e.g., Cloud Run) for accurate req.ip resolution
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: isProd
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              fontSrc: ['https://fonts.gstatic.com'],
              imgSrc: ["'self'", 'data:'],
              connectSrc: ["'self'"],
            },
          }
        : false,
    }),
  );

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));

  const assistantLimiter = rateLimit({
    windowMs: 60_000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: getClientRateLimitKey,
    message: { error: 'Too many requests. Please try again shortly.' },
  });

  const simulationLimiter = rateLimit({
    windowMs: 60_000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: getClientRateLimitKey,
    message: { error: 'Too many requests. Please try again shortly.' },
  });

  app.use('/api/assistant', assistantLimiter);
  app.use('/api/simulate', simulationLimiter);
  app.use('/api/compare', simulationLimiter);

  app.use('/api', createHealthRouter());
  app.use('/api', createSimulateRouter());
  app.use('/api', createCompareRouter());
  app.use('/api', createAssistantRouter());

  // Catch any unknown /api routes before Vite/SPA fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  const shouldUseVite = options?.enableVite ?? (!isProd && !isTest);

  if (shouldUseVite) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (isProd && options?.enableVite === undefined) {
    const distPath = path.resolve(PROJECT_ROOT, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    if (!fs.existsSync(distPath) || !fs.existsSync(indexHtmlPath)) {
      console.error('Production build not found in dist/. Run npm run build first.');
      process.exit(1);
    }
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(`${path.sep}index.html`)) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    });
  }

  // Final Express error-handling middleware (must be registered last)
  app.use(
    (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (res.headersSent) {
        return next(err);
      }
      console.error('LUNARIS server error:', err);
      const isParseError =
        typeof err === 'object' &&
        err !== null &&
        ((err instanceof SyntaxError && (err as { status?: number }).status === 400) ||
          (err as { type?: string }).type === 'entity.parse.failed');

      if (isParseError) {
        return res.status(400).json({ error: 'Invalid JSON body.' });
      }
      const isTooLarge =
        typeof err === 'object' &&
        err !== null &&
        (err as { type?: string; status?: number }).type === 'entity.too.large';
      if (isTooLarge) {
        return res.status(413).json({ error: 'Request payload exceeds 1 MB limit.' });
      }
      return res.status(500).json({ error: 'Internal server error.' });
    },
  );

  return app;
}
