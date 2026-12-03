import type { NextFunction, Request, Response } from 'express';

export class AppError extends Error {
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

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const known = err instanceof AppError;
  const status = known ? err.status : (err as { status?: number })?.status === 413 ? 413 : 500;
  const code = known ? err.code : status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INTERNAL_ERROR';
  const message = known ? err.message : status === 413 ? 'The request is too large.' : 'Something went wrong. Please try again.';
  if (status >= 500) req.log?.error({ err }, 'request failed');
  res.status(status).json({ success: false, message, errorCode: code, requestId: res.locals.requestId });
}
