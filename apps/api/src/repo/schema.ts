// Spreadsheet tabs used as the database. Columns can be added at the end; never reorder or remove.
export const TABS = {
  inspections: {
    name: 'Inspections',
    headers: ['id', 'reference', 'status', 'lang', 'tenant_name', 'tenant_email', 'address', 'invite_token_hash', 'invite_expires_at',
      'created_at', 'created_by', 'opened_at', 'submitted_at', 'countersigned_at', 'landlord_name', 'drive_folder_id', 'pdf_file_id',
      'manifest_file_id', 'draft_file_id', 'video_count', 'photo_count', 'total_bytes', 'email_status', 'updated_at', 'archived_at', 'schema_version'],
  },
  media: {
    name: 'Media',
    headers: ['id', 'inspection_id', 'kind', 'item_key', 'original_name', 'stored_name', 'mime_type', 'size_bytes', 'duration_s',
      'drive_file_id', 'session', 'status', 'created_at', 'updated_at'],
  },
  emails: {
    name: 'EmailQueue',
    headers: ['id', 'inspection_id', 'kind', 'recipient', 'status', 'attempts', 'next_retry_at', 'last_error', 'message_id', 'created_at', 'updated_at', 'payload'],
  },
  audit: {
    name: 'AuditLog',
    headers: ['id', 'at', 'actor', 'action', 'entity_id', 'detail'],
  },
} as const;

export type TabKey = keyof typeof TABS;
export type Row<K extends TabKey> = { [C in (typeof TABS)[K]['headers'][number]]: string };
export const SCHEMA_VERSION = '1';
