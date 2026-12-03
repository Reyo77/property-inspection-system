import { Router } from 'express';
import type { Env } from '../config/env.js';
import { ok } from '../middleware/errors.js';
import { COMPANY } from '../company.js';

export function publicRouter(env: Env) {
  const r = Router();
  r.get('/config', (_req, res) => {
    ok(res, {
      company: COMPANY,
      languages: ['en', 'fr'],
      inviteOnly: true,
      limits: { videoMb: env.MAX_VIDEO_MB, recordingMb: env.MAX_RECORDING_MB, attachmentMb: env.MAX_ATTACHMENT_MB },
      available: env.googleConnected,
    });
  });
  return r;
}
