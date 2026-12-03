// Rules shared by the tenant website and the server. Change them here only.
export type Lang = 'en' | 'fr';
export const LANGS: readonly Lang[] = ['en', 'fr'];

export const ITEMS = [
  { key: 'stove', en: 'Stove', fr: 'Cuisinière' },
  { key: 'fridge', en: 'Fridge', fr: 'Réfrigérateur' },
  { key: 'dishwasher', en: 'Dishwasher', fr: 'Lave-vaisselle' },
  { key: 'washer', en: 'Laundry Machine', fr: 'Machine à laver' },
  { key: 'dryer', en: 'Dryer Machine', fr: 'Sèche-linge' },
  { key: 'hvac', en: 'HVAC Unit', fr: 'Système CVC (Chauffage/Ventilation)' },
  { key: 'water_tank', en: 'Hot Water Rental Tank', fr: "Réservoir d'eau chaude en location" },
  { key: 'dehumidifier', en: 'Dehumidifier', fr: 'Déshumidificateur' },
  { key: 'blinds', en: 'Blinds', fr: 'Stores' },
] as const;
export type ItemKey = (typeof ITEMS)[number]['key'];
export const ITEM_KEYS = ITEMS.map((i) => i.key) as readonly ItemKey[];

export const CONDITIONS = {
  good: { en: 'Good', fr: 'Bon' },
  maint: { en: 'Needs Maintenance', fr: 'Nécessite un entretien' },
  na: { en: 'Not in unit (N/A)', fr: 'Absent (S.O.)' },
} as const;
export type Condition = keyof typeof CONDITIONS;
export const CONDITION_KEYS = Object.keys(CONDITIONS) as Condition[];

export type MediaKind = 'walkthrough' | 'item' | 'other';

export const STATUS = {
  INVITED: 'INVITED',          // link created, tenant has not submitted
  SUBMITTED: 'SUBMITTED',      // tenant signed; waiting for the landlord
  COMPLETED: 'COMPLETED',      // landlord countersigned
  ARCHIVED: 'ARCHIVED',
} as const;
export type Status = (typeof STATUS)[keyof typeof STATUS];

export const LIMITS = {
  minVideoSeconds: 20,
  maxCommentChars: 1000,
  maxNameChars: 120,
  maxAddressChars: 300,
  maxFilesPerInspection: 40,
  maxVideosPerInspection: 10,
  chunkBytes: 8 * 1024 * 1024,        // through-the-server lane (multiple of 256 KB)
  directChunkBytes: 32 * 1024 * 1024, // straight-to-Drive lane (multiple of 256 KB)
} as const;

// What tenants may upload. Checked by type, extension and the file's first bytes.
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'] as const;
export const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp', 'video/x-m4v'] as const;
export const ALLOWED_EXT: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
  mp4: 'video/mp4', m4v: 'video/x-m4v', mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp',
};

export function isVideo(mime: string) { return (VIDEO_TYPES as readonly string[]).includes(mime); }
export function isImage(mime: string) { return (IMAGE_TYPES as readonly string[]).includes(mime); }

/** Lower-case, trimmed, simple email shape check (no display names, no line breaks). */
export function cleanEmail(v: unknown): string {
  const s = String(v ?? '').trim().toLowerCase();
  return /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i.test(s) && s.length <= 200 ? s : '';
}

/** Single-line text with control characters removed. */
export function cleanLine(v: unknown, max: number): string {
  return String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Multi-line text: keeps line breaks, drops other control characters. */
export function cleanText(v: unknown, max: number): string {
  return String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, max);
}
