// Recognises real image/video files from their first bytes. This is not antivirus scanning.
export type Family = 'image' | 'video';

export function sniff(head: Buffer): { family: Family; type: string } | null {
  const at = (i: number, s: string) => head.subarray(i, i + s.length).toString('latin1') === s;
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return { family: 'image', type: 'jpeg' };
  if (at(0, '\x89PNG\r\n\x1a\n')) return { family: 'image', type: 'png' };
  if (at(0, 'RIFF') && at(8, 'WEBP')) return { family: 'image', type: 'webp' };
  if (at(0, '\x1aE\xdf\xa3')) return { family: 'video', type: 'webm' };
  if (at(4, 'ftyp')) {
    const brand = head.subarray(8, 12).toString('latin1');
    if (/^(heic|heix|hevc|heim|heis|mif1|msf1|avif)/.test(brand)) return { family: 'image', type: 'heic' };
    return { family: 'video', type: brand.trim() || 'mp4' };
  }
  return null;
}

export function extOf(name: string) { const m = /\.([a-z0-9]{1,5})$/i.exec(name); return m ? m[1]!.toLowerCase() : ''; }

/** Reads width/height from a PNG header; null if it isn't a PNG. */
export function pngSize(b: Buffer): { w: number; h: number } | null {
  if (b.length < 24 || b.subarray(0, 8).toString('latin1') !== '\x89PNG\r\n\x1a\n' || b.subarray(12, 16).toString('latin1') !== 'IHDR') return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

export function dataUrlPng(v: unknown): Buffer | null {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(v ?? ''));
  if (!m) return null;
  const b = Buffer.from(m[1]!, 'base64');
  return pngSize(b) ? b : null;
}
