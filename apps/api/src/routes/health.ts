import { Router } from 'express';
import type { Env } from '../config/env.js';

// Public health answers say nothing about configuration values.
export function healthRouter(env: Env) {
  const r = Router();
  r.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
  r.get('/ready', (_req, res) => {
    const ready = env.googleConnected;
    res.status(ready ? 200 : 503).json({ ready });
  });
  return r;
}
