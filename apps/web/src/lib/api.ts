/** Where the API lives. The admin pages are served by the API itself; the public site talks to it across origins. */
const RENDER = 'https://property-inspection-system.onrender.com';
const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
export const API_BASE: string = env.VITE_API_URL ?? (
  typeof window !== 'undefined' && (window.location.hostname.endsWith('onrender.com') || ['localhost', '127.0.0.1'].includes(window.location.hostname)) ? '' : RENDER
);
export const isApiOrigin = API_BASE === '';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields: string[] = []) { super(message); }
}

type Opts = { method?: string; body?: unknown; invite?: string; csrf?: string; timeoutMs?: number; retries?: number };

export async function api<T = unknown>(path: string, o: Opts = {}): Promise<T> {
  const method = o.method ?? 'GET';
  const headers: Record<string, string> = {};
  if (o.body !== undefined) headers['Content-Type'] = 'application/json';
  if (o.invite) headers['X-Invite-Token'] = o.invite;
  if (o.csrf) headers['X-CSRF-Token'] = o.csrf;
  const retries = o.retries ?? (method === 'GET' ? 3 : 0);
  for (let attempt = 0; ; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), o.timeoutMs ?? 90_000);
    try {
      const res = await fetch(API_BASE + path, {
        method, headers, signal: ctl.signal, credentials: isApiOrigin ? 'same-origin' : 'omit', cache: 'no-store',
        ...(o.body !== undefined ? { body: JSON.stringify(o.body) } : {}),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; message?: string; errorCode?: string; fields?: string[] } | null;
      if (res.ok && json?.success) return json.data as T;
      const err = new ApiError(res.status, json?.errorCode ?? 'HTTP_' + res.status, json?.message ?? 'Something went wrong. Please try again.', json?.fields ?? []);
      if ((res.status === 503 || res.status === 502) && attempt < retries) { await sleep(2000 * (attempt + 1)); continue; }
      throw err;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if (attempt < retries) { await sleep(2000 * (attempt + 1)); continue; }
      throw new ApiError(0, 'NETWORK', 'Connection problem. Please check your internet and try again.');
    } finally { clearTimeout(timer); }
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function fmtBytes(n: number) {
  if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
  if (n < 1024 ** 3) return (n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0) + ' MB';
  return (n / 1024 ** 3).toFixed(2) + ' GB';
}
export const fmtDur = (s: number) => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
