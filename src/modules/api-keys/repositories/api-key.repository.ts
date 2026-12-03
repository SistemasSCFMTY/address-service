import { ApplicationNotFoundError } from "../../applications/http-errors/applications.error";
import type { Db } from "../../database/types/database.types";
import type { ApiKeyLookup } from "../dtos/api-key.dto";
import { toApiKey } from "../helpers/api-key.helpers";
import type { ApiKey, ApiKeyLookupRow, ApiKeyResultRow } from "../types/api-key.types";

/** Postgres code the SQL functions raise when the application does not exist. */
const APPLICATION_NOT_FOUND = "P0002";

/** Revokes the environment's current key (if any) and inserts its next version, in one transaction. */
export async function issueApiKeyRow(
  db: Db,
  applicationId: string,
  environment: string,
  keyHash: string,
  adminId: string,
): Promise<ApiKey> {
  const { data, error } = await db.rpc("issue_api_key", {
    p_application_id: applicationId,
    p_environment: environment,
    p_key_hash: keyHash,
    p_admin_id: adminId,
  });
  if (error) {
    if (error.code === APPLICATION_NOT_FOUND) throw new ApplicationNotFoundError(applicationId);
    throw new Error(`issue_api_key failed: ${error.message}`);
  }
  return toApiKey(data as ApiKeyResultRow);
}

/** Revokes the environment's current key. Null when it has no unrevoked key. */
export async function revokeApiKeyRow(
  db: Db,
  applicationId: string,
  environment: string,
  adminId: string,
): Promise<ApiKey | null> {
  const { data, error } = await db.rpc("revoke_api_key", {
    p_application_id: applicationId,
    p_environment: environment,
    p_admin_id: adminId,
  });
  if (error) {
    if (error.code === APPLICATION_NOT_FOUND) throw new ApplicationNotFoundError(applicationId);
    throw new Error(`revoke_api_key failed: ${error.message}`);
  }
  return data ? toApiKey(data as ApiKeyResultRow) : null;
}

export async function findApiKeyRowByHash(db: Db, keyHash: string): Promise<ApiKeyLookup | null> {
  const { data, error } = await db.rpc("find_api_key_by_hash", { p_key_hash: keyHash });
  if (error) throw new Error(`find_api_key_by_hash failed: ${error.message}`);
  const row = (data as ApiKeyLookupRow[])[0];
  if (!row) return null;
  return {
    id: row.id,
    version: row.version,
    environment: row.environment,
    keyHash: row.key_hash,
    revokedAt: row.revoked_at,
    applicationId: row.application_id,
    applicationHash: row.application_hash,
    userId: row.user_id,
    tier: row.tier,
  };
}
