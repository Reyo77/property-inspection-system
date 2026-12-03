import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { Ctx } from '../context.js';
import { ensureResources } from '../context.js';
import { OWNER_SCOPES, oauthClient, ownerTokenSource } from '../google/auth.js';
import { googleDrive } from '../google/drive.js';
import { gmailMailer } from '../google/gmail.js';
import { googleSheets } from '../google/sheets.js';
import { clearOpts, cookieOpts } from '../middleware/auth.js';
import { esc } from '../services/emails.js';
import { randomToken, sign, verify } from '../security/crypto.js';

const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#f6f7f5;color:#1d211c;margin:0}main{max-width:620px;margin:40px auto;padding:0 16px}.c{background:#fff;border:1px solid #e2e6df;border-radius:12px;padding:22px}h1{font-size:22px;margin:0 0 12px}a.b{display:inline-block;background:#2f6b2f;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:600}textarea{width:100%;box-sizing:border-box;font:13px ui-monospace,monospace;padding:10px;border:1px solid #cfd6cb;border-radius:8px}ol li{margin:6px 0}.ok{color:#2f6b2f;font-weight:600}.err{color:#b00020;font-weight:600}</style></head><body><main><div class="c">${body}</div></main></body></html>`;

/** One-time connection of the owner's Google account. Only the configured owner account is accepted. */
export function setupRouter(ctx: Ctx) {
  const r = Router();
  const { env } = ctx;
  const redirectUri = `${env.apiPublicUrl}/api/v1/setup/google/callback`;
  const cookie = 'pis_setup';
  r.use(rateLimit({ windowMs: 10 * 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false }));
  r.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

  r.get('/google', (_req, res) => {
    const ready = env.googleClientConfigured;
    res.type('html').send(page('Connect Google', `<h1>Connect Google Drive, Sheets and Gmail</h1>
      <p>This links the inspection system to <b>${esc(env.GOOGLE_OWNER_EMAIL)}</b>. Files are stored in that account's Google Drive and emails are sent from it.</p>
      <p>Status: ${env.googleConnected ? '<span class="ok">Connected</span>' : '<span class="err">Not connected yet</span>'}</p>
      ${ready ? `<p><a class="b" href="/api/v1/setup/google/start">${env.googleConnected ? 'Reconnect' : 'Connect'} Google</a></p><p style="font-size:13px;color:#5d665b">Google will warn that the app is unverified. That is expected for this private app: choose Advanced, then continue.</p>`
        : '<p class="err">The Google client ID and secret are not set on the server yet.</p>'}`));
  });

  r.get('/google/start', async (_req, res, next) => {
    try {
      if (!env.googleClientConfigured) return res.redirect('/api/v1/setup/google');
      const client = oauthClient(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, redirectUri);
      const pkce = await client.generateCodeVerifierAsync();
      const state = randomToken(16);
      res.cookie(cookie, sign({ state, verifier: pkce.codeVerifier }, env.SESSION_SECRET, 600), { ...cookieOpts(env, 600_000), path: '/api/v1/setup' });
      res.redirect(client.generateAuthUrl({
        access_type: 'offline', prompt: 'consent', scope: OWNER_SCOPES, state, login_hint: env.GOOGLE_OWNER_EMAIL, include_granted_scopes: false,
        code_challenge: pkce.codeChallenge, code_challenge_method: 'S256' as never,
      }));
    } catch (e) { next(e); }
  });

  r.get('/google/callback', async (req, res) => {
    const fail = (msg: string) => res.status(400).type('html').send(page('Connection failed', `<h1 class="err">Connection failed</h1><p>${esc(msg)}</p><p><a class="b" href="/api/v1/setup/google">Try again</a></p>`));
    const saved = verify<{ state: string; verifier: string }>((req.cookies as Record<string, string>)[cookie], env.SESSION_SECRET);
    res.clearCookie(cookie, clearOpts(env, '/api/v1/setup'));
    if (!saved || req.query.state !== saved.state) return fail('The sign-in expired or did not start here.');
    if (typeof req.query.code !== 'string') return fail('Google did not grant access.');
    try {
      const client = oauthClient(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, redirectUri);
      const { tokens } = await client.getToken({ code: req.query.code, codeVerifier: saved.verifier });
      const ticket = await client.verifyIdToken({ idToken: String(tokens.id_token), audience: env.GOOGLE_CLIENT_ID });
      const p = ticket.getPayload();
      if (!p?.email_verified || p.email?.toLowerCase() !== env.GOOGLE_OWNER_EMAIL.toLowerCase()) return fail(`Please sign in with ${env.GOOGLE_OWNER_EMAIL}.`);
      const granted = String(tokens.scope ?? '');
      if (!granted.includes('drive.file') || !granted.includes('gmail.send')) return fail('Please allow both Google Drive and Gmail access (tick both boxes).');
      if (!tokens.refresh_token) return fail('Google did not return a long-term key. Remove the app at myaccount.google.com/permissions and try again.');
      const token = ownerTokenSource(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, tokens.refresh_token);
      const ids = await ensureResources({ drive: googleDrive(token), sheets: googleSheets(token), mailer: gmailMailer(token, env.GOOGLE_OWNER_EMAIL) });
      ctx.logger.info({ setup: 'google', rootId: ids.rootId, sheetId: ids.sheetId }, 'google connected');
      res.type('html').send(page('Google connected', `<h1 class="ok">Google connected</h1>
        <p>Drive folder and database are ready in <b>${esc(env.GOOGLE_OWNER_EMAIL)}</b>'s Google Drive (folder "Property Inspection System").</p>
        <p><b>Last step:</b> copy this key into Render. It is shown only once.</p>
        <textarea readonly rows="4">${esc(tokens.refresh_token)}</textarea>
        <ol><li>Render → property-inspection-system → <b>Environment</b> → <b>Edit</b> → <b>Add variable</b>.</li>
        <li>Key: <b>GOOGLE_REFRESH_TOKEN</b>, Value: paste the key above.</li>
        <li>Choose <b>Save and deploy</b>. After about a minute the system is live.</li></ol>`));
    } catch (e) {
      ctx.logger.warn({ err: { message: (e as Error).message } }, 'google setup failed');
      return fail('Google refused the connection. Please try again.');
    }
  });
  return r;
}
