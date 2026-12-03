import type { Db } from "../../database/types/database.types";
import { logKeyEvent } from "../../api-keys/utils/audit-log";
import { generateApiKey, hashApiKey } from "../../api-keys/utils/key-material";
import { generateApplicationHash } from "../../applications/utils/application-hash";
import type { RegisteredUser, UserListItem } from "../dtos/user.dto";
import { InvalidRegistrationError } from "../http-errors/users.error";
import {
  insertUserWithApplication,
  listUserApplicationRows,
} from "../repositories/user.repository";
import { validateRegisterUser } from "../validators/register-user.validator";

/**
 * Registers a user with their first application and key version 1 for one environment, all or nothing,
 * stamped with the admin. `input` is the raw form (see `validateRegisterUser`).
 * Throws `InvalidRegistrationError` with the validation errors, or `DuplicateEmailError`.
 * The clear key exists only in the returned value.
 */
export async function registerUser(
  db: Db,
  input: unknown,
  adminId: string,
): Promise<RegisteredUser> {
  const validation = validateRegisterUser(input);
  if (!validation.ok) {
    throw new InvalidRegistrationError(validation.errors, validation.fieldErrors);
  }

  const key = generateApiKey();
  const keyHash = await hashApiKey(key);
  const applicationHash = generateApplicationHash();

  const created = await insertUserWithApplication(
    db,
    validation.value,
    applicationHash,
    keyHash,
    adminId,
  );
  logKeyEvent("api_key.issued", {
    applicationId: created.application.id,
    environment: created.apiKey.environment,
    apiKeyId: created.apiKey.id,
    version: created.apiKey.version,
    adminId,
  });
  return { ...created, key };
}

/**
 * For the admin screen: users (newest first) with their tier, their applications and the
 * key state of each environment.
 */
export async function listUsers(db: Db): Promise<UserListItem[]> {
  const rows = await listUserApplicationRows(db);
  const users = new Map<string, UserListItem>();
  for (const row of rows) {
    let user = users.get(row.user_id);
    if (!user) {
      user = {
        id: row.user_id,
        firstName: row.first_name,
        lastNames: row.last_names,
        businessName: row.business_name,
        tier: row.tier,
        email: row.email,
        createdAt: row.user_created_at,
        applications: [],
      };
      users.set(row.user_id, user);
    }
    if (row.application_id === null) continue;
    let application = user.applications.find((item) => item.id === row.application_id);
    if (!application) {
      application = {
        id: row.application_id,
        name: row.application_name ?? "",
        hash: row.application_hash ?? "",
        createdAt: row.application_created_at ?? "",
        keys: [],
      };
      user.applications.push(application);
    }
    if (
      row.key_id === null ||
      row.key_environment === null ||
      row.key_version === null ||
      row.key_issued_at === null
    ) {
      continue;
    }
    // Pages are separate reads, so a row can repeat if users are added in between.
    if (application.keys.some((key) => key.environment === row.key_environment)) continue;
    application.keys.push({
      apiKeyId: row.key_id,
      environment: row.key_environment,
      version: row.key_version,
      issuedAt: row.key_issued_at,
      status: row.key_revoked_at === null ? "active" : "revoked",
      revokedAt: row.key_revoked_at,
    });
  }
  return [...users.values()];
}
