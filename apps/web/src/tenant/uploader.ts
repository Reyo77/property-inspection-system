import { API_BASE, ApiError, api, sleep } from '../lib/api';

export type UpKind = 'walkthrough' | 'item' | 'other';
export type Up = {
  key: string; kind: UpKind; itemKey: string; file: File | null; name: string; size: number; mime: string;
  status: 'queued' | 'uploading' | 'done' | 'failed'; sent: number; error: string; serverId: string; durationS: number | null;
  recorded: boolean; startedAt: number; previewUrl: string;
};
type Started = { uploadId: string; name: string; direct: string | null; chunkBytes: number; directChunkBytes: number };
type ChunkRes = { done: true; fileId?: string } | { done: false; next: number };

/** Sends one piece with progress. Resolves with the HTTP status and body text; never rejects (status 0 = network). */
function put(url: string, body: Blob, headers: Record<string, string>, onProgress: (n: number) => void, signal: AbortSignal) {
  return new Promise<{ status: number; text: string }>((resolve) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    for (const [k, v] of Object.entries(headers)) x.setRequestHeader(k, v);
    x.upload.onprogress = (e) => onProgress(e.loaded);
    x.onload = () => resolve({ status: x.status, text: x.responseText });
    x.onerror = x.ontimeout = () => resolve({ status: 0, text: '' });
    x.onabort = () => resolve({ status: -1, text: '' });
    signal.addEventListener('abort', () => x.abort(), { once: true });
    x.timeout = 10 * 60_000;
    x.send(body);
  });
}

/**
 * Upload queue. Files go straight to Google Drive when the server offers a direct session (fastest);
 * if that lane fails, the same upload continues through the server in 8 MB pieces. Interrupted uploads resume.
 */
export class Uploader {
  items: Up[] = [];
  private running = new Map<string, AbortController>();
  constructor(private token: string, private onChange: () => void, private concurrency = 2) {}

  add(u: Omit<Up, 'status' | 'sent' | 'error' | 'serverId' | 'startedAt'>) {
    this.items = [...this.items, { ...u, status: 'queued', sent: 0, error: '', serverId: '', startedAt: 0 }];
    this.onChange(); this.pump();
  }
  restore(list: Up[]) { const have = new Set(this.items.map((u) => u.key)); this.items = [...list.filter((u) => !have.has(u.key)), ...this.items]; this.onChange(); }
  retry(key: string) { this.patch(key, { status: 'queued', error: '' }); this.pump(); }
  setDuration(key: string, d: number | null) { this.patch(key, { durationS: d }); }
  get busy() { return this.items.some((u) => u.status === 'queued' || u.status === 'uploading'); }

  async remove(key: string) {
    const u = this.items.find((x) => x.key === key);
    this.running.get(key)?.abort();
    this.items = this.items.filter((x) => x.key !== key);
    if (u?.previewUrl) URL.revokeObjectURL(u.previewUrl);
    this.onChange();
    if (u?.serverId) await api(`/api/v1/public/uploads/${u.serverId}`, { method: 'DELETE', invite: this.token }).catch(() => undefined);
  }

  private patch(key: string, p: Partial<Up>) {
    this.items = this.items.map((u) => (u.key === key ? { ...u, ...p } : u));
    this.onChange();
  }

  private pump() {
    const order = (u: Up) => (u.kind === 'walkthrough' ? 0 : 1);
    const waiting = this.items.filter((u) => u.status === 'queued').sort((a, b) => order(a) - order(b));
    while (this.running.size < this.concurrency && waiting.length) {
      const u = waiting.shift()!;
      const ctl = new AbortController();
      this.running.set(u.key, ctl);
      this.patch(u.key, { status: 'uploading', startedAt: Date.now() });
      this.run(u.key, ctl.signal)
        .catch((e: unknown) => {
          if (ctl.signal.aborted) return;
          // A refused file starts over on retry; a dropped connection resumes where it stopped.
          const refused = e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429;
          this.patch(u.key, { status: 'failed', error: e instanceof Error ? e.message : String(e), ...(refused ? { serverId: '', sent: 0 } : {}) });
        })
        .finally(() => { this.running.delete(u.key); this.pump(); });
    }
  }

  private cur(key: string) { return this.items.find((u) => u.key === key); }

  private async run(key: string, signal: AbortSignal) {
    const u = this.cur(key)!;
    const file = u.file!;
    let id = u.serverId, direct: string | null = null, chunk = 8 * 1024 * 1024, directChunk = 32 * 1024 * 1024;
    if (!id) {
      const s = await api<Started>('/api/v1/public/uploads', {
        method: 'POST', invite: this.token, retries: 2,
        body: { kind: u.kind, itemKey: u.itemKey, name: u.name, mime: u.mime, size: u.size, durationS: u.durationS ?? undefined, recorded: u.recorded },
      });
      id = s.uploadId; direct = s.direct; chunk = s.chunkBytes; directChunk = s.directChunkBytes;
      this.patch(key, { serverId: id });
    }
    let offset = 0;
    if (u.serverId) { // resuming a retried upload: ask where it stopped
      const st = await api<ChunkRes>(`/api/v1/public/uploads/${id}/status`, { invite: this.token });
      offset = st.done ? u.size : st.next;
    }
    let directFailures = 0, failures = 0;
    while (offset < u.size) {
      if (signal.aborted) return;
      const useDirect = direct !== null && directFailures < 2;
      const size = useDirect ? directChunk : chunk;
      const end = Math.min(offset + size, u.size);
      const base = offset;
      const res = useDirect
        ? await put(direct!, file.slice(base, end), { 'Content-Range': `bytes ${base}-${end - 1}/${u.size}` }, (n) => this.patch(key, { sent: base + n }), signal)
        : await put(`${API_BASE}/api/v1/public/uploads/${id}/chunk`, file.slice(base, end),
            { 'Content-Range': `bytes ${base}-${end - 1}/${u.size}`, 'Content-Type': 'application/octet-stream', 'X-Invite-Token': this.token }, (n) => this.patch(key, { sent: base + n }), signal);
      if (res.status === -1) return;
      if (useDirect && (res.status === 200 || res.status === 201)) { offset = u.size; break; }
      if (useDirect && res.status === 308) { offset = end; failures = 0; continue; }
      if (!useDirect && res.status === 200) {
        const d = (JSON.parse(res.text) as { data: ChunkRes }).data;
        offset = d.done ? u.size : d.next; failures = 0; continue;
      }
      if (!useDirect && res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
        let msg = 'Upload failed';
        try { msg = (JSON.parse(res.text) as { message: string }).message; } catch { /* keep default */ }
        throw new ApiError(res.status, 'UPLOAD', msg);
      }
      // Network problem or server busy: find out what arrived and continue from there.
      if (useDirect) directFailures++; else failures++;
      if (failures > 6) throw new ApiError(0, 'NETWORK', 'Connection problem. Tap Retry.');
      await sleep(Math.min(15_000, 1000 * 2 ** (directFailures + failures)));
      const st = await api<ChunkRes>(`/api/v1/public/uploads/${id}/status`, { invite: this.token, retries: 4 });
      offset = st.done ? u.size : st.next;
      this.patch(key, { sent: offset });
    }
    const done = await api<{ id: string; name: string; durationS: number | null }>(`/api/v1/public/uploads/${id}/complete`, {
      method: 'POST', invite: this.token, retries: 3, body: { durationS: this.cur(key)?.durationS ?? undefined },
    });
    this.patch(key, { status: 'done', sent: u.size, name: done.name, file: null });
  }
}

/** Reads a video's length in the browser; null when the phone/browser cannot tell. */
export function probeDuration(url: string) {
  return new Promise<number | null>((resolve) => {
    const v = document.createElement('video');
    let settled = false;
    const fin = (d: number | null) => { if (!settled) { settled = true; v.removeAttribute('src'); v.load(); resolve(d); } };
    const t = setTimeout(() => fin(null), 8000);
    v.preload = 'metadata'; v.muted = true;
    v.onloadedmetadata = () => { clearTimeout(t); fin(Number.isFinite(v.duration) && v.duration > 0 ? v.duration : null); };
    v.onerror = () => { clearTimeout(t); fin(null); };
    v.src = url;
  });
}
