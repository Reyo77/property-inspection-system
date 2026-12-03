// Local end-to-end server: the real app and web bundle, with in-memory Google stand-ins. Test use only.
import fs from 'node:fs';
import express from 'express';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createContext } from '../src/context.js';
import { memoryDrive, memoryMailer, memorySheets } from '../src/google/fakes.js';
import { createLogger } from '../src/logger.js';
import { sign } from '../src/security/crypto.js';

const port = Number(process.env.E2E_PORT ?? 10777);
const origin = `http://localhost:${port}`;
const secret = 'e2e-session-secret-'.padEnd(40, 'x');
const env = loadEnv({
  NODE_ENV: 'test', LOG_LEVEL: 'warn', PORT: String(port), SESSION_SECRET: secret, ENCRYPTION_KEY: 'k'.repeat(40), SETUP_KEY: 's'.repeat(40),
  ALLOWED_ORIGINS: 'https://tenant.example.dev', PUBLIC_FRONTEND_URL: origin, API_PUBLIC_URL: origin,
  ADMIN_EMAILS: 'saichandaconsult@gmail.com', ADMIN_NOTIFICATION_EMAIL: 'b.chandarealtyinc@hotmail.com', GOOGLE_OWNER_EMAIL: 'vatsalharkhani3@gmail.com',
  GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'x',
});
const logger = createLogger('warn');
const drive = memoryDrive(), sheets = memorySheets(drive), mailer = memoryMailer();
const root = path.resolve(import.meta.dirname, '../../..');
const ctx = createContext(env, logger, { assetsDir: path.join(root, 'assets'), google: { drive, sheets, mailer } });
const app = createApp(env, logger, { ctx, webDist: path.join(root, 'apps/web/dist') });
// Test-only peek at what was "stored" and "emailed" (separate port).
const peek = express();
peek.get('/__e2e/state', (_req, res) => {
  res.json({
    files: [...drive.files.values()].map((f) => ({ name: f.name, mimeType: f.mimeType, size: f.size, trashed: f.trashed })),
    mails: mailer.sent.map((m) => ({ to: m.to, subject: m.subject, attachments: m.attachments?.map((a) => a.filename) ?? [] })),
  });
});
peek.get('/__e2e/file', (req, res) => {
  const f = [...drive.files.values()].find((x) => x.name === req.query.name && !x.trashed);
  if (!f) return res.status(404).end();
  res.type(f.mimeType).send(f.data);
});
peek.listen(port + 1);
app.listen(port, () => {
  const cookie = sign({ email: 'saichandaconsult@gmail.com', name: 'Saikat Chanda', sub: '1', csrf: 'c'.repeat(32) }, secret, 3600);
  fs.writeFileSync('/tmp/e2e-cookie.txt', cookie);
  console.log('e2e server on ' + origin);
});
