import express, { Router, type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import type { Ctx } from '../context.js';
import { AppError, ok } from '../middleware/errors.js';
import * as svc from '../services/inspections.js';

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => { fn(req, res).catch(next); };
const token = (req: Request) => String(req.headers['x-invite-token'] ?? '');

/** Tenant endpoints. The invitation token travels in a header, never in the URL. */
export function tenantRouter(ctx: Ctx) {
  const r = Router();
  r.use(rateLimit({ windowMs: 10 * 60_000, limit: 1500, standardHeaders: 'draft-8', legacyHeaders: false }));
  r.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  const id = (req: Request) => String(req.params.id);

  r.get('/invitation', wrap(async (req, res) => ok(res, await svc.openInvite(ctx, token(req)))));
  r.put('/draft', wrap(async (req, res) => ok(res, await svc.saveDraft(ctx, token(req), req.body?.draft))));
  r.post('/uploads', wrap(async (req, res) => ok(res, await svc.startUpload(ctx, token(req), req.body ?? {}, req.headers.origin))));
  r.put('/uploads/:id/chunk', express.raw({ type: () => true, limit: '9mb' }), wrap(async (req, res) => {
    const m = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(String(req.headers['content-range'] ?? ''));
    const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!m || !body.length || Number(m[2]) - Number(m[1]) + 1 !== body.length) throw new AppError(400, 'BAD_RANGE', 'Upload piece is malformed.');
    ok(res, await svc.uploadChunk(ctx, token(req), id(req), Number(m[1]), body));
  }));
  r.get('/uploads/:id/status', wrap(async (req, res) => ok(res, await svc.uploadStatus(ctx, token(req), id(req)))));
  r.post('/uploads/:id/complete', wrap(async (req, res) => ok(res, await svc.completeUpload(ctx, token(req), id(req), req.body?.durationS))));
  r.delete('/uploads/:id', wrap(async (req, res) => ok(res, await svc.removeUpload(ctx, token(req), id(req)))));
  r.get('/pdf', wrap(async (req, res) => {
    const f = await svc.tenantPdf_(ctx, token(req));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`);
    res.send(f.data);
  }));
  r.post('/submit', wrap(async (req, res) => ok(res, await svc.submit(ctx, token(req), req.body ?? {}, String(req.headers['user-agent'] ?? '')), 'Your inspection was received successfully.')));
  return r;
}
