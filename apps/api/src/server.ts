import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createContext } from './context.js';
import { createLogger } from './logger.js';
import { processEmails } from './services/emails.js';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);
const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = createContext(env, logger, { assetsDir: path.resolve(here, '../../../assets') });
const app = createApp(env, logger, { ctx, webDist: path.resolve(here, '../../web/dist') });

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, googleConnected: env.googleConnected }, 'server started');
  // On start-up: prepare Drive/Sheets and send any emails left waiting while the server slept.
  if (env.googleConnected) {
    ctx.store().then((s) => processEmails(ctx, s, 10)).catch((e) => logger.warn({ err: { message: (e as Error).message } }, 'startup tasks failed'));
  }
});

function shutdown(signal: string) {
  logger.info({ signal }, 'shutting down');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
