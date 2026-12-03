import type { Logger } from 'pino';
import type { Env } from './config/env.js';
import { ownerTokenSource } from './google/auth.js';
import { googleDrive } from './google/drive.js';
import { gmailMailer } from './google/gmail.js';
import { googleSheets } from './google/sheets.js';
import type { Drive, Mailer, Sheets } from './google/types.js';
import { TABS } from './repo/schema.js';
import { Table } from './repo/table.js';

export type Google = { drive: Drive; sheets: Sheets; mailer: Mailer };
export type Store = {
  ids: { rootId: string; submissionsId: string; sheetId: string };
  inspections: Table<'inspections'>; media: Table<'media'>; emails: Table<'emails'>; audit: Table<'audit'>;
};
export type Ctx = { env: Env; logger: Logger; now: () => Date; assetsDir: string; google: Google | null; store: () => Promise<Store> };

const ROOT_NAME = 'Property Inspection System';
const SHEET_NAME = 'Property Inspection Management Database';

/** Finds (or creates once) the app's Drive folders and spreadsheet. Safe to run repeatedly. */
export async function ensureResources(g: Google) {
  const { drive, sheets } = g;
  const rootId = (await drive.findByAppProperty('pisRole', 'root')) ?? (await drive.createFolder(ROOT_NAME, null, { pisRole: 'root' }));
  const submissionsId = (await drive.findByAppProperty('pisRole', 'submissions')) ?? (await drive.createFolder('Submissions', rootId, { pisRole: 'submissions' }));
  const tabs = Object.values(TABS).map((t) => ({ name: t.name, headers: [...t.headers] }));
  let sheetId = await drive.findByAppProperty('pisRole', 'database');
  if (!sheetId) {
    sheetId = await sheets.create(SHEET_NAME, tabs);
    await drive.move(sheetId, rootId);
    await drive.setAppProperties(sheetId, { pisRole: 'database' });
  } else {
    await sheets.ensureTabs(sheetId, tabs);
  }
  return { rootId, submissionsId, sheetId };
}

export function createContext(env: Env, logger: Logger, opts: { assetsDir: string; google?: Google | null; now?: () => Date }): Ctx {
  let google: Google | null = opts.google ?? null;
  if (!google && env.googleConnected) {
    const token = ownerTokenSource(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.GOOGLE_REFRESH_TOKEN);
    google = { drive: googleDrive(token), sheets: googleSheets(token), mailer: gmailMailer(token, `B. Chanda Realty Inc <${env.GOOGLE_OWNER_EMAIL}>`) };
  }
  let pending: Promise<Store> | null = null;
  const store = () => {
    if (!google) return Promise.reject(Object.assign(new Error('Google is not connected'), { code: 'NOT_CONNECTED' }));
    const g = google;
    pending ??= ensureResources(g).then((ids) => ({
      ids,
      inspections: new Table(g.sheets, ids.sheetId, 'inspections'),
      media: new Table(g.sheets, ids.sheetId, 'media'),
      emails: new Table(g.sheets, ids.sheetId, 'emails'),
      audit: new Table(g.sheets, ids.sheetId, 'audit'),
    })).catch((e) => { pending = null; throw e; });
    return pending;
  };
  return { env, logger, now: opts.now ?? (() => new Date()), assetsDir: opts.assetsDir, google, store };
}
