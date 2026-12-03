import { GoogleError } from './types.js';

export type TokenSource = () => Promise<string>;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** fetch with Google auth, bounded retries (429/5xx/network) with backoff and jitter. */
export async function gfetch(token: TokenSource, url: string, init: RequestInit & { retries?: number; raw?: boolean } = {}): Promise<Response> {
  const retries = init.retries ?? 3;
  for (let attempt = 0; ; attempt++) {
    let res: Response | null = null;
    let networkError: unknown = null;
    try {
      const headers = new Headers(init.headers);
      headers.set('Authorization', 'Bearer ' + (await token()));
      res = await fetch(url, { ...init, headers, signal: AbortSignal.timeout(120_000) });
    } catch (e) {
      networkError = e;
    }
    const retryable = networkError || (res && (res.status === 429 || res.status >= 500));
    if (retryable && attempt < retries) {
      await sleep(Math.min(8000, 400 * 2 ** attempt) + Math.random() * 300);
      continue;
    }
    if (networkError) throw new GoogleError(0, 'network', 'Google could not be reached');
    const r = res as Response;
    if (!r.ok && r.status !== 308) {
      let reason = 'http_' + r.status;
      try { const j = (await r.clone().json()) as { error?: { errors?: { reason?: string }[]; status?: string } }; reason = j.error?.errors?.[0]?.reason || j.error?.status || reason; } catch { /* not json */ }
      throw new GoogleError(r.status, reason, 'Google request failed (' + r.status + ' ' + reason + ')');
    }
    return r;
  }
}
