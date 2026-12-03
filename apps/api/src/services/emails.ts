import { randomUUID } from 'node:crypto';
import type { Lang } from '@pis/shared';
import type { Ctx, Store } from '../context.js';
import { GoogleError, type Mail } from '../google/types.js';
import type { Row } from '../repo/schema.js';
import { decrypt, encrypt } from '../security/crypto.js';

export type EmailKind = 'invite' | 'tenant_copy' | 'admin_notice' | 'tenant_final';
const MAX_ATTEMPTS = 5;

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const shell = (body: string) => `<!doctype html><html><body style="margin:0;background:#f6f7f5;font-family:Arial,Helvetica,sans-serif;color:#1d211c">
<div style="max-width:560px;margin:0 auto;padding:24px 16px"><div style="background:#fff;border:1px solid #e2e6df;border-radius:10px;padding:22px;font-size:15px;line-height:1.5">${body}</div>
<p style="font-size:12px;color:#5d665b;text-align:center;margin-top:14px">B. Chanda Realty Inc · (438) 255 2075 · b.chandarealtyinc@hotmail.com</p></div></body></html>`;
const button = (href: string, label: string) => `<p style="margin:20px 0"><a href="${esc(href)}" style="background:#2f6b2f;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;display:inline-block;font-weight:bold">${esc(label)}</a></p>`;

const T = {
  en: {
    inviteSubject: 'Your move-in inspection form',
    invite: (name: string, address: string) => `Hello ${name},<br><br>Please complete the move-in inspection for <b>${address}</b>. It takes about 10 minutes on your phone: check each appliance, record a short walkthrough video, and sign on the screen.`,
    open: 'Open my inspection form', expires: 'This personal link works for 30 days. Please do not share it.',
    copySubject: 'Your signed move-in inspection', copy: (ref: string) => `Thank you. Your move-in inspection was received (reference <b>${ref}</b>). Your signed form is attached. You will receive a final copy once the landlord signs.`,
    finalSubject: 'Move-in inspection: signed by both parties', final: (ref: string) => `Your move-in inspection (reference <b>${ref}</b>) is now signed by both you and the landlord. The final form is attached.`,
  },
  fr: {
    inviteSubject: 'Votre formulaire d’inspection d’emménagement',
    invite: (name: string, address: string) => `Bonjour ${name},<br><br>Veuillez remplir l’inspection d’emménagement pour <b>${address}</b>. Comptez environ 10 minutes sur votre téléphone : vérifiez chaque appareil, filmez une courte vidéo de visite et signez à l’écran.`,
    open: 'Ouvrir mon formulaire', expires: 'Ce lien personnel est valide 30 jours. Merci de ne pas le partager.',
    copySubject: 'Votre inspection d’emménagement signée', copy: (ref: string) => `Merci. Votre inspection d’emménagement a été reçue (référence <b>${ref}</b>). Votre formulaire signé est joint. Vous recevrez une copie finale une fois signé par le propriétaire.`,
    finalSubject: 'Inspection d’emménagement : signée par les deux parties', final: (ref: string) => `Votre inspection d’emménagement (référence <b>${ref}</b>) est maintenant signée par vous et par le propriétaire. Le formulaire final est joint.`,
  },
};
const toText = (html: string) => html.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

async function pdfAttachment(ctx: Ctx, insp: Row<'inspections'>, name: string) {
  if (!insp.pdf_file_id || !ctx.google) return [];
  return [{ filename: name, mimeType: 'application/pdf', data: await ctx.google.drive.readFile(insp.pdf_file_id) }];
}

async function build(ctx: Ctx, store: Store, job: Row<'emails'>): Promise<Mail> {
  const insp = await store.inspections.get(job.inspection_id);
  if (!insp) throw new Error('Inspection missing');
  const lang = (insp.lang === 'fr' ? 'fr' : 'en') as Lang, t = T[lang];
  const replyTo = ctx.env.ADMIN_NOTIFICATION_EMAIL || undefined;
  const base = { to: job.recipient, ...(replyTo ? { replyTo } : {}) };
  if (job.kind === 'invite') {
    const p = JSON.parse(decrypt(job.payload, ctx.env.ENCRYPTION_KEY)) as { link: string };
    const html = shell(t.invite(esc(insp.tenant_name), esc(insp.address)) + button(p.link, t.open) + `<p style="font-size:13px;color:#5d665b">${t.expires}</p>`);
    return { ...base, subject: t.inviteSubject, html, text: toText(t.invite(insp.tenant_name, insp.address)) + '\n\n' + p.link + '\n\n' + t.expires };
  }
  if (job.kind === 'tenant_copy' || job.kind === 'tenant_final') {
    const final = job.kind === 'tenant_final';
    const body = final ? t.final(esc(insp.reference)) : t.copy(esc(insp.reference));
    return { ...base, subject: (final ? t.finalSubject : t.copySubject) + ' · ' + insp.reference, html: shell(body), text: toText(body),
      attachments: await pdfAttachment(ctx, insp, `${insp.reference}${final ? ' (signed by both)' : ''}.pdf`) };
  }
  // admin_notice: minimal personal information, link to the private dashboard.
  const link = `${ctx.env.apiPublicUrl}/admin/inspections/${encodeURIComponent(insp.id)}`;
  const body = `A new move-in inspection was signed by the tenant and is waiting for your signature.<br><br>Reference: <b>${esc(insp.reference)}</b><br>Tenant: ${esc(insp.tenant_name)}<br>Address: ${esc(insp.address)}<br>Videos: ${esc(insp.video_count)} · Photos: ${esc(insp.photo_count)}`;
  return { to: job.recipient, subject: `[Property Inspection] New Submission - ${insp.reference}`, html: shell(body + button(link, 'Review and sign')), text: toText(body) + '\n\n' + link };
}

export async function queueEmail(ctx: Ctx, store: Store, kind: EmailKind, inspectionId: string, recipient: string, payload?: object) {
  const now = ctx.now().toISOString();
  return store.emails.insert({
    id: randomUUID(), inspection_id: inspectionId, kind, recipient, status: 'PENDING', attempts: '0', next_retry_at: now,
    created_at: now, updated_at: now, payload: payload ? encrypt(JSON.stringify(payload), ctx.env.ENCRYPTION_KEY) : '',
  });
}

const dayOf = (iso: string, tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(iso));

/** Sends due emails. Bounded per call; never repeats a send whose outcome is unknown. */
export async function processEmails(ctx: Ctx, store: Store, limit = 5, onlyId?: string) {
  if (!ctx.google) return { sent: 0 };
  const rows = await store.emails.all(true);
  const now = ctx.now();
  const today = dayOf(now.toISOString(), ctx.env.APP_TIMEZONE);
  let sentToday = rows.filter((r) => r.status === 'SENT' && r.updated_at && dayOf(r.updated_at, ctx.env.APP_TIMEZONE) === today).length;
  const due = rows.filter((r) => (onlyId ? r.id === onlyId : true) && (r.status === 'PENDING' || r.status === 'RETRY_SCHEDULED') && (onlyId || !r.next_retry_at || r.next_retry_at <= now.toISOString())).slice(0, limit);
  let sent = 0;
  for (const job of due) {
    if (sentToday >= ctx.env.MAX_DAILY_EMAILS) { await store.emails.update(job.id, { last_error: 'DAILY_LIMIT', updated_at: now.toISOString() }); continue; }
    const attempts = Number(job.attempts || 0) + 1;
    await store.emails.update(job.id, { status: 'PROCESSING', attempts: String(attempts), updated_at: ctx.now().toISOString() });
    try {
      const mail = await build(ctx, store, job);
      const r = await ctx.google.mailer.send(mail);
      await store.emails.update(job.id, { status: 'SENT', message_id: r.id, last_error: '', updated_at: ctx.now().toISOString() });
      sent++; sentToday++;
    } catch (e) {
      const ge = e instanceof GoogleError ? e : null;
      const unknown = ge?.status === 0; // request may have reached Gmail: do not resend automatically
      const retry = !unknown && ge?.retryable && attempts < MAX_ATTEMPTS;
      const status = unknown ? 'DELIVERY_UNKNOWN' : retry ? 'RETRY_SCHEDULED' : 'FAILED';
      const next = new Date(ctx.now().getTime() + 2 ** attempts * 60_000).toISOString();
      await store.emails.update(job.id, { status, last_error: (ge?.reason || (e as Error).message || 'error').slice(0, 120), next_retry_at: retry ? next : '', updated_at: ctx.now().toISOString() });
      ctx.logger.warn({ emailId: job.id, kind: job.kind, status, reason: ge?.reason }, 'email not sent');
    }
  }
  return { sent };
}
