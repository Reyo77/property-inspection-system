import { gfetch, type TokenSource } from './http.js';
import { buildMime } from './mime.js';
import type { Mailer } from './types.js';

export function gmailMailer(token: TokenSource, from: string): Mailer {
  return {
    async send(mail) {
      const raw = Buffer.from(buildMime(mail, from), 'utf8').toString('base64url');
      const res = await gfetch(token, 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ raw }), retries: 0, // never auto-repeat a send
      });
      const j = (await res.json()) as { id?: string };
      return { id: String(j.id ?? '') };
    },
  };
}
