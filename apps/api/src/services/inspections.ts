import { randomUUID } from 'node:crypto';
import {
  ALLOWED_EXT, CONDITION_KEYS, ITEMS, LIMITS, STATUS, cleanEmail, cleanLine, cleanText, isImage, isVideo,
  type Condition, type Lang, type MediaKind,
} from '@pis/shared';
import type { Ctx, Store } from '../context.js';
import { AppError } from '../middleware/errors.js';
import { SCHEMA_VERSION, type Row } from '../repo/schema.js';
import { decrypt, encrypt, newReference, randomToken, sha256 } from '../security/crypto.js';
import { processEmails, queueEmail } from './emails.js';
import { dataUrlPng, extOf, pngSize, sniff } from './files.js';
import { landlordPdf, stamp, templateBytes, tenantPdf } from './pdf.js';

const INVITE_DAYS = 30;
const MB = 1024 * 1024;
const RESERVE_BYTES = 1024 * MB; // keep 1 GB free in the Google account

const locks = new Map<string, Promise<unknown>>();
async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  locks.set(key, run.catch(() => undefined));
  try { return await run; } finally { if (locks.get(key) === run) locks.delete(key); }
}
const timeLimit = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

export async function audit(ctx: Ctx, store: Store, actor: string, action: string, entityId: string, detail = '') {
  try {
    await store.audit.insert({ id: randomUUID(), at: ctx.now().toISOString(), actor, action, entity_id: entityId, detail: cleanLine(detail, 300) });
  } catch (e) { ctx.logger.warn({ err: e, action }, 'audit write failed'); }
}

const linkFor = (ctx: Ctx, token: string, lang: Lang) => `${ctx.env.publicUrl}/i/${token}${lang === 'fr' ? '?lang=fr' : ''}`;

// ---------------------------------------------------------------- invitations
export async function createInvite(ctx: Ctx, input: { name?: unknown; email?: unknown; address?: unknown; lang?: unknown; sendEmail?: unknown }, actor: string) {
  const name = cleanLine(input.name, LIMITS.maxNameChars), address = cleanLine(input.address, LIMITS.maxAddressChars);
  const rawEmail = String(input.email ?? '').trim(), email = rawEmail ? cleanEmail(rawEmail) : '';
  if (!name || !address) throw new AppError(422, 'VALIDATION_ERROR', 'Tenant name and apartment address are required.');
  if (rawEmail && !email) throw new AppError(422, 'VALIDATION_ERROR', 'The tenant email address does not look right.');
  const lang: Lang = input.lang === 'fr' ? 'fr' : 'en';
  const store = await ctx.store();
  const now = ctx.now(), token = randomToken(32), id = randomUUID(), reference = newReference(now);
  await store.inspections.insert({
    id, reference, status: STATUS.INVITED, lang, tenant_name: name, tenant_email: email, address,
    invite_token_hash: sha256(token), invite_expires_at: new Date(now.getTime() + INVITE_DAYS * 864e5).toISOString(),
    created_at: now.toISOString(), created_by: actor, updated_at: now.toISOString(),
    video_count: '0', photo_count: '0', total_bytes: '0', schema_version: SCHEMA_VERSION,
  });
  const link = linkFor(ctx, token, lang);
  let emailed = false;
  if (input.sendEmail === true && email) {
    const job = await queueEmail(ctx, store, 'invite', id, email, { link });
    emailed = (await processEmails(ctx, store, 1, job.id)).sent > 0;
  }
  await audit(ctx, store, actor, 'invite.create', id, reference);
  return { id, reference, link, emailed };
}

export async function renewInvite(ctx: Ctx, id: string, sendEmail: boolean, actor: string) {
  const store = await ctx.store();
  const row = await mustGet(store, id);
  if (row.status !== STATUS.INVITED) throw new AppError(409, 'ALREADY_SUBMITTED', 'This inspection was already submitted.');
  const token = randomToken(32), now = ctx.now();
  await store.inspections.update(id, { invite_token_hash: sha256(token), invite_expires_at: new Date(now.getTime() + INVITE_DAYS * 864e5).toISOString(), updated_at: now.toISOString() });
  const link = linkFor(ctx, token, row.lang as Lang);
  let emailed = false;
  if (sendEmail && row.tenant_email) {
    const job = await queueEmail(ctx, store, 'invite', id, row.tenant_email, { link });
    emailed = (await processEmails(ctx, store, 1, job.id)).sent > 0;
  }
  await audit(ctx, store, actor, 'invite.renew', id, row.reference);
  return { link, emailed };
}

async function mustGet(store: Store, id: string) {
  const row = (await store.inspections.get(id)) ?? (await store.inspections.get(id, true));
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Inspection not found.');
  return row;
}

async function byToken(ctx: Ctx, token: string) {
  if (!/^[A-Za-z0-9_-]{30,64}$/.test(token)) throw new AppError(404, 'INVITE_NOT_FOUND', 'This link is not valid. Please contact B. Chanda Realty for a new one.');
  const store = await ctx.store(), hash = sha256(token);
  const row = (await store.inspections.find((r) => r.invite_token_hash === hash)) ?? (await store.inspections.find((r) => r.invite_token_hash === hash, true));
  if (!row || row.status === STATUS.ARCHIVED) throw new AppError(404, 'INVITE_NOT_FOUND', 'This link is not valid. Please contact B. Chanda Realty for a new one.');
  if (row.status === STATUS.INVITED && row.invite_expires_at < ctx.now().toISOString()) throw new AppError(410, 'INVITE_EXPIRED', 'This link has expired. Please contact B. Chanda Realty for a new one.');
  return { store, row };
}
const mustBeOpen = (row: Row<'inspections'>) => { if (row.status !== STATUS.INVITED) throw new AppError(409, 'ALREADY_SUBMITTED', 'This inspection was already submitted.'); };

async function ensureFolder(ctx: Ctx, store: Store, row: Row<'inspections'>) {
  if (row.drive_folder_id) return row.drive_folder_id;
  const drive = ctx.google!.drive;
  const id = (await drive.findByAppProperty('pisInspection', row.id)) ??
    (await drive.createFolder(cleanLine(`${row.reference} – ${row.address}`, 120), store.ids.submissionsId, { pisInspection: row.id }));
  await store.inspections.update(row.id, { drive_folder_id: id, updated_at: ctx.now().toISOString() });
  row.drive_folder_id = id;
  return id;
}

const publicMedia = (m: Row<'media'>) => ({ id: m.id, kind: m.kind, itemKey: m.item_key, name: m.stored_name, size: Number(m.size_bytes), durationS: m.duration_s ? Number(m.duration_s) : null, mime: m.mime_type });

export async function openInvite(ctx: Ctx, token: string) {
  const { store, row } = await byToken(ctx, token);
  if (!row.opened_at) await store.inspections.update(row.id, { opened_at: ctx.now().toISOString() });
  let draft: unknown = null;
  if (row.status === STATUS.INVITED && row.draft_file_id) {
    try { draft = JSON.parse((await ctx.google!.drive.readFile(row.draft_file_id)).toString('utf8')); } catch { draft = null; }
  }
  const media = (await store.media.all()).filter((m) => m.inspection_id === row.id && m.status === 'DONE').map(publicMedia);
  return {
    reference: row.reference, status: row.status, lang: row.lang, name: row.tenant_name, email: row.tenant_email, address: row.address,
    submittedAt: row.submitted_at || null, draft, uploads: media,
    limits: { videoMb: ctx.env.MAX_VIDEO_MB, recordingMb: ctx.env.MAX_RECORDING_MB, attachmentMb: ctx.env.MAX_ATTACHMENT_MB, minVideoSeconds: LIMITS.minVideoSeconds },
  };
}

export async function saveDraft(ctx: Ctx, token: string, draft: unknown) {
  const { store, row } = await byToken(ctx, token);
  mustBeOpen(row);
  const json = JSON.stringify(draft ?? {});
  if (json.length > 64 * 1024) throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'The draft is too large.');
  return withLock(row.id, async () => {
    const fresh = await mustGet(store, row.id);
    const folder = await ensureFolder(ctx, store, fresh);
    const data = Buffer.from(json, 'utf8');
    if (fresh.draft_file_id) await ctx.google!.drive.updateFile(fresh.draft_file_id, data, 'application/json');
    else {
      const f = await ctx.google!.drive.createFile('draft.json', 'application/json', data, folder, { pisDraft: row.id });
      await store.inspections.update(row.id, { draft_file_id: f.id, updated_at: ctx.now().toISOString() });
    }
    return { saved: true };
  });
}

// ---------------------------------------------------------------- uploads
export async function startUpload(ctx: Ctx, token: string, input: { kind?: unknown; itemKey?: unknown; name?: unknown; mime?: unknown; size?: unknown; durationS?: unknown; recorded?: unknown }, origin: string | undefined) {
  const { store, row } = await byToken(ctx, token);
  mustBeOpen(row);
  const kind = String(input.kind) as MediaKind;
  if (!['walkthrough', 'item', 'other'].includes(kind)) throw new AppError(422, 'VALIDATION_ERROR', 'Unknown upload type.');
  const itemKey = kind === 'item' ? String(input.itemKey ?? '') : '';
  const item = ITEMS.find((i) => i.key === itemKey);
  if (kind === 'item' && !item) throw new AppError(422, 'VALIDATION_ERROR', 'Unknown appliance.');
  const name = cleanLine(input.name, 200) || 'file';
  const ext = extOf(name), byExt = ALLOWED_EXT[ext] ?? '';
  const declared = String(input.mime ?? '').toLowerCase();
  const mime = isImage(declared) || isVideo(declared) ? declared : byExt;
  if (!mime || !byExt) throw new AppError(415, 'UNSUPPORTED_TYPE', 'This file type is not supported. Please choose a photo (JPG, PNG, HEIC) or a video (MP4, MOV, WEBM).');
  const video = isVideo(mime);
  if (kind === 'walkthrough' && !video) throw new AppError(415, 'UNSUPPORTED_TYPE', 'The walkthrough must be a video.');
  const size = Number(input.size);
  const maxMb = video ? (input.recorded === true ? ctx.env.MAX_RECORDING_MB : ctx.env.MAX_VIDEO_MB) : ctx.env.MAX_ATTACHMENT_MB;
  if (!Number.isFinite(size) || size <= 0) throw new AppError(422, 'VALIDATION_ERROR', 'The file is empty.');
  if (size > maxMb * MB) throw new AppError(413, 'FILE_TOO_LARGE', `This file is larger than the ${maxMb} MB limit.`);
  const mine = (await store.media.all(true)).filter((m) => m.inspection_id === row.id && m.status !== 'REMOVED' && m.status !== 'FAILED');
  if (mine.length >= LIMITS.maxFilesPerInspection) throw new AppError(422, 'TOO_MANY_FILES', 'You have reached the maximum number of files.');
  if (video && mine.filter((m) => isVideo(m.mime_type)).length >= LIMITS.maxVideosPerInspection) throw new AppError(422, 'TOO_MANY_FILES', 'You have reached the maximum number of videos.');
  const q = await ctx.google!.drive.quota();
  if (q.limit !== null && q.usage + size + RESERVE_BYTES > q.limit) throw new AppError(507, 'STORAGE_FULL', 'Storage is temporarily full. Please contact B. Chanda Realty.');
  const folder = await withLock(row.id, async () => ensureFolder(ctx, store, await mustGet(store, row.id)));
  const n = mine.filter((m) => m.kind === kind && m.item_key === itemKey).length + 1;
  const stored = kind === 'walkthrough' ? `Walkthrough video ${n}.${ext}` : kind === 'item' ? `${item!.en} – ${n}.${ext}` : `Other ${n}.${ext}`;
  const id = randomUUID();
  const direct = origin && ctx.env.allowedOrigins.includes(origin) ? origin : undefined;
  const session = await ctx.google!.drive.startUpload({ name: stored, mimeType: mime, size, parentId: folder, appProperties: { pisInspection: row.id, pisMedia: id }, ...(direct ? { origin: direct } : {}) });
  const now = ctx.now().toISOString();
  const duration = Number(input.durationS);
  await store.media.insert({
    id, inspection_id: row.id, kind, item_key: itemKey, original_name: name, stored_name: stored, mime_type: mime, size_bytes: String(size),
    duration_s: Number.isFinite(duration) && duration > 0 ? String(Math.round(duration)) : '', session: encrypt(session, ctx.env.ENCRYPTION_KEY),
    status: 'UPLOADING', created_at: now, updated_at: now,
  });
  return { uploadId: id, name: stored, direct: direct ? session : null, chunkBytes: LIMITS.chunkBytes, directChunkBytes: LIMITS.directChunkBytes };
}

async function mediaFor(ctx: Ctx, token: string, uploadId: string) {
  const { store, row } = await byToken(ctx, token);
  const m = (await store.media.get(uploadId)) ?? (await store.media.get(uploadId, true));
  if (!m || m.inspection_id !== row.id) throw new AppError(404, 'UPLOAD_NOT_FOUND', 'Upload not found.');
  return { store, row, m };
}

export async function uploadChunk(ctx: Ctx, token: string, uploadId: string, start: number, body: Buffer) {
  const { row, m } = await mediaFor(ctx, token, uploadId);
  mustBeOpen(row);
  if (m.status !== 'UPLOADING') throw new AppError(409, 'UPLOAD_CLOSED', 'This upload is no longer open.');
  const size = Number(m.size_bytes);
  if (!Number.isInteger(start) || start < 0 || start + body.length > size) throw new AppError(416, 'BAD_RANGE', 'Upload range does not match the file.');
  return ctx.google!.drive.putChunk(decrypt(m.session, ctx.env.ENCRYPTION_KEY), start, size, body);
}

export async function uploadStatus(ctx: Ctx, token: string, uploadId: string) {
  const { m } = await mediaFor(ctx, token, uploadId);
  if (m.status === 'DONE') return { done: true as const, fileId: m.drive_file_id };
  return ctx.google!.drive.uploadStatus(decrypt(m.session, ctx.env.ENCRYPTION_KEY), Number(m.size_bytes));
}

export async function completeUpload(ctx: Ctx, token: string, uploadId: string, durationS?: unknown) {
  const { store, row, m } = await mediaFor(ctx, token, uploadId);
  if (m.status === 'DONE') return publicMedia(m);
  mustBeOpen(row);
  const drive = ctx.google!.drive;
  const st = await drive.uploadStatus(decrypt(m.session, ctx.env.ENCRYPTION_KEY), Number(m.size_bytes));
  if (!st.done) throw new AppError(409, 'UPLOAD_INCOMPLETE', 'The upload is not finished yet.');
  const meta = await drive.meta(st.fileId);
  const head = await drive.readFile(st.fileId, [0, 63]);
  const kind = sniff(head);
  const wantVideo = isVideo(m.mime_type);
  const sameFolder = meta.parents.includes(row.drive_folder_id);
  if (!sameFolder || meta.size !== Number(m.size_bytes) || !kind || (kind.family === 'video') !== wantVideo) {
    await drive.trash(st.fileId).catch(() => undefined);
    await store.media.update(m.id, { status: 'FAILED', drive_file_id: st.fileId, updated_at: ctx.now().toISOString() });
    throw new AppError(415, 'FILE_CONTENT_MISMATCH', 'This file could not be read as a photo or video. Please choose another file.');
  }
  const d = Number(durationS);
  const updated = await store.media.update(m.id, {
    status: 'DONE', drive_file_id: st.fileId, session: '', updated_at: ctx.now().toISOString(),
    ...(Number.isFinite(d) && d > 0 ? { duration_s: String(Math.round(d)) } : {}),
  });
  return publicMedia(updated);
}

export async function removeUpload(ctx: Ctx, token: string, uploadId: string) {
  const { store, row, m } = await mediaFor(ctx, token, uploadId);
  mustBeOpen(row);
  if (m.drive_file_id) await ctx.google!.drive.trash(m.drive_file_id).catch(() => undefined);
  await store.media.update(m.id, { status: 'REMOVED', session: '', updated_at: ctx.now().toISOString() });
  return { removed: true };
}

// ---------------------------------------------------------------- submit
type Answers = { name: string; email: string; address: string; lang: Lang; inspectionDate: string; items: Record<string, { condition: Condition; comment: string }>; signature: Buffer };

function validateSubmit(body: Record<string, unknown>, now: Date): Answers {
  const errors: string[] = [];
  const name = cleanLine(body.name, LIMITS.maxNameChars), email = cleanEmail(body.email), address = cleanLine(body.address, LIMITS.maxAddressChars);
  if (!name) errors.push('name');
  if (!email) errors.push('email');
  if (!address) errors.push('address');
  const lang: Lang = body.lang === 'fr' ? 'fr' : 'en';
  const date = String(body.inspectionDate ?? '');
  const t = Date.parse(date + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(t) || Math.abs(t - now.getTime()) > 400 * 864e5) errors.push('inspectionDate');
  const itemsIn = (body.items ?? {}) as Record<string, { condition?: unknown; comment?: unknown }>;
  const items: Answers['items'] = {};
  for (const it of ITEMS) {
    const a = itemsIn[it.key] ?? {};
    const condition = String(a.condition ?? '') as Condition;
    const comment = cleanText(a.comment, LIMITS.maxCommentChars);
    if (!CONDITION_KEYS.includes(condition)) errors.push('items.' + it.key);
    else if (condition === 'maint' && !comment) errors.push('items.' + it.key + '.comment');
    items[it.key] = { condition, comment };
  }
  if (body.agree !== true) errors.push('agree');
  const sig = dataUrlPng(body.signature);
  const dims = sig ? pngSize(sig) : null;
  if (!sig || !dims || sig.length > 600 * 1024 || dims.w < 40 || dims.h < 15) errors.push('signature');
  if (errors.length) throw Object.assign(new AppError(422, 'VALIDATION_ERROR', 'Some answers are missing or invalid.'), { fields: errors });
  return { name, email, address, lang, inspectionDate: date, items, signature: sig! };
}

export async function submit(ctx: Ctx, token: string, body: Record<string, unknown>, userAgent: string) {
  const { store, row: first } = await byToken(ctx, token);
  return withLock(first.id, async () => {
    const row = await mustGet(store, first.id);
    if (row.status !== STATUS.INVITED) return { reference: row.reference, submittedAt: row.submitted_at, already: true };
    const now = ctx.now();
    const a = validateSubmit({ ...body, address: row.address || body.address }, now); // the landlord's address is kept as written
    const done = (await store.media.all(true)).filter((m) => m.inspection_id === row.id && m.status === 'DONE');
    const walk = done.filter((m) => m.kind === 'walkthrough');
    // Same rule as the paper-era form: some phones cannot report a video's length, so only reject when every length is known and too short.
    const known = walk.every((m) => Number(m.duration_s) > 0);
    const seconds = walk.reduce((t, m) => t + Number(m.duration_s || 0), 0);
    if (!walk.length || (known && seconds < LIMITS.minVideoSeconds)) {
      throw Object.assign(new AppError(422, 'VIDEO_REQUIRED', `A walkthrough video of at least ${LIMITS.minVideoSeconds} seconds is required.`), { fields: ['walkthrough'] });
    }
    const drive = ctx.google!.drive;
    const folder = await ensureFolder(ctx, store, row);
    // A receipt from an earlier attempt that crashed half-way is reused instead of making a second one.
    const existingManifest = await drive.findByAppProperty('pisManifest', row.id);
    const submittedAt = now.toISOString();
    let pdfId: string, manifestId: string;
    if (existingManifest) {
      const prev = JSON.parse((await drive.readFile(existingManifest)).toString('utf8')) as { pdfFileId: string };
      pdfId = prev.pdfFileId; manifestId = existingManifest;
    } else {
      const counts: Record<string, number> = {};
      for (const m of done) if (m.kind === 'item') counts[m.item_key] = (counts[m.item_key] ?? 0) + 1;
      const stampText = stamp(now, ctx.env.APP_TIMEZONE);
      const pdf = await tenantPdf(await templateBytes(ctx.assetsDir, a.lang), {
        lang: a.lang, name: a.name, address: a.address, email: a.email, inspectionDate: a.inspectionDate, reference: row.reference, stamp: stampText,
        items: a.items, itemFileCounts: counts, videos: walk.map((m) => `${m.stored_name} (${(Number(m.size_bytes) / MB).toFixed(1)} MB)`), otherFiles: done.length - walk.length,
        signaturePng: a.signature,
      });
      const sigFile = await drive.createFile('Tenant signature.png', 'image/png', a.signature, folder, { pisInspection: row.id });
      const pdfName = a.lang === 'fr' ? `Inspection emménagement – ${row.reference} (signé par le locataire).pdf` : `Move-in inspection – ${row.reference} (tenant signed).pdf`;
      const pdfFile = await drive.createFile(pdfName, 'application/pdf', pdf, folder, { pisInspection: row.id, pisRole: 'report' });
      const manifest = {
        schemaVersion: SCHEMA_VERSION, id: row.id, reference: row.reference, submittedAt, lang: a.lang,
        tenant: { name: a.name, email: a.email, address: a.address }, inspectionDate: a.inspectionDate, items: a.items,
        media: done.map((m) => ({ id: m.id, kind: m.kind, itemKey: m.item_key, name: m.stored_name, mime: m.mime_type, size: Number(m.size_bytes), durationS: m.duration_s ? Number(m.duration_s) : null, driveFileId: m.drive_file_id })),
        signatureFileId: sigFile.id, pdfFileId: pdfFile.id, userAgent: cleanLine(userAgent, 200),
      };
      const mf = await drive.createFile('submission.json', 'application/json', Buffer.from(JSON.stringify(manifest, null, 2)), folder, { pisManifest: row.id });
      pdfId = pdfFile.id; manifestId = mf.id;
    }
    const videos = done.filter((m) => isVideo(m.mime_type)).length;
    await store.inspections.update(row.id, {
      status: STATUS.SUBMITTED, submitted_at: submittedAt, tenant_name: a.name, tenant_email: a.email, address: a.address, lang: a.lang,
      pdf_file_id: pdfId, manifest_file_id: manifestId, video_count: String(videos), photo_count: String(done.length - videos),
      total_bytes: String(done.reduce((s, m) => s + Number(m.size_bytes), 0)), email_status: 'PENDING', updated_at: submittedAt,
    });
    await store.inspections.all(true);
    await queueEmail(ctx, store, 'tenant_copy', row.id, a.email);
    if (ctx.env.ADMIN_NOTIFICATION_EMAIL) await queueEmail(ctx, store, 'admin_notice', row.id, ctx.env.ADMIN_NOTIFICATION_EMAIL);
    await timeLimit(processEmails(ctx, store, 2).catch((e) => ctx.logger.warn({ err: e }, 'email processing failed')), 15_000);
    await audit(ctx, store, 'tenant', 'inspection.submit', row.id, row.reference);
    return { reference: row.reference, submittedAt, already: false };
  });
}

// ---------------------------------------------------------------- admin
export async function countersign(ctx: Ctx, id: string, body: { landlordName?: unknown; signature?: unknown }, actor: string) {
  const store = await ctx.store();
  return withLock(id, async () => {
    const row = await mustGet(store, id);
    if (row.status === STATUS.COMPLETED) throw new AppError(409, 'ALREADY_COUNTERSIGNED', 'This inspection is already signed by both parties.');
    if (row.status !== STATUS.SUBMITTED) throw new AppError(409, 'NOT_SUBMITTED', 'The tenant has not signed yet.');
    const name = cleanLine(body.landlordName, LIMITS.maxNameChars);
    const sig = dataUrlPng(body.signature);
    const dims = sig ? pngSize(sig) : null;
    if (!name || !sig || !dims || dims.w < 40 || dims.h < 15 || sig.length > 600 * 1024) throw new AppError(422, 'VALIDATION_ERROR', 'Your name and signature are required.');
    const drive = ctx.google!.drive, now = ctx.now(), lang = row.lang as Lang;
    const signed = await drive.readFile(row.pdf_file_id);
    const pdf = await landlordPdf(signed, lang, name, stamp(now, ctx.env.APP_TIMEZONE), sig);
    await drive.createFile('Landlord signature.png', 'image/png', sig, row.drive_folder_id, { pisInspection: row.id });
    const pdfName = lang === 'fr' ? `Inspection emménagement – ${row.reference} (signé par les deux parties).pdf` : `Move-in inspection – ${row.reference} (signed by both).pdf`;
    const file = await drive.createFile(pdfName, 'application/pdf', pdf, row.drive_folder_id, { pisInspection: row.id, pisRole: 'report' });
    await store.inspections.update(row.id, { status: STATUS.COMPLETED, countersigned_at: now.toISOString(), landlord_name: name, pdf_file_id: file.id, updated_at: now.toISOString() });
    await drive.trash(row.pdf_file_id).catch(() => undefined); // the new PDF exists before the old one goes
    if (row.tenant_email) {
      await queueEmail(ctx, store, 'tenant_final', row.id, row.tenant_email);
      await timeLimit(processEmails(ctx, store, 1).catch(() => undefined), 15_000);
    }
    await audit(ctx, store, actor, 'inspection.countersign', row.id, row.reference);
    return { pdfFileId: file.id };
  });
}

export async function archive(ctx: Ctx, id: string, actor: string, restore = false) {
  const store = await ctx.store();
  const row = await mustGet(store, id);
  const now = ctx.now().toISOString();
  if (restore) {
    if (row.status !== STATUS.ARCHIVED) return { status: row.status };
    const status = row.countersigned_at ? STATUS.COMPLETED : row.submitted_at ? STATUS.SUBMITTED : STATUS.INVITED;
    await store.inspections.update(id, { status, archived_at: '', updated_at: now });
    await audit(ctx, store, actor, 'inspection.restore', id, row.reference);
    return { status };
  }
  await store.inspections.update(id, { status: STATUS.ARCHIVED, archived_at: now, updated_at: now });
  await audit(ctx, store, actor, 'inspection.archive', id, row.reference);
  return { status: STATUS.ARCHIVED };
}

const summary = (r: Row<'inspections'>) => ({
  id: r.id, reference: r.reference, status: r.status, lang: r.lang, name: r.tenant_name, email: r.tenant_email, address: r.address,
  createdAt: r.created_at, openedAt: r.opened_at || null, submittedAt: r.submitted_at || null, countersignedAt: r.countersigned_at || null,
  inviteExpiresAt: r.invite_expires_at, videos: Number(r.video_count || 0), photos: Number(r.photo_count || 0), bytes: Number(r.total_bytes || 0),
  emailStatus: r.email_status, archivedAt: r.archived_at || null,
});

export async function list(ctx: Ctx) {
  const store = await ctx.store();
  const rows = (await store.inspections.all(true)).slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  return rows.map(summary);
}

export async function detail(ctx: Ctx, id: string) {
  const store = await ctx.store();
  const row = await mustGet(store, id);
  const media = (await store.media.all(true)).filter((m) => m.inspection_id === id && m.status === 'DONE')
    .map((m) => ({ ...publicMedia(m), driveUrl: `https://drive.google.com/file/d/${encodeURIComponent(m.drive_file_id)}/view` }));
  let answers: unknown = null;
  if (row.manifest_file_id) {
    try { answers = JSON.parse((await ctx.google!.drive.readFile(row.manifest_file_id)).toString('utf8')); } catch { answers = null; }
  }
  const emails = (await store.emails.all(true)).filter((e) => e.inspection_id === id)
    .map((e) => ({ id: e.id, kind: e.kind, recipient: e.recipient, status: e.status, attempts: Number(e.attempts || 0), lastError: e.last_error, at: e.updated_at }));
  return {
    ...summary(row), landlordName: row.landlord_name || null, media, answers, emails,
    folderUrl: row.drive_folder_id ? `https://drive.google.com/drive/folders/${encodeURIComponent(row.drive_folder_id)}` : null,
    hasPdf: Boolean(row.pdf_file_id),
  };
}

export async function tenantPdf_(ctx: Ctx, token: string) {
  const { row } = await byToken(ctx, token);
  if (row.status === STATUS.INVITED) throw new AppError(404, 'NO_REPORT', 'No signed form yet.');
  return pdfFor(ctx, row.id);
}

export async function pdfFor(ctx: Ctx, id: string) {
  const store = await ctx.store();
  const row = await mustGet(store, id);
  if (!row.pdf_file_id) throw new AppError(404, 'NO_REPORT', 'No signed form yet.');
  const meta = await ctx.google!.drive.meta(row.pdf_file_id);
  return { name: meta.name, data: await ctx.google!.drive.readFile(row.pdf_file_id) };
}

export async function overview(ctx: Ctx) {
  const store = await ctx.store();
  const rows = await store.inspections.all(true);
  const emails = await store.emails.all(true);
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  let storage: { limit: number | null; usage: number } | null = null;
  try { storage = await ctx.google!.drive.quota(); } catch { storage = null; }
  return {
    total: rows.length, invited: count(STATUS.INVITED), submitted: count(STATUS.SUBMITTED), completed: count(STATUS.COMPLETED), archived: count(STATUS.ARCHIVED),
    emailsPending: emails.filter((e) => ['PENDING', 'RETRY_SCHEDULED', 'PROCESSING'].includes(e.status)).length,
    emailsFailed: emails.filter((e) => ['FAILED', 'DELIVERY_UNKNOWN'].includes(e.status)).length,
    storage,
  };
}

export async function retryEmail(ctx: Ctx, emailId: string, actor: string) {
  const store = await ctx.store();
  const job = await store.emails.get(emailId, true);
  if (!job) throw new AppError(404, 'NOT_FOUND', 'Email not found.');
  if (job.status === 'SENT') return { status: 'SENT' };
  await store.emails.update(emailId, { status: 'PENDING', next_retry_at: '', updated_at: ctx.now().toISOString() });
  await processEmails(ctx, store, 1, emailId);
  await audit(ctx, store, actor, 'email.retry', job.inspection_id, job.kind);
  const after = await store.emails.get(emailId, true);
  return { status: after?.status ?? 'PENDING' };
}
