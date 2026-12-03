import type { NextFunction, Request, Response } from 'express';
import type { Env } from '../config/env.js';
import { safeEqual, verify } from '../security/crypto.js';
import { AppError } from './errors.js';

export type Session = { email: string; name: string; sub: string; csrf: string };
export const sessionCookie = (env: Env) => (env.NODE_ENV === 'production' ? '__Host-pis_session' : 'pis_session');
/** Removing a cookie needs the same attributes it was set with (a __Host- cookie is ignored without Secure). */
export const clearOpts = (env: Env, path = '/') => ({ httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax' as const, path });
export const cookieOpts = (env: Env, maxAgeMs: number) => ({ httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/', maxAge: maxAgeMs });

export function requireAdmin(env: Env) {
  return (req: Request, res: Response, next: NextFunction) => {
    const s = verify<Session>((req.cookies as Record<string, string> | undefined)?.[sessionCookie(env)], env.SESSION_SECRET);
    if (!s || !env.adminEmails.includes(s.email.toLowerCase())) return next(new AppError(401, 'UNAUTHORIZED', 'Please sign in.'));
    res.locals.admin = s;
    next();
  };
}

/** Changes need the per-session token in a header and must come from this site. */
export function requireCsrf(env: Env) {
  const own = new URL(env.apiPublicUrl).origin;
  return (req: Request, res: Response, next: NextFunction) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const s = res.locals.admin as Session | undefined;
    const header = String(req.headers['x-csrf-token'] ?? '');
    const origin = req.headers.origin;
    if (!s || !header || !safeEqual(header, s.csrf) || (origin && origin !== own)) return next(new AppError(403, 'FORBIDDEN', 'This request was blocked for your security. Please reload the page.'));
    next();
  };
}
