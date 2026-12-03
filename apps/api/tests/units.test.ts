import { describe, expect, it, vi } from 'vitest';
import { buildMime } from '../src/google/mime.js';
import { googleSheets } from '../src/google/sheets.js';
import { decrypt, encrypt, sign, verify } from '../src/security/crypto.js';
import { esc } from '../src/services/emails.js';
import { dataUrlPng, sniff } from '../src/services/files.js';
import { prettyDate } from '../src/services/pdf.js';
import { jpeg, mp4, png } from './helpers.js';

describe('crypto', () => {
  it('encrypts and detects tampering', () => {
    const box = encrypt('secret value', 'k'.repeat(32));
    expect(decrypt(box, 'k'.repeat(32))).toBe('secret value');
    expect(() => decrypt(box, 'x'.repeat(32))).toThrow();
  });
  it('signed values expire and resist tampering', () => {
    const t = sign({ a: 1 }, 'secret', 60);
    expect(verify<{ a: number }>(t, 'secret')?.a).toBe(1);
    expect(verify(t, 'other')).toBeNull();
    expect(verify(t.replace(/^./, 'x'), 'secret')).toBeNull();
    expect(verify(sign({ a: 1 }, 'secret', -1), 'secret')).toBeNull();
  });
});

describe('files', () => {
  it('recognises real photos and videos', () => {
    expect(sniff(jpeg(100))?.family).toBe('image');
    expect(sniff(png())?.family).toBe('image');
    expect(sniff(mp4(100))?.family).toBe('video');
    expect(sniff(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(dataUrlPng('data:image/png;base64,' + png().toString('base64'))).not.toBeNull();
    expect(dataUrlPng('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
  });
});

describe('email', () => {
  it('escapes HTML and refuses header injection', () => {
    expect(esc('<b>"x"&\'')).toBe('&lt;b&gt;&quot;x&quot;&amp;&#39;');
    expect(() => buildMime({ to: 'a@b.co\r\nBcc: evil@x.co', subject: 's', html: 'h', text: 't' }, 'me@x.co')).toThrow();
    const m = buildMime({ to: 'a@b.co', subject: 'Inspection d’emménagement\r\nBcc: x', html: '<p>h</p>', text: 't', attachments: [{ filename: 'a".pdf', mimeType: 'application/pdf', data: Buffer.from('%PDF') }] }, 'me@x.co');
    expect(m).not.toMatch(/^Bcc:/m);
    expect(m).toContain('Subject: =?UTF-8?B?');
    expect(m).toContain('filename="a.pdf"');
  });
});

describe('sheets client', () => {
  it('always writes values as plain text (RAW)', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => { calls.push(url); return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }); });
    const sh = googleSheets(async () => 'tok');
    await sh.append('sid', 'Inspections', [['=1+1']]);
    await sh.writeRow('sid', 'Inspections', 3, ['a', 'b']);
    vi.unstubAllGlobals();
    expect(calls.every((u) => u.includes('valueInputOption=RAW'))).toBe(true);
    expect(calls[1]).toContain(encodeURIComponent("'Inspections'!A3:B3"));
  });
});

describe('dates', () => {
  it('formats like the paper form', () => {
    expect(prettyDate('2026-12-01', 'fr')).toBe('1er décembre 2026');
    expect(prettyDate('2026-12-03', 'en')).toBe('December 3, 2026');
  });
});
