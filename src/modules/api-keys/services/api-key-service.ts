import type { Db } from "../../database/database";
import { AppError } from "../../errors/errors";
import type { ApiKeyLookup, IssuedApiKey } from "../dtos/api-key-dtos";
import type { ApiKey } from "../models/api-key";
import {
  ApplicationNotFoundError,
  findApiKeyRowByHash,
  reissueApiKeyRow,
  revokeApiKeyRow,
} from "../repositories/api-key-repository";
import { isUuid } from "../validators/uuid";
import { logKeyEvent } from "./audit-log";
import { generateApiKey, hashApiKey, isKeyHashFormat } from "./key-material";

export const applicationNotFound = () =>
  new AppError(404, "aplicacion_no_encontrada", "La aplicación no existe.");

export const noActiveKey = () =>
  new AppError(409, "sin_clave_activa", "La aplicación no tiene una clave activa.");

/**
 * Revokes the application's current key (if it has one) and issues the next version,
 * stamped with the admin. The clear key exists only in the returned value.
 */
export async function reissueApiKey(
  db: Db,
  applicationId: string,
  adminId: string,
): Promise<IssuedApiKey> {
  if (!isUuid(applicationId)) throw applicationNotFound();
  const key = generateApiKey();
  const keyHash = await hashApiKey(key);
  let apiKey: ApiKey;
  try {
    apiKey = await reissueApiKeyRow(db, applicationId, keyHash, adminId);
  } catch (err) {
    if (err instanceof ApplicationNotFoundError) throw applicationNotFound();
    throw err;
  }
  logKeyEvent("api_key.reissued", {
    applicationId,
    apiKeyId: apiKey.id,
    version: apiKey.version,
    adminId,
  });
  return { apiKey, key };
}

/** Revokes the application's current key without issuing a new one. */
export async function revokeApiKey(
  db: Db,
  applicationId: string,
  adminId: string,
): Promise<ApiKey> {
  if (!isUuid(applicationId)) throw applicationNotFound();
  let apiKey: ApiKey | null;
  try {
    apiKey = await revokeApiKeyRow(db, applicationId, adminId);
  } catch (err) {
    if (err instanceof ApplicationNotFoundError) throw applicationNotFound();
    throw err;
  }
  if (!apiKey) throw noActiveKey();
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
