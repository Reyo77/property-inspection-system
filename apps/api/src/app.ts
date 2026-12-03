import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import type { Env } from './config/env.js';
import { corsAllowlist } from './middleware/cors.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { requestId } from './middleware/requestId.js';
import { healthRouter } from './routes/health.js';
import { publicRouter } from './routes/public.js';

export function createApp(env: Env, logger: Logger, webDist?: string) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render puts exactly one proxy in front of the service

  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => String(res.locals.requestId ?? ''),
      serializers: {
        // Paths only: query strings can carry invitation or session tokens.
        req: (req: { method: string; url: string }) => ({ method: req.method, path: String(req.url).split('?')[0] }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
      autoLogging: { ignore: (req) => req.url === '/health' },
    }),
  );
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'", 'blob:'],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
        },
      },
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.use(corsAllowlist(env.allowedOrigins));
  app.use(express.json({ limit: '200kb' }));

  app.use(healthRouter(env));
  app.use('/api/v1/public', publicRouter(env));
  app.use('/api', notFound);

  // The same web bundle also serves the private admin pages from this origin.
  if (webDist && fs.existsSync(path.join(webDist, 'index.html'))) {
    app.use(express.static(webDist, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api\/).*/, (_req, res) => { res.sendFile(path.join(webDist, 'index.html')); });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
