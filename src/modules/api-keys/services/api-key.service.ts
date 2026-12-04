import type { Db } from "../../database/types/database.types";
import { ApplicationNotFoundError } from "../../applications/http-errors/applications.error";
import type { ApiKeyLookup, IssuedApiKey } from "../dtos/api-key.dto";
import type { ApiKey } from "../types/api-key.types";
import { InvalidEnvironmentError, NoActiveKeyError } from "../http-errors/api-keys.error";
import {
  findApiKeyRowByHash,
  issueApiKeyRow,
  revokeApiKeyRow,
} from "../repositories/api-key.repository";
import { environmentError, normalizeEnvironment } from "../validators/environment.validator";
import { isUuid } from "../validators/uuid.validator";
import { logKeyEvent } from "../utils/audit-log";
import { generateApiKey, hashApiKey, isKeyHashFormat } from "../utils/key-material";

/** Trims and lowercases the environment. Throws `InvalidEnvironmentError` if it is empty or too long. */
function checkedEnvironment(value: unknown): string {
  const environment = normalizeEnvironment(value);
  const error = environmentError(environment);
  if (error) throw new InvalidEnvironmentError([error]);
  return environment;
}

/**
 * Issues the application's next key for one environment, stamped with the admin: it revokes
 * that environment's current key (if it has one) and issues the next version, or version 1
 * for an environment the application had no key in. Keys of other environments stay as they are.
 * The clear key exists only in the returned value.
 * Throws `ApplicationNotFoundError` when the application does not exist, or
 * `InvalidEnvironmentError`.
 */
export async function issueApiKey(
  db: Db,
  applicationId: string,
  environment: unknown,
  adminId: string,
): Promise<IssuedApiKey> {
  if (!isUuid(applicationId)) throw new ApplicationNotFoundError(applicationId);
  const checked = checkedEnvironment(environment);
  const key = generateApiKey();
  const keyHash = await hashApiKey(key);
  const apiKey = await issueApiKeyRow(db, applicationId, checked, keyHash, adminId);
  logKeyEvent(apiKey.version === 1 ? "api_key.issued" : "api_key.reissued", {
    applicationId,
    environment: apiKey.environment,
    apiKeyId: apiKey.id,
    version: apiKey.version,
    adminId,
  });
  return { apiKey, key };
}

/**
 * Revokes the application's current key for one environment without issuing a new one.
 * Throws `ApplicationNotFoundError`, `InvalidEnvironmentError`, or `NoActiveKeyError` when
 * that environment has no key left to revoke.
 */
export async function revokeApiKey(
  db: Db,
  applicationId: string,
  environment: unknown,
  adminId: string,
): Promise<ApiKey> {
  if (!isUuid(applicationId)) throw new ApplicationNotFoundError(applicationId);
  const checked = checkedEnvironment(environment);
  const apiKey = await revokeApiKeyRow(db, applicationId, checked, adminId);
  if (!apiKey) throw new NoActiveKeyError(applicationId, checked);
  logKeyEvent("api_key.revoked", {
    applicationId,
    environment: apiKey.environment,
    apiKeyId: apiKey.id,
    version: apiKey.version,
    adminId,
  });
  return apiKey;
}

/**
 * For the API middleware: the key row for a hash (see `hashApiKey`), with its environment,
 * its application and the user's tier, in one database call. Null when no key has that hash.
 * A revoked key is returned with `revokedAt` set: the caller rejects it.
 */
export async function findApiKeyByHash(db: Db, keyHash: string): Promise<ApiKeyLookup | null> {
  if (!isKeyHashFormat(keyHash)) return null;
  return findApiKeyRowByHash(db, keyHash);
}
