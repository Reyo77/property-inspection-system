import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createLogger } from '../src/logger.js';

const env = loadEnv({ NODE_ENV: 'test', ALLOWED_ORIGINS: 'https://tenant.example.dev', LOG_LEVEL: 'silent' });
const app = createApp(env, createLogger('silent'));

describe('health', () => {
  it('reports ok without configuration details', async () => {
    const r = await request(app).get('/health');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ status: 'ok' });
  });
  it('is not ready until Google is connected', async () => {
    const r = await request(app).get('/ready');
    expect(r.status).toBe(503);
    expect(r.body).toEqual({ ready: false });
  });
});

describe('security headers', () => {
  it('sets request id, CSP and hides the framework', async () => {
    const r = await request(app).get('/health');
    expect(r.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(r.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(r.headers['x-powered-by']).toBeUndefined();
    expect(r.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('cors', () => {
  it('allows the tenant site', async () => {
    const r = await request(app).get('/api/v1/public/config').set('Origin', 'https://tenant.example.dev');
    expect(r.headers['access-control-allow-origin']).toBe('https://tenant.example.dev');
  });
  it('does not allow other sites', async () => {
    const r = await request(app).get('/api/v1/public/config').set('Origin', 'https://evil.example.com');
    expect(r.headers['access-control-allow-origin']).toBeUndefined();
    const pre = await request(app).options('/api/v1/public/config').set('Origin', 'https://evil.example.com');
    expect(pre.status).toBe(403);
  });
});

describe('public config', () => {
  it('returns the standard envelope', async () => {
    const r = await request(app).get('/api/v1/public/config');
    expect(r.status).toBe(200);
    expect(r.body.success).toBe(true);
    expect(r.body.data.languages).toEqual(['en', 'fr']);
    expect(r.body.data.inviteOnly).toBe(true);
    expect(r.body.requestId).toBeTruthy();
  });
});

describe('errors', () => {
  it('unknown API route returns JSON 404', async () => {
    const r = await request(app).get('/api/v1/nope');
    expect(r.status).toBe(404);
    expect(r.body).toMatchObject({ success: false, errorCode: 'NOT_FOUND' });
  });
  it('rejects oversized JSON', async () => {
    const r = await request(app).post('/api/v1/public/config').set('Content-Type', 'application/json').send('{"a":"' + 'x'.repeat(1_200_000) + '"}');
    expect(r.status).toBe(413);
  });
});

describe('config', () => {
  it('refuses production without secrets', () => {
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/SESSION_SECRET/);
  });
  it('never echoes values in errors', () => {
    expect(() => loadEnv({ PORT: 'not-a-port-secret-value' })).toThrow(/PORT/);
    try { loadEnv({ PORT: 'not-a-port-secret-value' }); } catch (e) { expect(String(e)).not.toContain('secret-value'); }
  });
});
