import { gfetch, type TokenSource } from './http.js';
import { GoogleError, type ChunkResult, type Drive, type FileMeta } from './types.js';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FIELDS = 'id,name,mimeType,size,parents,appProperties,trashed,webViewLink';

function toMeta(j: Record<string, unknown>): FileMeta {
  return {
    id: String(j.id), name: String(j.name ?? ''), mimeType: String(j.mimeType ?? ''), size: Number(j.size ?? 0),
    parents: (j.parents as string[]) ?? [], appProperties: (j.appProperties as Record<string, string>) ?? {},
    trashed: Boolean(j.trashed), webViewLink: String(j.webViewLink ?? ''),
  };
}
const q = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

function parseChunk(res: Response, json: Record<string, unknown> | null): ChunkResult {
  if (res.status === 200 || res.status === 201) return { done: true, fileId: String(json?.id) };
  const range = res.headers.get('range');
  const m = range ? /bytes=0-(\d+)/.exec(range) : null;
  return { done: false, next: m ? Number(m[1]) + 1 : 0 };
}

export function googleDrive(token: TokenSource): Drive {
  const json = async (url: string, init: RequestInit = {}) => (await (await gfetch(token, url, init)).json()) as Record<string, unknown>;
  return {
    async createFolder(name, parentId, appProperties) {
      const j = await json(API + '/files?fields=id', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: parentId ? [parentId] : undefined, appProperties }),
      });
      return String(j.id);
    },
    async findByAppProperty(key, value) {
      const query = `appProperties has { key='${q(key)}' and value='${q(value)}' } and trashed = false`;
      const j = await json(API + '/files?pageSize=5&fields=files(id)&q=' + encodeURIComponent(query));
      const files = (j.files as { id: string }[]) ?? [];
      return files[0]?.id ?? null;
    },
    async createFile(name, mimeType, data, parentId, appProperties) {
      const boundary = 'pis' + Math.random().toString(36).slice(2);
      const head = Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [parentId], appProperties })}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`);
      const tail = Buffer.from(`\r\n--${boundary}--`);
      const j = await json(UPLOAD + '/files?uploadType=multipart&fields=' + FIELDS, {
        method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body: new Uint8Array(Buffer.concat([head, data, tail])),
      });
      return toMeta(j);
    },
    async updateFile(id, data, mimeType) {
      await gfetch(token, UPLOAD + '/files/' + encodeURIComponent(id) + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': mimeType }, body: new Uint8Array(data) });
    },
    async readFile(id, range) {
      const headers: Record<string, string> = range ? { Range: `bytes=${range[0]}-${range[1]}` } : {};
      const res = await gfetch(token, API + '/files/' + encodeURIComponent(id) + '?alt=media', { headers });
      return Buffer.from(await res.arrayBuffer());
    },
    async meta(id) { return toMeta(await json(API + '/files/' + encodeURIComponent(id) + '?fields=' + FIELDS)); },
    async rename(id, name) {
      await gfetch(token, API + '/files/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
    },
    async move(id, toParent) {
      const m = await this.meta(id);
      const url = API + '/files/' + encodeURIComponent(id) + '?addParents=' + encodeURIComponent(toParent) + (m.parents.length ? '&removeParents=' + encodeURIComponent(m.parents.join(',')) : '');
      await gfetch(token, url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    },
    async trash(id) {
      await gfetch(token, API + '/files/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) });
    },
    async setAppProperties(id, props) {
      await gfetch(token, API + '/files/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ appProperties: props }) });
    },
    async startUpload({ name, mimeType, size, parentId, appProperties, origin }) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mimeType, 'X-Upload-Content-Length': String(size) };
      if (origin) headers.Origin = origin;
      const res = await gfetch(token, UPLOAD + '/files?uploadType=resumable&fields=' + FIELDS, { method: 'POST', headers, body: JSON.stringify({ name, parents: [parentId], appProperties }) });
      const location = res.headers.get('location');
      if (!location) throw new GoogleError(502, 'no_location', 'Google did not open an upload session');
      return location;
    },
    async putChunk(session, start, total, body) {
      const end = start + body.length - 1;
      const res = await fetch(session, { method: 'PUT', headers: { 'Content-Range': `bytes ${start}-${end}/${total}` }, body: new Uint8Array(body), signal: AbortSignal.timeout(300_000) });
      if (res.status === 404 || res.status === 410) throw new GoogleError(res.status, 'session_expired', 'The upload session expired');
      if (![200, 201, 308].includes(res.status)) throw new GoogleError(res.status, 'chunk_failed', 'Upload piece failed (' + res.status + ')');
      return parseChunk(res, res.status === 308 ? null : ((await res.json()) as Record<string, unknown>));
    },
    async uploadStatus(session, total) {
      const res = await fetch(session, { method: 'PUT', headers: { 'Content-Range': `bytes */${total}` }, signal: AbortSignal.timeout(60_000) });
      if (res.status === 404 || res.status === 410) throw new GoogleError(res.status, 'session_expired', 'The upload session expired');
      if (![200, 201, 308].includes(res.status)) throw new GoogleError(res.status, 'status_failed', 'Upload status failed (' + res.status + ')');
      return parseChunk(res, res.status === 308 ? null : ((await res.json()) as Record<string, unknown>));
    },
    async quota() {
      const j = await json(API + '/about?fields=storageQuota');
      const s = (j.storageQuota as Record<string, string>) ?? {};
      return { limit: s.limit ? Number(s.limit) : null, usage: Number(s.usage ?? 0) };
    },
  };
}
