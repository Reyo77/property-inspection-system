import { z } from 'zod';

const list = (v: string | undefined) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  APP_TIMEZONE: z.string().default('America/Montreal'),
  PUBLIC_FRONTEND_URL: z.string().default(''),
  API_PUBLIC_URL: z.string().default(''),
  RENDER_EXTERNAL_URL: z.string().default(''),
  ALLOWED_ORIGINS: z.string().default(''),
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  GOOGLE_REFRESH_TOKEN: z.string().default(''),
  GOOGLE_OWNER_EMAIL: z.string().default(''),
  ADMIN_EMAILS: z.string().default(''),
  ADMIN_NOTIFICATION_EMAIL: z.string().default(''),
  SESSION_SECRET: z.string().default(''),
  ENCRYPTION_KEY: z.string().default(''),
  SETUP_KEY: z.string().default(''),
  MAX_VIDEO_MB: z.coerce.number().int().positive().default(1024),
  MAX_RECORDING_MB: z.coerce.number().int().positive().default(400),
  MAX_ATTACHMENT_MB: z.coerce.number().int().positive().default(300),
  MAX_DAILY_EMAILS: z.coerce.number().int().positive().default(50),
});

export type Env = ReturnType<typeof loadEnv>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env) {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    // Never print values: names only.
    const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error('Invalid configuration: ' + names);
  }
  const e = parsed.data;
  const secretsOk = [e.SESSION_SECRET, e.ENCRYPTION_KEY, e.SETUP_KEY].every((s) => s.length >= 32);
  if (e.NODE_ENV === 'production' && !secretsOk) {
    throw new Error('Invalid configuration: SESSION_SECRET, ENCRYPTION_KEY and SETUP_KEY must be set (32+ characters)');
  }
  return {
    ...e,
    allowedOrigins: list(e.ALLOWED_ORIGINS),
    apiPublicUrl: (e.API_PUBLIC_URL || e.RENDER_EXTERNAL_URL || 'http://localhost:' + e.PORT).replace(/\/$/, ''),
    publicUrl: (e.PUBLIC_FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, ''),
    adminEmails: list(e.ADMIN_EMAILS).map((s) => s.toLowerCase()),
    googleClientConfigured: Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET),
    googleConnected: Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET && e.GOOGLE_REFRESH_TOKEN),
  };
}
