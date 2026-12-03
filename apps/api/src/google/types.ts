export type FileMeta = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  parents: string[];
  appProperties: Record<string, string>;
  trashed: boolean;
  webViewLink: string;
};

export type ChunkResult = { done: true; fileId: string } | { done: false; next: number };

/** Everything the app needs from Google Drive. Real and in-memory versions implement it. */
export interface Drive {
  createFolder(name: string, parentId: string | null, appProperties?: Record<string, string>): Promise<string>;
  findByAppProperty(key: string, value: string): Promise<string | null>;
  createFile(name: string, mimeType: string, data: Buffer, parentId: string, appProperties?: Record<string, string>): Promise<FileMeta>;
  updateFile(id: string, data: Buffer, mimeType: string): Promise<void>;
  readFile(id: string, range?: [number, number]): Promise<Buffer>;
  meta(id: string): Promise<FileMeta>;
  rename(id: string, name: string): Promise<void>;
  move(id: string, toParent: string): Promise<void>;
  trash(id: string): Promise<void>;
  setAppProperties(id: string, props: Record<string, string>): Promise<void>;
  /** Opens a one-file upload session. `origin` lets that browser origin send bytes straight to Drive. */
  startUpload(opts: { name: string; mimeType: string; size: number; parentId: string; appProperties: Record<string, string>; origin?: string }): Promise<string>;
  putChunk(session: string, start: number, total: number, body: Buffer): Promise<ChunkResult>;
  uploadStatus(session: string, total: number): Promise<ChunkResult>;
  quota(): Promise<{ limit: number | null; usage: number }>;
}

/** Spreadsheet access, values only, always stored as plain text (never parsed as formulas). */
export interface Sheets {
  create(title: string, tabs: { name: string; headers: string[] }[]): Promise<string>;
  ensureTabs(spreadsheetId: string, tabs: { name: string; headers: string[] }[]): Promise<void>;
  read(spreadsheetId: string, tab: string): Promise<string[][]>;
  append(spreadsheetId: string, tab: string, rows: string[][]): Promise<void>;
  writeRow(spreadsheetId: string, tab: string, rowNumber: number, values: string[]): Promise<void>;
}

export type MailAttachment = { filename: string; mimeType: string; data: Buffer };
export type Mail = { to: string; subject: string; html: string; text: string; replyTo?: string; attachments?: MailAttachment[] };

export interface Mailer {
  send(mail: Mail): Promise<{ id: string }>;
}

export class GoogleError extends Error {
  constructor(public status: number, public reason: string, message: string) {
    super(message);
  }
  get retryable() { return this.status === 429 || this.status >= 500 || this.status === 0; }
}
