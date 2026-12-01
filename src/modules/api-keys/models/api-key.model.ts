/** The `api_key` table. */
export type ApiKeyRow = {
  id: string;
  /** Counter per application: 1 at first issue, +1 on each new key. */
  version: number;
  application_id: string;
  user_id: string;
  /** SHA-256 of the key, hex. The key itself is never stored. */
  key_hash: string;
  issued_at: string;
  issued_by: string;
  revoked_at: string | null;
  revoked_by: string | null;
};
