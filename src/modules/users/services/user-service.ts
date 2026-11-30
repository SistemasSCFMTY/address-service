import type { Db } from "../../database/database";
import { AppError, badRequest } from "../../errors/errors";
import { logKeyEvent } from "../../api-keys/services/audit-log";
import { generateApiKey, hashApiKey } from "../../api-keys/services/key-material";
import { generateApplicationHash } from "../../applications/services/application-hash";
import type { RegisteredUser, UserListItem } from "../dtos/user-dtos";
import {
  DuplicateEmailError,
  insertUserWithApplication,
  listUserApplicationRows,
} from "../repositories/user-repository";
import { validateRegisterUser } from "../validators/register-user-validator";

export const duplicateEmail = () =>
  new AppError(
    409,
    "correo_duplicado",
    "Ya existe un usuario registrado con ese correo electrónico.",
  );

/**
 * Registers a user with their first application and key version 1, all or nothing,
 * stamped with the admin. `input` is the raw form (see `validateRegisterUser`).
 * Throws a 400 `AppError` with the validation errors, or a 409 for a duplicate email.
 * The clear key exists only in the returned value.
 */
export async function registerUser(
  db: Db,
  input: unknown,
  adminId: string,
): Promise<RegisteredUser> {
  const validation = validateRegisterUser(input);
  if (!validation.ok) throw badRequest(validation.errors);

  const key = generateApiKey();
  const keyHash = await hashApiKey(key);
  const applicationHash = generateApplicationHash();

  let created;
  try {
    created = await insertUserWithApplication(
      db,
      validation.value,
      applicationHash,
      keyHash,
      adminId,
    );
  } catch (err) {
    if (err instanceof DuplicateEmailError) throw duplicateEmail();
    throw err;
  }
  logKeyEvent("api_key.issued", {
    applicationId: created.application.id,
    apiKeyId: created.apiKey.id,
    version: created.apiKey.version,
    adminId,
  });
  return { ...created, key };
}

/** For the admin screen: users (newest first) with their tier, applications and key state. */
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
    // Pages are separate reads, so a row can repeat if users are added in between.
    if (user.applications.some((application) => application.id === row.application_id)) continue;
    user.applications.push({
      id: row.application_id,
      name: row.application_name ?? "",
      hash: row.application_hash ?? "",
      createdAt: row.application_created_at ?? "",
      key:
        row.key_id === null || row.key_version === null || row.key_issued_at === null
          ? null
          : {
              apiKeyId: row.key_id,
              version: row.key_version,
              issuedAt: row.key_issued_at,
              status: row.key_revoked_at === null ? "active" : "revoked",
              revokedAt: row.key_revoked_at,
            },
    });
  }
  return [...users.values()];
}
