import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createContext } from '../src/context.js';
import { memoryDrive, memoryMailer, memorySheets } from '../src/google/fakes.js';
import { createLogger } from '../src/logger.js';
import { sign } from '../src/security/crypto.js';

export const ASSETS = path.resolve(import.meta.dirname, '../../../assets');
export const SECRET = 's'.repeat(40);

export function setup(over: Record<string, string> = {}) {
  const env = loadEnv({
    NODE_ENV: 'test', LOG_LEVEL: 'silent', SESSION_SECRET: SECRET, ENCRYPTION_KEY: 'e'.repeat(40), SETUP_KEY: 'k'.repeat(40),
    ALLOWED_ORIGINS: 'https://tenant.example.dev', PUBLIC_FRONTEND_URL: 'https://tenant.example.dev', API_PUBLIC_URL: 'https://api.example.dev',
    ADMIN_EMAILS: 'boss@example.com', ADMIN_NOTIFICATION_EMAIL: 'notify@example.com', GOOGLE_OWNER_EMAIL: 'owner@example.com',
    GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'csecret', ...over,
  });
  const drive = memoryDrive(), sheets = memorySheets(drive), mailer = memoryMailer();
  let now = new Date('2026-12-03T15:00:00Z');
  const clock = { set: (d: Date) => { now = d; } };
  const logger = createLogger('silent');
  const ctx = createContext(env, logger, { assetsDir: ASSETS, google: { drive, sheets, mailer }, now: () => now });
  const app = createApp(env, logger, { ctx });
  const admin = (email = 'boss@example.com') => {
    const csrf = 'c'.repeat(32);
    return { cookie: 'pis_session=' + sign({ email, name: 'Boss', sub: '1', csrf }, SECRET, 3600), csrf };
  };
  return { env, app, ctx, drive, sheets, mailer, admin, clock };
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'latin1'), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };

/** A real PNG (black line on transparent) of the given size. */
export function png(w = 200, h = 60) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let x = 0; x < w; x++) { const y = Math.floor(h / 2); raw[y * (w * 4 + 1) + 1 + x * 4 + 3] = 255; }
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export const pngDataUrl = (w?: number, h?: number) => 'data:image/png;base64,' + png(w, h).toString('base64');
export const mp4 = (size = 300_000) => { const b = Buffer.alloc(size, 7); b.write('\x00\x00\x00\x18ftypisom', 0, 'latin1'); return b; };
export const jpeg = (size = 50_000) => { const b = Buffer.alloc(size, 1); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; return b; };

export const answers = (over: Record<string, unknown> = {}) => ({
  name: 'Jean Tremblay', email: 'jean@example.com', address: '1234 Rue Sainte-Catherine O, Apt 5', lang: 'en', inspectionDate: '2026-12-03', agree: true,
  items: { stove: { condition: 'maint', comment: 'Back-left burner does not heat' }, fridge: { condition: 'good' }, dishwasher: { condition: 'good' }, washer: { condition: 'good' }, dryer: { condition: 'good' }, hvac: { condition: 'good' }, water_tank: { condition: 'good' }, dehumidifier: { condition: 'na' }, blinds: { condition: 'good' } },
  signature: pngDataUrl(), ...over,
});
