import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { CONDITIONS, ITEMS, type Condition, type Lang } from '@pis/shared';

// Positions measured on the company's own forms (points from the top-left of each page).
type Box = { page: number; x0: number; x1: number; bottom: number };
type Layout = {
  name: Box; address: Box; cond: [number, number]; comm: [number, number]; rows: [number, number][];
  tenantSig: Box & { maxH: number }; landlordSig: Box & { maxH: number }; date: { page: number; x: number; bottom: number; size: number }; footerTop: number;
};
export const LAYOUT: Record<Lang, Layout> = {
  en: {
    name: { page: 0, x0: 82.0, x1: 307.0, bottom: 239.1 },
    address: { page: 0, x0: 152.2, x1: 404.3, bottom: 255.1 },
    cond: [194.1, 409.4], comm: [409.9, 559.2],
    rows: [[352.4, 388.4], [388.9, 423.3], [423.8, 459.7], [460.1, 496.1], [496.6, 532.6], [533.1, 569.1], [569.6, 608.3], [608.7, 643.1], [643.5, 679.5]],
    tenantSig: { page: 1, x0: 167.4, x1: 299.4, bottom: 260.5, maxH: 34 },
    landlordSig: { page: 1, x0: 180.5, x1: 312.5, bottom: 300.5, maxH: 24 },
    date: { page: 1, x: 192, bottom: 326.8, size: 12 },
    footerTop: 742,
  },
  fr: {
    name: { page: 0, x0: 150.9, x1: 372.0, bottom: 215.1 },
    address: { page: 0, x0: 194.1, x1: 446.1, bottom: 231.2 },
    cond: [251.8, 420.2], comm: [420.7, 561.5],
    rows: [[354.5, 386.8], [387.3, 418.5], [419.0, 451.4], [451.9, 484.1], [484.6, 515.8], [516.3, 569.9], [570.3, 623.9], [624.3, 656.7], [657.2, 688.4]],
    tenantSig: { page: 1, x0: 195.7, x1: 327.6, bottom: 228.5, maxH: 22 },
    landlordSig: { page: 1, x0: 213.4, x1: 345.4, bottom: 252.5, maxH: 21 },
    date: { page: 1, x: 186, bottom: 276.5, size: 12 },
    footerTop: 742,
  },
};

const TXT = {
  en: { signed: 'Signed electronically · ', counter: 'Countersigned electronically by ', record: 'Electronic record · Ref. ', email: 'Tenant email: ',
    submitted: 'Submitted online: ', video: 'Walkthrough video: ', others: 'Other photos/videos: ',
    attach: (n: number) => (n === 1 ? '(1 photo/video attached)' : `(${n} photos/videos attached)`) },
  fr: { signed: 'Signé électroniquement · ', counter: 'Contresigné électroniquement par ', record: 'Registre électronique · Réf. ', email: 'Courriel du locataire : ',
    submitted: 'Soumis en ligne : ', video: 'Vidéo de visite : ', others: 'Autres photos/vidéos : ',
    attach: (n: number) => (n === 1 ? '(1 photo/vidéo jointe)' : `(${n} photos/vidéos jointes)`) },
};
const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
};

export function prettyDate(iso: string, lang: Lang) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const d = Number(m[3]), mo = MONTHS[lang][Number(m[2]) - 1] ?? '';
  return lang === 'fr' ? `${d === 1 ? '1er' : d} ${mo} ${m[1]}` : `${mo} ${d}, ${m[1]}`;
}

export function stamp(now: Date, tz: string) {
  const p: Record<string, string> = {};
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(now).forEach((x) => { p[x.type] = x.value; });
  return `${p.year}-${p.month}-${p.day} ${p.hour === '24' ? '00' : p.hour}:${p.minute} (${tz})`;
}

/** Standard PDF fonts only cover Western characters: keep accents, drop emoji, replace the rest. */
export function pdfSafe(font: PDFFont, text: string) {
  const set = new Set(font.getCharacterSet());
  let out = '';
  for (const ch of String(text ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ')) {
    const cp = ch.codePointAt(0) ?? 0;
    if (ch === '\n' || set.has(cp)) { out += ch; continue; }
    const plain = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (plain && [...plain].every((c) => set.has(c.codePointAt(0) ?? 0))) { out += plain; continue; }
    if (/\p{Extended_Pictographic}|️|‍/u.test(ch)) continue;
    out += '?';
  }
  return out;
}
const fitSize = (font: PDFFont, text: string, maxW: number, size: number, min: number) => { while (size > min && font.widthOfTextAtSize(text, size) > maxW) size -= 0.25; return size; };
function wrap(font: PDFFont, text: string, size: number, maxW: number) {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (let word of para.split(/\s+/).filter(Boolean)) {
      while (font.widthOfTextAtSize(word, size) > maxW && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > maxW) cut--;
        if (line) { lines.push(line); line = ''; }
        lines.push(word.slice(0, cut)); word = word.slice(cut);
      }
      const test = line ? line + ' ' + word : word;
      if (font.widthOfTextAtSize(test, size) <= maxW) line = test; else { if (line) lines.push(line); line = word; }
    }
    if (line) lines.push(line);
  }
  return lines;
}

async function kit(doc: PDFDocument) {
  const font = await doc.embedFont(StandardFonts.TimesRoman), bold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const pages = doc.getPages(), H = pages[0]!.getHeight();
  const ink = rgb(0.05, 0.13, 0.42), grey = rgb(0.38, 0.38, 0.38);
  const page = (i: number): PDFPage => pages[i] ?? pages[pages.length - 1]!;
  const put = (pg: number, text: string, x: number, baseTop: number, size: number, f: PDFFont = font, color = ink) => {
    if (text) page(pg).drawText(text, { x, y: H - baseTop, size, font: f, color });
  };
  const box = (pg: number, text: string, x: number, top: number, w: number, h: number, max: number, min: number) => {
    let size = max, lines: string[] = [], lh = size * 1.12;
    for (; size >= min; size -= 0.5) { lines = wrap(font, text, size, w); lh = size * 1.12; if (lines.length * lh <= h) break; }
    if (size < min) {
      size = min; lh = size * 1.12;
      const fit = Math.max(1, Math.floor(h / lh));
      if (lines.length > fit) { lines = lines.slice(0, fit); lines[fit - 1] = (lines[fit - 1] ?? '').replace(/.{0,2}$/, '') + '…'; }
    }
    const y = top + (h - lines.length * lh) / 2 + size * 0.85;
    lines.forEach((ln, i) => put(pg, ln, x, y + i * lh, size));
  };
  const sig = (img: PDFImage, b: Box & { maxH: number }) => {
    const dims = img.scale(1);
    let h = b.maxH, w = (dims.width * h) / dims.height;
    const maxW = b.x1 - b.x0 - 2;
    if (w > maxW) { w = maxW; h = (dims.height * w) / dims.width; }
    page(b.page).drawImage(img, { x: b.x0 + 2, y: H - (b.bottom - 1.5), width: w, height: h });
  };
  return { font, bold, grey, put, box, sig };
}

export type TenantPdfInput = {
  lang: Lang; name: string; address: string; email: string; inspectionDate: string; reference: string; stamp: string;
  items: Record<string, { condition: Condition; comment: string }>;
  itemFileCounts: Record<string, number>; videos: string[]; otherFiles: number; signaturePng: Buffer;
};

export async function templateBytes(assetsDir: string, lang: Lang) {
  return fs.readFile(path.join(assetsDir, 'pdf-templates', `move-in-${lang}.pdf`));
}

/** Fills the company's own form and signs it for the tenant. */
export async function tenantPdf(template: Buffer, o: TenantPdfInput): Promise<Buffer> {
  const L = LAYOUT[o.lang], T = TXT[o.lang];
  const doc = await PDFDocument.load(template);
  const k = await kit(doc);
  for (const f of ['name', 'address'] as const) {
    const b = L[f], w = b.x1 - b.x0 - 8;
    let t = pdfSafe(k.font, o[f]).replace(/\n/g, ' ');
    const size = fitSize(k.font, t, w, 12, 6);
    while (t.length > 1 && k.font.widthOfTextAtSize(t, size) > w) t = t.slice(0, -2) + '…';
    k.put(b.page, t, b.x0 + 4, b.bottom - 3.2, size);
  }
  ITEMS.forEach((it, i) => {
    const r = L.rows[i], a = o.items[it.key];
    if (!r || !a) return;
    const top = r[0], h = r[1] - r[0];
    const label = pdfSafe(k.font, CONDITIONS[a.condition][o.lang]);
    const f = a.condition === 'maint' ? k.bold : k.font;
    const size = fitSize(f, label, L.cond[1] - L.cond[0] - 10, 11, 7);
    k.put(0, label, L.cond[0] + 5, top + h / 2 + size * 0.35, size, f);
    let text = pdfSafe(k.font, a.comment);
    const n = o.itemFileCounts[it.key] ?? 0;
    if (n) text = (text ? text + ' ' : '') + pdfSafe(k.font, T.attach(n));
    if (text) k.box(0, text, L.comm[0] + 4, top + 1.5, L.comm[1] - L.comm[0] - 8, h - 3, 10, 5.5);
  });
  const img = await doc.embedPng(o.signaturePng);
  const s = L.tenantSig;
  k.sig(img, s);
  const label = pdfSafe(k.font, T.signed + o.stamp);
  k.put(s.page, label, s.x1 + 6, s.bottom - 3, fitSize(k.font, label, 560 - s.x1, 7, 5), k.font, k.grey);
  k.put(L.date.page, pdfSafe(k.font, prettyDate(o.inspectionDate, o.lang)), L.date.x, L.date.bottom - 3, L.date.size);
  const lines = [
    T.record + o.reference + ' · ' + T.email + o.email,
    T.submitted + o.stamp + ' · ' + T.video + o.videos.join(', '),
    T.others + o.otherFiles,
  ];
  lines.forEach((ln, i) => { const t = pdfSafe(k.font, ln); k.put(s.page, t, 72, L.footerTop + i * 9, fitSize(k.font, t, 468, 7, 4.5), k.font, k.grey); });
  return Buffer.from(await doc.save());
}

/** Adds the landlord's signature to an already tenant-signed form. */
export async function landlordPdf(signed: Buffer, lang: Lang, landlordName: string, stampText: string, signaturePng: Buffer): Promise<Buffer> {
  const L = LAYOUT[lang], T = TXT[lang];
  const doc = await PDFDocument.load(signed);
  const k = await kit(doc);
  const img = await doc.embedPng(signaturePng);
  const s = L.landlordSig;
  k.sig(img, s);
  const label = pdfSafe(k.font, T.counter + landlordName + ' · ' + stampText);
  k.put(s.page, label, s.x1 + 6, s.bottom - 3, fitSize(k.font, label, 560 - s.x1, 7, 4.5), k.font, k.grey);
  return Buffer.from(await doc.save());
}
