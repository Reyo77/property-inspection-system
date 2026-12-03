import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { sign } from '../src/security/crypto.js';
import { SECRET, answers, jpeg, mp4, setup } from './helpers.js';

type S = ReturnType<typeof setup>;
let s: S;
beforeEach(() => { s = setup(); });

async function invite(sendEmail = true, over: Record<string, unknown> = {}) {
  const a = s.admin();
  const r = await request(s.app).post('/api/v1/admin/invitations').set('Cookie', a.cookie).set('X-CSRF-Token', a.csrf).set('Origin', 'https://api.example.dev')
    .send({ name: 'Jean Tremblay', email: 'jean@example.com', address: '1234 Rue Sainte-Catherine O, Apt 5', lang: 'en', sendEmail, ...over });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const token = String(r.body.data.link).split('/i/')[1]!.split('?')[0]!;
  return { ...r.body.data, token };
}
async function upload(token: string, kind: string, data: Buffer, name: string, extra: Record<string, unknown> = {}) {
  const st = await request(s.app).post('/api/v1/public/uploads').set('X-Invite-Token', token).send({ kind, name, size: data.length, mime: '', ...extra });
  if (st.status !== 200) return st;
  const id = st.body.data.uploadId;
  const put = await request(s.app).put(`/api/v1/public/uploads/${id}/chunk`).set('X-Invite-Token', token).set('Content-Range', `bytes 0-${data.length - 1}/${data.length}`).set('Content-Type', 'application/octet-stream').send(data);
  expect(put.status).toBe(200);
  return request(s.app).post(`/api/v1/public/uploads/${id}/complete`).set('X-Invite-Token', token).send({ durationS: extra.durationS });
}

describe('admin access', () => {
  it('blocks without a session, without CSRF token, and from another site', async () => {
    expect((await request(s.app).get('/api/v1/admin/inspections')).status).toBe(401);
    const a = s.admin();
    expect((await request(s.app).post('/api/v1/admin/invitations').set('Cookie', a.cookie).send({})).status).toBe(403);
    expect((await request(s.app).post('/api/v1/admin/invitations').set('Cookie', a.cookie).set('X-CSRF-Token', a.csrf).set('Origin', 'https://evil.example').send({})).status).toBe(403);
    const other = s.admin('stranger@example.com');
    expect((await request(s.app).get('/api/v1/admin/inspections').set('Cookie', other.cookie)).status).toBe(401);
    expect((await request(s.app).get('/api/v1/auth/me').set('Cookie', a.cookie)).body.data.email).toBe('boss@example.com');
  });
});

describe('sign out (production cookies)', () => {
  it('removes the secure session cookie with matching attributes', async () => {
    const p = setup({ NODE_ENV: 'production' });
    const cookie = '__Host-pis_session=' + sign({ email: 'boss@example.com', name: 'B', sub: '1', csrf: 'c'.repeat(32) }, SECRET, 3600);
    const r = await request(p.app).post('/api/v1/auth/logout').set('Cookie', cookie).set('X-CSRF-Token', 'c'.repeat(32));
    expect(r.status).toBe(200);
    const sc = String(r.headers['set-cookie']);
    expect(sc).toMatch(/__Host-pis_session=;/);
    expect(sc).toMatch(/Secure/);
    expect(sc).toMatch(/Path=\//);
    expect(sc).toMatch(/Expires=Thu, 01 Jan 1970/);
  });
});

describe('invitations', () => {
  it('creates a link, emails it, and stores only a fingerprint of the token', async () => {
    const inv = await invite();
    expect(inv.link).toMatch(/^https:\/\/tenant\.example\.dev\/i\/[A-Za-z0-9_-]{43}$/);
    expect(inv.emailed).toBe(true);
    expect(s.mailer.sent[0]!.to).toBe('jean@example.com');
    expect(s.mailer.sent[0]!.html).toContain(inv.link);
    const book = [...s.sheets.books.values()][0]!;
    expect(JSON.stringify(book.get('Inspections'))).not.toContain(inv.token);
    expect(inv.reference).toMatch(/^INS-20261203-[2-9A-Z]{6}$/);
  });
  it('rejects unknown and expired links', async () => {
    const inv = await invite(false);
    expect((await request(s.app).get('/api/v1/public/invitation').set('X-Invite-Token', 'x'.repeat(43))).status).toBe(404);
    s.clock.set(new Date('2027-02-01T00:00:00Z'));
    const r = await request(s.app).get('/api/v1/public/invitation').set('X-Invite-Token', inv.token);
    expect(r.status).toBe(410);
    expect(r.body.errorCode).toBe('INVITE_EXPIRED');
  });
  it('validates admin input', async () => {
    const a = s.admin();
    const r = await request(s.app).post('/api/v1/admin/invitations').set('Cookie', a.cookie).set('X-CSRF-Token', a.csrf).send({ name: '', address: '' });
    expect(r.status).toBe(422);
  });
});

describe('tenant flow', () => {
  it('opens, saves a draft, uploads, submits, and the landlord countersigns', async () => {
    const inv = await invite();
    const open = await request(s.app).get('/api/v1/public/invitation').set('X-Invite-Token', inv.token);
    expect(open.status).toBe(200);
    expect(open.body.data).toMatchObject({ name: 'Jean Tremblay', lang: 'en', status: 'INVITED' });

    expect((await request(s.app).put('/api/v1/public/draft').set('X-Invite-Token', inv.token).send({ draft: { step: 2 } })).status).toBe(200);
    expect((await request(s.app).get('/api/v1/public/invitation').set('X-Invite-Token', inv.token)).body.data.draft).toEqual({ step: 2 });

    // submit without a video is refused
    const noVideo = await request(s.app).post('/api/v1/public/submit').set('X-Invite-Token', inv.token).send(answers());
    expect(noVideo.body.errorCode).toBe('VIDEO_REQUIRED');

    const vid = await upload(inv.token, 'walkthrough', mp4(), 'walk.mp4', { durationS: 42 });
    expect(vid.status, JSON.stringify(vid.body)).toBe(200);
    expect(vid.body.data).toMatchObject({ kind: 'walkthrough', name: 'Walkthrough video 1.mp4', durationS: 42 });
    const photo = await upload(inv.token, 'item', jpeg(), 'IMG_1.JPG', { itemKey: 'stove' });
    expect(photo.status).toBe(200);
    expect(photo.body.data.name).toBe('Stove – 1.jpg');

    const bad = await request(s.app).post('/api/v1/public/submit').set('X-Invite-Token', inv.token).send(answers({ items: { stove: { condition: 'maint', comment: '' } } }));
    expect(bad.status).toBe(422);
    expect(bad.body.fields).toContain('items.stove.comment');
    expect(bad.body.fields).toContain('items.fridge');

    const done = await request(s.app).post('/api/v1/public/submit').set('X-Invite-Token', inv.token).send(answers());
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    expect(done.body.data.reference).toBe(inv.reference);
    const mine = await request(s.app).get('/api/v1/public/pdf').set('X-Invite-Token', inv.token);
    expect(mine.status).toBe(200);
    expect(mine.headers['content-type']).toBe('application/pdf');
    const again = await request(s.app).post('/api/v1/public/submit').set('X-Invite-Token', inv.token).send(answers());
    expect(again.body.data.already).toBe(true);

    const pdfs = [...s.drive.files.values()].filter((f) => f.mimeType === 'application/pdf' && !f.trashed);
    expect(pdfs).toHaveLength(1);
    expect(pdfs[0]!.name).toBe(`Move-in inspection – ${inv.reference} (tenant signed).pdf`);
    const doc = await PDFDocument.load(pdfs[0]!.data);
    expect(doc.getPageCount()).toBe(2);
    const manifest = [...s.drive.files.values()].find((f) => f.name === 'submission.json')!;
    const m = JSON.parse(manifest.data.toString());
    expect(m.items.stove).toEqual({ condition: 'maint', comment: 'Back-left burner does not heat' });
    expect(m.media).toHaveLength(2);

    const kinds = s.mailer.sent.map((x) => x.to + ':' + (x.attachments?.length ?? 0));
    expect(kinds).toEqual(['jean@example.com:0', 'jean@example.com:1', 'notify@example.com:0']);
    expect(s.mailer.sent[2]!.subject).toBe(`[Property Inspection] New Submission - ${inv.reference}`);

    // the link is closed for changes after submitting
    const late = await request(s.app).post('/api/v1/public/uploads').set('X-Invite-Token', inv.token).send({ kind: 'other', name: 'x.jpg', size: 10 });
    expect(late.status).toBe(409);

    const a = s.admin();
    const list = await request(s.app).get('/api/v1/admin/inspections').set('Cookie', a.cookie);
    expect(list.body.data[0]).toMatchObject({ reference: inv.reference, status: 'SUBMITTED', videos: 1, photos: 1 });
    const det = await request(s.app).get(`/api/v1/admin/inspections/${inv.id}`).set('Cookie', a.cookie);
    expect(det.body.data.answers.tenant.name).toBe('Jean Tremblay');
    expect(det.body.data.media).toHaveLength(2);
    const pdf = await request(s.app).get(`/api/v1/admin/inspections/${inv.id}/pdf`).set('Cookie', a.cookie).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on('data', (d: Buffer) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); });
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');

    const cs = await request(s.app).post(`/api/v1/admin/inspections/${inv.id}/countersign`).set('Cookie', a.cookie).set('X-CSRF-Token', a.csrf).send({ landlordName: 'Saikat Chanda', signature: answers().signature });
    expect(cs.status, JSON.stringify(cs.body)).toBe(200);
    const live = [...s.drive.files.values()].filter((f) => f.mimeType === 'application/pdf' && !f.trashed);
    expect(live.map((f) => f.name)).toEqual([`Move-in inspection – ${inv.reference} (signed by both).pdf`]);
    expect(s.mailer.sent.at(-1)!.subject).toContain('signed by both parties');
    const twice = await request(s.app).post(`/api/v1/admin/inspections/${inv.id}/countersign`).set('Cookie', a.cookie).set('X-CSRF-Token', a.csrf).send({ landlordName: 'X', signature: answers().signature });
    expect(twice.status).toBe(409);
  });

  it('fills the French form', async () => {
    const inv = await invite(false, { lang: 'fr' });
    await upload(inv.token, 'walkthrough', mp4(), 'v.mov', { durationS: 30 });
    const r = await request(s.app).post('/api/v1/public/submit').set('X-Invite-Token', inv.token).send(answers({ lang: 'fr', name: 'Priya Shah 🏠', items: { ...answers().items, blinds: { condition: 'maint', comment: 'Un store est cassé — chambre' } } }));
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const pdf = [...s.drive.files.values()].find((f) => f.mimeType === 'application/pdf')!;
    expect(pdf.name).toContain('signé par le locataire');
  });
});

describe('walkthrough length', () => {
  it('rejects a known-short video but accepts one whose length the phone could not read', async () => {
    const inv = await invite(false);
    await upload(inv.token, 'walkthrough', mp4(), 'short.mp4', { durationS: 8 });
    const short = await request(s.app).post('/api/v1/public/submit').set('X-Invite-Token', inv.token).send(answers());
    expect(short.body.errorCode).toBe('VIDEO_REQUIRED');
    await upload(inv.token, 'walkthrough', mp4(), 'unknown.mov');
    const r = await request(s.app).post('/api/v1/public/submit').set('X-Invite-Token', inv.token).send(answers({ address: 'Somewhere else' }));
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const m = JSON.parse([...s.drive.files.values()].find((f) => f.name === 'submission.json')!.data.toString());
    expect(m.tenant.address).toBe('1234 Rue Sainte-Catherine O, Apt 5');
  });
});

describe('upload safety', () => {
  it('rejects wrong types, sizes, disguised files, and other tenants', async () => {
    const inv = await invite(false), other = await invite(false);
    const t = inv.token;
    expect((await request(s.app).post('/api/v1/public/uploads').set('X-Invite-Token', t).send({ kind: 'other', name: 'virus.exe', size: 100 })).status).toBe(415);
    expect((await request(s.app).post('/api/v1/public/uploads').set('X-Invite-Token', t).send({ kind: 'walkthrough', name: 'pic.jpg', size: 100 })).status).toBe(415);
    expect((await request(s.app).post('/api/v1/public/uploads').set('X-Invite-Token', t).send({ kind: 'walkthrough', name: 'big.mp4', size: 2 * 1024 ** 3 })).status).toBe(413);
    expect((await request(s.app).post('/api/v1/public/uploads').set('X-Invite-Token', t).send({ kind: 'walkthrough', name: 'rec.webm', size: 500 * 1024 ** 2, recorded: true })).status).toBe(413);
    const fake = await upload(t, 'other', Buffer.from('<html>not a video</html>'.padEnd(2000, ' ')), 'clip.mp4');
    expect(fake.status).toBe(415);
    expect(fake.body.errorCode).toBe('FILE_CONTENT_MISMATCH');
    expect([...s.drive.files.values()].filter((f) => f.name === 'Other 1.mp4' && f.trashed)).toHaveLength(1);
    const st = await request(s.app).post('/api/v1/public/uploads').set('X-Invite-Token', t).send({ kind: 'other', name: 'a.jpg', size: 1000 });
    const id = st.body.data.uploadId;
    expect((await request(s.app).get(`/api/v1/public/uploads/${id}/status`).set('X-Invite-Token', other.token)).status).toBe(404);
    expect((await request(s.app).delete(`/api/v1/public/uploads/${id}`).set('X-Invite-Token', other.token)).status).toBe(404);
  });
  it('offers the direct lane only to the tenant site', async () => {
    const inv = await invite(false);
    const ok = await request(s.app).post('/api/v1/public/uploads').set('X-Invite-Token', inv.token).set('Origin', 'https://tenant.example.dev').send({ kind: 'other', name: 'a.jpg', size: 1000 });
    expect(ok.body.data.direct).toMatch(/^https:\/\/upload\.example/);
    expect([...s.drive.sessions.values()].at(-1)!.origin).toBe('https://tenant.example.dev');
    const no = await request(s.app).post('/api/v1/public/uploads').set('X-Invite-Token', inv.token).send({ kind: 'other', name: 'b.jpg', size: 1000 });
    expect(no.body.data.direct).toBeNull();
    const media = [...s.sheets.books.values()][0]!.get('Media')!;
    expect(JSON.stringify(media)).not.toContain('upload.example'); // stored encrypted
  });
  it('rejects malformed pieces', async () => {
    const inv = await invite(false);
    const st = await request(s.app).post('/api/v1/public/uploads').set('X-Invite-Token', inv.token).send({ kind: 'other', name: 'a.jpg', size: 1000 });
    const r = await request(s.app).put(`/api/v1/public/uploads/${st.body.data.uploadId}/chunk`).set('X-Invite-Token', inv.token).set('Content-Range', 'bytes 0-9/1000').set('Content-Type', 'application/octet-stream').send(Buffer.alloc(5));
    expect(r.status).toBe(400);
    const past = await request(s.app).put(`/api/v1/public/uploads/${st.body.data.uploadId}/chunk`).set('X-Invite-Token', inv.token).set('Content-Range', 'bytes 995-1004/1010').set('Content-Type', 'application/octet-stream').send(Buffer.alloc(10));
    expect(past.status).toBe(416);
  });
});

describe('emails', () => {
  it('schedules a retry when Gmail is down and sends on manual retry', async () => {
    s.mailer.failNext(1);
    const inv = await invite(true);
    expect(inv.emailed).toBe(false);
    const a = s.admin();
    const det = await request(s.app).get(`/api/v1/admin/inspections/${inv.id}`).set('Cookie', a.cookie);
    const email = det.body.data.emails[0];
    expect(email.status).toBe('RETRY_SCHEDULED');
    const retry = await request(s.app).post(`/api/v1/admin/emails/${email.id}/retry`).set('Cookie', a.cookie).set('X-CSRF-Token', a.csrf);
    expect(retry.body.data.status).toBe('SENT');
  });
});

describe('formula safety', () => {
  it('stores spreadsheet-looking names as plain text', async () => {
    const inv = await invite(false, { name: '=HYPERLINK("http://evil","x")' });
    const book = [...s.sheets.books.values()][0]!;
    const row = book.get('Inspections')!.find((r) => r[0] === inv.id)!;
    expect(row[4]).toBe('=HYPERLINK("http://evil","x")');
  });
});
