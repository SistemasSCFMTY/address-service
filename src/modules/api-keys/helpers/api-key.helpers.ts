import type { ApiKey, ApiKeyResultRow } from "../types/api-key.types";

export function toApiKey(row: ApiKeyResultRow): ApiKey {
  return {
    id: row.id,
    version: row.version,
    applicationId: row.application_id,
    userId: row.user_id,
    environment: row.environment,
    issuedAt: row.issued_at,
    issuedBy: row.issued_by,
    revokedAt: row.revoked_at,
    revokedBy: row.revoked_by,
  };
}
