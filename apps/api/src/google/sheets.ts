import { gfetch, type TokenSource } from './http.js';
import type { Sheets } from './types.js';

const API = 'https://sheets.googleapis.com/v4/spreadsheets';
const range = (tab: string, a1 = '') => encodeURIComponent(`'${tab.replace(/'/g, "''")}'${a1 ? '!' + a1 : ''}`);
const colLetter = (n: number) => { let s = ''; for (n += 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

export function googleSheets(token: TokenSource): Sheets {
  const call = async (url: string, method: string, body?: unknown) =>
    (await (await gfetch(token, url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })).json()) as Record<string, unknown>;
  return {
    async create(title, tabs) {
      const j = await call(API, 'POST', {
        properties: { title },
        sheets: tabs.map((t) => ({ properties: { title: t.name, gridProperties: { frozenRowCount: 1 } } })),
      });
      const id = String(j.spreadsheetId);
      for (const t of tabs) await call(`${API}/${id}/values/${range(t.name, 'A1')}?valueInputOption=RAW`, 'PUT', { values: [t.headers] });
      return id;
    },
    async ensureTabs(id, tabs) {
      const j = await call(`${API}/${id}?fields=sheets.properties.title`, 'GET');
      const have = new Set(((j.sheets as { properties: { title: string } }[]) ?? []).map((s) => s.properties.title));
      const missing = tabs.filter((t) => !have.has(t.name));
      if (missing.length) await call(`${API}/${id}:batchUpdate`, 'POST', { requests: missing.map((t) => ({ addSheet: { properties: { title: t.name, gridProperties: { frozenRowCount: 1 } } } })) });
      for (const t of tabs) await call(`${API}/${id}/values/${range(t.name, 'A1:' + colLetter(t.headers.length - 1) + '1')}?valueInputOption=RAW`, 'PUT', { values: [t.headers] });
    },
    async read(id, tab) {
      const j = await call(`${API}/${id}/values/${range(tab)}?valueRenderOption=UNFORMATTED_VALUE`, 'GET');
      return ((j.values as unknown[][]) ?? []).map((r) => r.map((v) => (v == null ? '' : String(v))));
    },
    async append(id, tab, rows) {
      await call(`${API}/${id}/values/${range(tab, 'A1')}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, 'POST', { values: rows });
    },
    async writeRow(id, tab, rowNumber, values) {
      const a1 = `A${rowNumber}:${colLetter(values.length - 1)}${rowNumber}`;
      await call(`${API}/${id}/values/${range(tab, a1)}?valueInputOption=RAW`, 'PUT', { values: [values] });
    },
  };
}
