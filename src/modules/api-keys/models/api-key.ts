/** One issued key. The hash stays in the database; the clear key is never stored anywhere. */
export type ApiKey = {
  id: string;
  /** Counter per application: 1 at first issue, +1 on each new key. */
  version: number;
  applicationId: string;
  userId: string;
  issuedAt: string;
  issuedBy: string;
  revokedAt: string | null;
  revokedBy: string | null;
};

/** `api_key` row as the SQL functions return it (without `key_hash`). */
export type ApiKeyRow = {
  id: string;
  version: number;
  application_id: string;
  user_id: string;
  issued_at: string;
  issued_by: string;
  revoked_at: string | null;
  revoked_by: string | null;
};

export function toApiKey(row: ApiKeyRow): ApiKey {
  return {
    id: row.id,
    version: row.version,
    applicationId: row.application_id,
    userId: row.user_id,
    issuedAt: row.issued_at,
    issuedBy: row.issued_by,
    revokedAt: row.revoked_at,
    revokedBy: row.revoked_by,
  };
}
