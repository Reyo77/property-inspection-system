import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import type { Env } from './config/env.js';
import { createContext, type Ctx } from './context.js';
import { corsAllowlist } from './middleware/cors.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { requestId } from './middleware/requestId.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { healthRouter } from './routes/health.js';
import { publicRouter } from './routes/public.js';
import { setupRouter } from './routes/setup.js';
import { tenantRouter } from './routes/tenant.js';

export function createApp(env: Env, logger: Logger, opts: { webDist?: string; ctx?: Ctx; assetsDir?: string } = {}) {
  const ctx = opts.ctx ?? createContext(env, logger, { assetsDir: opts.assetsDir ?? path.resolve('assets') });
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render puts exactly one proxy in front of the service

  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => String(res.locals.requestId ?? ''),
      serializers: {
        // Paths only: query strings can carry one-time codes.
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
          formAction: ["'self'"],
        },
      },
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.use(corsAllowlist(env.allowedOrigins));
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.use(healthRouter(env));
  app.use('/api/v1/public', publicRouter(env));
  app.use('/api/v1/public', tenantRouter(ctx));
  app.use('/api/v1/setup', setupRouter(ctx));
  app.use('/api/v1/auth', authRouter(env));
  app.use('/api/v1/admin', adminRouter(ctx));
  app.use('/api', notFound);

  // The same web bundle serves the private admin pages from this origin.
  if (opts.webDist && fs.existsSync(path.join(opts.webDist, 'index.html'))) {
    const index = path.join(opts.webDist, 'index.html');
    app.use(express.static(opts.webDist, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api\/).*/, (_req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(index); });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
