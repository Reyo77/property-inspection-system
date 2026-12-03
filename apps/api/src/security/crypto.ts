import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const keyFrom = (secret: string) => createHash('sha256').update(secret, 'utf8').digest();

/** AES-256-GCM. Output: base64url(iv).base64url(tag).base64url(ciphertext) */
export function encrypt(plain: string, secret: string) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', keyFrom(secret), iv);
  const data = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}
export function decrypt(box: string, secret: string) {
  const [iv, tag, data] = box.split('.').map((p) => Buffer.from(p, 'base64url'));
  if (!iv || !tag || !data) throw new Error('Bad ciphertext');
  const d = createDecipheriv('aes-256-gcm', keyFrom(secret), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString('utf8');
}

/** Signed, expiring value: base64url(json).base64url(hmac). Used for session and OAuth-state cookies. */
export function sign(payload: object, secret: string, ttlSeconds: number) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString('base64url');
  const mac = createHmac('sha256', secret).update(body).digest('base64url');
  return body + '.' + mac;
}
export function verify<T extends object>(token: string | undefined, secret: string): (T & { exp: number }) | null {
  if (!token || !secret) return null;
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  const good = createHmac('sha256', secret).update(body).digest('base64url');
  if (!safeEqual(mac, good)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T & { exp: number };
    return typeof p.exp === 'number' && p.exp > Date.now() / 1000 ? p : null;
  } catch { return null; }
}

/** INS-20261203-K7Q2XM : date + 6 unambiguous random characters. */
export function newReference(now: Date) {
  const abc = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const r = randomBytes(6);
  let tail = '';
  for (const b of r) tail += abc[b % abc.length];
  return 'INS-' + now.toISOString().slice(0, 10).replace(/-/g, '') + '-' + tail;
}
