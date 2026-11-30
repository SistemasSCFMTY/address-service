import type { Db } from "../../database/database";
import type { Tier } from "../../users/models/user";
import type { ApiKeyLookup } from "../dtos/api-key-dtos";
import { toApiKey, type ApiKey, type ApiKeyRow } from "../models/api-key";

/** Postgres code the SQL functions raise when the application does not exist. */
const APPLICATION_NOT_FOUND = "P0002";

export class ApplicationNotFoundError extends Error {
  constructor(readonly applicationId: string) {
    super(`application ${applicationId} not found`);
  }
}

type LookupRow = {
  id: string;
  version: number;
  key_hash: string;
  revoked_at: string | null;
  application_id: string;
  application_hash: string;
  user_id: string;
  tier: Tier;
};

/** Revokes the current key and inserts the next version, in one transaction. */
export async function reissueApiKeyRow(
  db: Db,
  applicationId: string,
  keyHash: string,
  adminId: string,
): Promise<ApiKey> {
  const { data, error } = await db.rpc("reissue_api_key", {
    p_application_id: applicationId,
    p_key_hash: keyHash,
    p_admin_id: adminId,
  });
  if (error) {
    if (error.code === APPLICATION_NOT_FOUND) throw new ApplicationNotFoundError(applicationId);
    throw new Error(`reissue_api_key failed: ${error.message}`);
  }
  return toApiKey(data as ApiKeyRow);
}

/** Revokes the current key. Null when the application has no unrevoked key. */
export async function revokeApiKeyRow(
  db: Db,
  applicationId: string,
  adminId: string,
): Promise<ApiKey | null> {
  const { data, error } = await db.rpc("revoke_api_key", {
    p_application_id: applicationId,
    p_admin_id: adminId,
  });
  if (error) {
    if (error.code === APPLICATION_NOT_FOUND) throw new ApplicationNotFoundError(applicationId);
    throw new Error(`revoke_api_key failed: ${error.message}`);
  }
  return data ? toApiKey(data as ApiKeyRow) : null;
}

export async function findApiKeyRowByHash(db: Db, keyHash: string): Promise<ApiKeyLookup | null> {
  const { data, error } = await db.rpc("find_api_key_by_hash", { p_key_hash: keyHash });
  if (error) throw new Error(`find_api_key_by_hash failed: ${error.message}`);
  const row = (data as LookupRow[])[0];
  if (!row) return null;
  return {
    id: row.id,
    version: row.version,
    keyHash: row.key_hash,
    revokedAt: row.revoked_at,
    applicationId: row.application_id,
    applicationHash: row.application_hash,
    userId: row.user_id,
    tier: row.tier,
  };
}
