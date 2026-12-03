// In-memory Google stand-ins for automated tests. Never used in production.
import { randomUUID } from 'node:crypto';
import { GoogleError, type ChunkResult, type Drive, type FileMeta, type Mail, type Mailer, type Sheets } from './types.js';

type Stored = FileMeta & { data: Buffer };
type Session = { name: string; mimeType: string; size: number; parentId: string; appProperties: Record<string, string>; parts: Buffer[]; got: number; fileId?: string; origin?: string };

export function memoryDrive(opts: { quotaLimit?: number } = {}) {
  const files = new Map<string, Stored>();
  const sessions = new Map<string, Session>();
  const add = (m: Omit<Stored, 'id' | 'webViewLink' | 'trashed'>) => {
    const id = 'f_' + randomUUID().slice(0, 12);
    const f: Stored = { ...m, id, trashed: false, webViewLink: 'https://drive.google.com/file/d/' + id + '/view' };
    files.set(id, f);
    return f;
  };
  const get = (id: string) => { const f = files.get(id); if (!f) throw new GoogleError(404, 'notFound', 'File not found'); return f; };
  const finish = (s: Session): ChunkResult => {
    if (!s.fileId) s.fileId = add({ name: s.name, mimeType: s.mimeType, size: s.size, parents: [s.parentId], appProperties: s.appProperties, data: Buffer.concat(s.parts) }).id;
    return { done: true, fileId: s.fileId };
  };
  const drive: Drive & { files: Map<string, Stored>; sessions: Map<string, Session>; register: (id: string, name: string, mimeType: string) => void } = {
    files, sessions,
    register(id, name, mimeType) { files.set(id, { id, name, mimeType, size: 0, parents: [], appProperties: {}, trashed: false, webViewLink: '', data: Buffer.alloc(0) }); },
    async createFolder(name, parentId, appProperties) {
      return add({ name, mimeType: 'application/vnd.google-apps.folder', size: 0, parents: parentId ? [parentId] : [], appProperties: appProperties ?? {}, data: Buffer.alloc(0) }).id;
    },
    async findByAppProperty(key, value) {
      for (const f of files.values()) if (!f.trashed && f.appProperties[key] === value) return f.id;
      return null;
    },
    async createFile(name, mimeType, data, parentId, appProperties) {
      const { data: _d, ...meta } = add({ name, mimeType, size: data.length, parents: [parentId], appProperties: appProperties ?? {}, data });
      return meta;
    },
    async updateFile(id, data) { const f = get(id); f.data = data; f.size = data.length; },
    async readFile(id, range) { const f = get(id); return range ? f.data.subarray(range[0], range[1] + 1) : f.data; },
    async meta(id) { const { data: _d, ...m } = get(id); return m; },
    async rename(id, name) { get(id).name = name; },
    async move(id, to) { get(id).parents = [to]; },
    async trash(id) { get(id).trashed = true; },
    async setAppProperties(id, props) { Object.assign(get(id).appProperties, props); },
    async startUpload({ name, mimeType, size, parentId, appProperties, origin }) {
      const id = 'https://upload.example/session/' + randomUUID();
      sessions.set(id, { name, mimeType, size, parentId, appProperties, parts: [], got: 0, ...(origin ? { origin } : {}) });
      return id;
    },
    async putChunk(session, start, total, body) {
      const s = sessions.get(session); if (!s) throw new GoogleError(404, 'session_expired', 'expired');
      if (total !== s.size) throw new GoogleError(400, 'bad_total', 'size mismatch');
      if (start !== s.got) return s.got >= s.size ? finish(s) : { done: false, next: s.got };
      s.parts.push(Buffer.from(body)); s.got += body.length;
      return s.got >= s.size ? finish(s) : { done: false, next: s.got };
    },
    async uploadStatus(session) {
      const s = sessions.get(session); if (!s) throw new GoogleError(404, 'session_expired', 'expired');
      return s.got >= s.size ? finish(s) : { done: false, next: s.got };
    },
    async quota() {
      let usage = 0; for (const f of files.values()) usage += f.size;
      return { limit: opts.quotaLimit ?? 15 * 1024 ** 3, usage };
    },
  };
  return drive;
}

/** Pass the fake Drive so new spreadsheets also appear as Drive files, like in real Google. */
export function memorySheets(drive?: { register: (id: string, name: string, mimeType: string) => void }) {
  const books = new Map<string, Map<string, string[][]>>();
  const book = (id: string) => { const b = books.get(id); if (!b) throw new GoogleError(404, 'notFound', 'Spreadsheet not found'); return b; };
  const sheets: Sheets & { books: typeof books } = {
    books,
    async create(title, tabs) {
      const id = 's_' + randomUUID().slice(0, 12);
      books.set(id, new Map(tabs.map((t) => [t.name, [t.headers.slice()]])));
      drive?.register(id, title, 'application/vnd.google-apps.spreadsheet');
      return id;
    },
    async ensureTabs(id, tabs) {
      const b = book(id);
      for (const t of tabs) { const rows = b.get(t.name); if (!rows) b.set(t.name, [t.headers.slice()]); else rows[0] = t.headers.slice(); }
    },
    async read(id, tab) { return (book(id).get(tab) ?? []).map((r) => r.slice()); },
    async append(id, tab, rows) { const t = book(id).get(tab); if (!t) throw new GoogleError(400, 'noTab', 'no tab'); t.push(...rows.map((r) => r.slice())); },
    async writeRow(id, tab, rowNumber, values) { const t = book(id).get(tab); if (!t) throw new GoogleError(400, 'noTab', 'no tab'); while (t.length < rowNumber) t.push([]); t[rowNumber - 1] = values.slice(); },
  };
  return sheets;
}

export function memoryMailer() {
  const sent: Mail[] = [];
  let failNext = 0;
  const mailer: Mailer & { sent: Mail[]; failNext: (n: number) => void } = {
    sent,
    failNext: (n) => { failNext = n; },
    async send(mail) {
      if (failNext > 0) { failNext--; throw new GoogleError(503, 'backendError', 'Gmail unavailable'); }
      sent.push(mail);
      return { id: 'm_' + sent.length };
    },
  };
  return mailer;
}
