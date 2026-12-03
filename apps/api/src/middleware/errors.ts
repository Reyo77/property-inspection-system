import type { NextFunction, Request, Response } from 'express';
import { GoogleError } from '../google/types.js';

export class AppError extends Error {
  fields?: string[];
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export function ok(res: Response, data: unknown, message = 'OK') {
  res.json({ success: true, message, data, requestId: res.locals.requestId });
}

export function notFound(_req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, 'NOT_FOUND', 'Not found.'));
}

function classify(err: unknown): { status: number; code: string; message: string; fields?: string[] } {
  if (err instanceof AppError) return { status: err.status, code: err.code, message: err.message, ...(err.fields ? { fields: err.fields } : {}) };
  if ((err as { code?: string })?.code === 'NOT_CONNECTED') return { status: 503, code: 'NOT_CONNECTED', message: 'The service is not ready yet. Please try again later.' };
  if (err instanceof GoogleError) {
    if (err.reason === 'storageQuotaExceeded') return { status: 507, code: 'STORAGE_FULL', message: 'Storage is temporarily full.' };
    if (err.reason === 'session_expired') return { status: 410, code: 'UPLOAD_EXPIRED', message: 'This upload expired. Please add the file again.' };
    if (err.retryable) return { status: 503, code: 'TEMPORARILY_UNAVAILABLE', message: 'Storage is temporarily unavailable. Your information has not been lost; please try again.' };
    if (err.status === 401 || err.reason === 'invalid_grant') return { status: 503, code: 'GOOGLE_AUTH', message: 'The service is temporarily unavailable.' };
    return { status: 502, code: 'STORAGE_ERROR', message: 'Storage refused the request. Please try again.' };
  }
  const s = (err as { status?: number; type?: string })?.status;
  if (s === 413) return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'The request is too large.' };
  if (s === 400 && (err as { type?: string }).type === 'entity.parse.failed') return { status: 400, code: 'BAD_REQUEST', message: 'The request could not be read.' };
  return { status: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' };
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const c = classify(err);
  if (c.status >= 500) req.log?.error({ err: err instanceof GoogleError ? { status: err.status, reason: err.reason } : err }, 'request failed');
  if (c.status === 503) res.setHeader('Retry-After', '30');
  res.status(c.status).json({ success: false, message: c.message, errorCode: c.code, ...(c.fields ? { fields: c.fields } : {}), requestId: res.locals.requestId });
}
