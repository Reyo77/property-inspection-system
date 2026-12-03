import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { Env } from '../config/env.js';
import { LOGIN_SCOPES, oauthClient } from '../google/auth.js';
import { clearOpts, cookieOpts, requireAdmin, requireCsrf, sessionCookie, type Session } from '../middleware/auth.js';
import { ok } from '../middleware/errors.js';
import { randomToken, sign, verify } from '../security/crypto.js';

const SESSION_HOURS = 12;
const safeNext = (v: unknown) => (typeof v === 'string' && /^\/admin(\/[A-Za-z0-9/_-]*)?$/.test(v) ? v : '/admin');

export function authRouter(env: Env) {
  const r = Router();
  const redirectUri = `${env.apiPublicUrl}/api/v1/auth/google/callback`;
  const stateCookie = 'pis_login';
  r.use(['/google', '/google/callback'], rateLimit({ windowMs: 10 * 60_000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false }));

  r.get('/google', async (req, res, next) => {
    try {
      if (!env.googleClientConfigured) return res.redirect('/admin/login?error=not_configured');
      const client = oauthClient(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, redirectUri);
      const pkce = await client.generateCodeVerifierAsync();
      const state = randomToken(16), nonce = randomToken(16);
      res.cookie(stateCookie, sign({ state, nonce, verifier: pkce.codeVerifier, next: safeNext(req.query.next) }, env.SESSION_SECRET, 600), { ...cookieOpts(env, 600_000), path: '/api/v1/auth' });
      res.redirect(client.generateAuthUrl({ scope: LOGIN_SCOPES, state, nonce, prompt: 'select_account', code_challenge: pkce.codeChallenge, code_challenge_method: 'S256' as never }));
    } catch (e) { next(e); }
  });

  r.get('/google/callback', async (req, res) => {
    const saved = verify<{ state: string; nonce: string; verifier: string; next: string }>((req.cookies as Record<string, string>)[stateCookie], env.SESSION_SECRET);
    res.clearCookie(stateCookie, clearOpts(env, '/api/v1/auth'));
    if (!saved || req.query.state !== saved.state || typeof req.query.code !== 'string') return res.redirect('/admin/login?error=expired');
    try {
      const client = oauthClient(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, redirectUri);
      const { tokens } = await client.getToken({ code: req.query.code, codeVerifier: saved.verifier });
      const ticket = await client.verifyIdToken({ idToken: String(tokens.id_token), audience: env.GOOGLE_CLIENT_ID });
      const p = ticket.getPayload();
      const email = p?.email?.toLowerCase() ?? '';
      if (!p || p.nonce !== saved.nonce || !p.email_verified || !env.adminEmails.includes(email)) return res.redirect('/admin/login?error=not_allowed');
      const s: Session = { email, name: p.name ?? email, sub: p.sub, csrf: randomToken(24) };
      res.cookie(sessionCookie(env), sign(s, env.SESSION_SECRET, SESSION_HOURS * 3600), cookieOpts(env, SESSION_HOURS * 3600_000));
      res.redirect(saved.next);
    } catch {
      res.redirect('/admin/login?error=failed');
    }
  });

  r.get('/me', requireAdmin(env), (_req, res) => {
    const s = res.locals.admin as Session;
    ok(res, { email: s.email, name: s.name, csrf: s.csrf });
  });

  r.post('/logout', requireAdmin(env), requireCsrf(env), (_req, res) => {
    res.clearCookie(sessionCookie(env), clearOpts(env));
    ok(res, { signedOut: true });
  });
  return r;
}
