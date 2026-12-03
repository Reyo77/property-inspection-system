import { Router } from 'express';
import type { Ctx } from '../context.js';
import { requireAdmin, requireCsrf, type Session } from '../middleware/auth.js';
import { ok } from '../middleware/errors.js';
import * as svc from '../services/inspections.js';
import { processEmails } from '../services/emails.js';

const wrap = (fn: (req: import('express').Request, res: import('express').Response) => Promise<unknown>) =>
  (req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) => { fn(req, res).catch(next); };

export function adminRouter(ctx: Ctx) {
  const r = Router();
  r.use(requireAdmin(ctx.env), requireCsrf(ctx.env));
  r.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  const who = (res: import('express').Response) => (res.locals.admin as Session).email;
  const id = (req: import('express').Request) => String(req.params.id);

  r.get('/overview', wrap(async (_req, res) => ok(res, await svc.overview(ctx))));
  r.get('/inspections', wrap(async (_req, res) => ok(res, await svc.list(ctx))));
  r.get('/inspections/:id', wrap(async (req, res) => ok(res, await svc.detail(ctx, id(req)))));
  r.get('/inspections/:id/pdf', wrap(async (req, res) => {
    const f = await svc.pdfFor(ctx, id(req));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(f.data);
  }));
  r.post('/invitations', wrap(async (req, res) => ok(res, await svc.createInvite(ctx, req.body ?? {}, who(res)), 'Link created')));
  r.post('/inspections/:id/renew-invite', wrap(async (req, res) => ok(res, await svc.renewInvite(ctx, id(req), req.body?.sendEmail === true, who(res)))));
  r.post('/inspections/:id/countersign', wrap(async (req, res) => ok(res, await svc.countersign(ctx, id(req), req.body ?? {}, who(res)), 'Signed')));
  r.post('/inspections/:id/archive', wrap(async (req, res) => ok(res, await svc.archive(ctx, id(req), who(res)))));
  r.post('/inspections/:id/restore', wrap(async (req, res) => ok(res, await svc.archive(ctx, id(req), who(res), true))));
  r.post('/emails/:id/retry', wrap(async (req, res) => ok(res, await svc.retryEmail(ctx, id(req), who(res)))));
  r.post('/maintenance/process-emails', wrap(async (_req, res) => ok(res, await processEmails(ctx, await ctx.store(), 10))));
  return r;
}
