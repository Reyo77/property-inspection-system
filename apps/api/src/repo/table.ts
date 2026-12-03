import type { Sheets } from '../google/types.js';
import { TABS, type Row, type TabKey } from './schema.js';

/** A tab of the spreadsheet as a small table keyed by `id`. One process writes at a time (simple queue). */
export class Table<K extends TabKey> {
  private cache: { at: number; rows: Row<K>[] } | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private sheets: Sheets, private spreadsheetId: string, private key: K, private ttlMs = 4000) {}

  private get def() { return TABS[this.key]; }
  private toRow(values: string[]): Row<K> {
    const r = {} as Record<string, string>;
    this.def.headers.forEach((h, i) => { r[h] = values[i] ?? ''; });
    return r as Row<K>;
  }
  private toValues(r: Partial<Row<K>>): string[] {
    return this.def.headers.map((h) => String((r as Record<string, string>)[h] ?? ''));
  }
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  async all(fresh = false): Promise<Row<K>[]> {
    if (!fresh && this.cache && Date.now() - this.cache.at < this.ttlMs) return this.cache.rows;
    const values = await this.sheets.read(this.spreadsheetId, this.def.name);
    const rows = values.slice(1).filter((v) => v[0]).map((v) => this.toRow(v));
    this.cache = { at: Date.now(), rows };
    return rows;
  }
  async find(pred: (r: Row<K>) => boolean, fresh = false) { return (await this.all(fresh)).find(pred) ?? null; }
  async get(id: string, fresh = false) { return this.find((r) => (r as Record<string, string>).id === id, fresh); }

  insert(row: Partial<Row<K>> & { id: string }): Promise<Row<K>> {
    return this.serial(async () => {
      await this.sheets.append(this.spreadsheetId, this.def.name, [this.toValues(row)]);
      this.cache = null;
      return this.toRow(this.toValues(row));
    });
  }

  update(id: string, patch: Partial<Row<K>>): Promise<Row<K>> {
    return this.serial(async () => {
      const values = await this.sheets.read(this.spreadsheetId, this.def.name);
      const idx = values.findIndex((v, i) => i > 0 && v[0] === id);
      if (idx < 1) throw new Error('Row not found: ' + this.def.name);
      const merged = { ...this.toRow(values[idx] ?? []), ...patch, id } as Row<K>;
      await this.sheets.writeRow(this.spreadsheetId, this.def.name, idx + 1, this.toValues(merged));
      this.cache = null;
      return merged;
    });
  }
}
