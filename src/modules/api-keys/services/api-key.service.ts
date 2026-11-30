import type { Db } from "../../database/types/database.types";
import { ApplicationNotFoundError } from "../../applications/http-errors/applications.error";
import type { ApiKeyLookup, IssuedApiKey } from "../dtos/api-key.dto";
import type { ApiKey } from "../models/api-key.model";
import { NoActiveKeyError } from "../http-errors/api-keys.error";
import {
  findApiKeyRowByHash,
  reissueApiKeyRow,
  revokeApiKeyRow,
} from "../repositories/api-key.repository";
import { isUuid } from "../validators/uuid.validator";
import { logKeyEvent } from "../utils/audit-log";
import { generateApiKey, hashApiKey, isKeyHashFormat } from "../utils/key-material";

/**
 * Revokes the application's current key (if it has one) and issues the next version,
 * stamped with the admin. The clear key exists only in the returned value.
 * Throws `ApplicationNotFoundError` when the application does not exist.
 */
export async function reissueApiKey(
  db: Db,
  applicationId: string,
  adminId: string,
): Promise<IssuedApiKey> {
  if (!isUuid(applicationId)) throw new ApplicationNotFoundError(applicationId);
  const key = generateApiKey();
  const keyHash = await hashApiKey(key);
  const apiKey = await reissueApiKeyRow(db, applicationId, keyHash, adminId);
  logKeyEvent("api_key.reissued", {
    applicationId,
    apiKeyId: apiKey.id,
    version: apiKey.version,
    adminId,
  });
  return { apiKey, key };
}

/**
 * Revokes the application's current key without issuing a new one.
 * Throws `ApplicationNotFoundError`, or `NoActiveKeyError` when no key is left to revoke.
 */
export async function revokeApiKey(
  db: Db,
  applicationId: string,
  adminId: string,
): Promise<ApiKey> {
  if (!isUuid(applicationId)) throw new ApplicationNotFoundError(applicationId);
  const apiKey = await revokeApiKeyRow(db, applicationId, adminId);
  if (!apiKey) throw new NoActiveKeyError(applicationId);
  logKeyEvent("api_key.revoked", {
    applicationId,
    apiKeyId: apiKey.id,
    version: apiKey.version,
    adminId,
  });
  return apiKey;
}

/**
 * For the API middleware: the key row for a hash (see `hashApiKey`), with its application
 * and the user's tier, in one database call. Null when no key has that hash. A revoked key
 * is returned with `revokedAt` set: the caller rejects it.
 */
export async function findApiKeyByHash(db: Db, keyHash: string): Promise<ApiKeyLookup | null> {
  if (!isKeyHashFormat(keyHash)) return null;
  return findApiKeyRowByHash(db, keyHash);
}
