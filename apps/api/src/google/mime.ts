import { randomBytes } from 'node:crypto';
import type { Mail } from './types.js';

const noBreaks = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();
const encodeWord = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + Buffer.from(s, 'utf8').toString('base64') + '?=');
const b64lines = (b: Buffer) => b.toString('base64').replace(/.{76}/g, '$&\r\n');
const safeName = (s: string) => noBreaks(s).replace(/["\\]/g, '');

/** Builds an RFC 5322 message (text + HTML, optional attachments). Header values cannot contain line breaks. */
export function buildMime(mail: Mail, from: string): string {
  for (const addr of [mail.to, mail.replyTo ?? '', from]) if (/[\r\n]/.test(addr)) throw new Error('Invalid address');
  const alt = 'alt_' + randomBytes(8).toString('hex');
  const mixed = 'mix_' + randomBytes(8).toString('hex');
  const headers = [
    'From: ' + noBreaks(from),
    'To: ' + noBreaks(mail.to),
    mail.replyTo ? 'Reply-To: ' + noBreaks(mail.replyTo) : '',
    'Subject: ' + encodeWord(noBreaks(mail.subject)),
    'MIME-Version: 1.0',
  ].filter(Boolean);
  const altPart = [
    `--${alt}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64lines(Buffer.from(mail.text, 'utf8')),
    `--${alt}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64lines(Buffer.from(mail.html, 'utf8')),
    `--${alt}--`,
  ].join('\r\n');
  if (!mail.attachments?.length) return [...headers, `Content-Type: multipart/alternative; boundary="${alt}"`, '', altPart].join('\r\n');
  const parts = [`--${mixed}`, `Content-Type: multipart/alternative; boundary="${alt}"`, '', altPart];
  for (const a of mail.attachments) {
    parts.push(`--${mixed}`, `Content-Type: ${noBreaks(a.mimeType)}; name="${safeName(a.filename)}"`, 'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${safeName(a.filename)}"`, '', b64lines(a.data));
  }
  parts.push(`--${mixed}--`);
  return [...headers, `Content-Type: multipart/mixed; boundary="${mixed}"`, '', parts.join('\r\n')].join('\r\n');
}
