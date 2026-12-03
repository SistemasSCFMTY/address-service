import { DuplicateEmailError } from "../http-errors/users.error";
import type { Db } from "../../database/types/database.types";
import { toApiKey } from "../../api-keys/helpers/api-key.helpers";
import type { ApiKey, ApiKeyResultRow } from "../../api-keys/types/api-key.types";
import { toApplication } from "../../applications/helpers/application.helpers";
import type { ApplicationRow } from "../../applications/models/application.model";
import type { Application } from "../../applications/types/application.types";
import { toUser } from "../helpers/user.helpers";
import type { UserRow } from "../models/user.model";
import type { RegisterUserInput } from "../requests/register-user.request";
import type { User, UserApplicationRow } from "../types/user.types";

const UNIQUE_VIOLATION = "23505";
const EMAIL_UNIQUE_INDEX = "user_email_key";
const PAGE_SIZE = 500;

/** Inserts the user, their first application and key version 1 in one transaction. */
export async function insertUserWithApplication(
  db: Db,
  input: RegisterUserInput,
  applicationHash: string,
  keyHash: string,
  adminId: string,
): Promise<{ user: User; application: Application; apiKey: ApiKey }> {
  const { data, error } = await db.rpc("register_user", {
    p_first_name: input.firstName,
    p_last_names: input.lastNames,
    p_business_name: input.businessName,
    p_tier: input.tier,
    p_email: input.email,
    p_application_name: input.applicationName,
    p_application_hash: applicationHash,
    p_environment: input.environment,
    p_key_hash: keyHash,
    p_admin_id: adminId,
  });
  if (error) {
    if (error.code === UNIQUE_VIOLATION && error.message.includes(EMAIL_UNIQUE_INDEX)) {
      throw new DuplicateEmailError();
    }
    throw new Error(`register_user failed: ${error.message}`);
  }
  const rows = data as { user: UserRow; application: ApplicationRow; api_key: ApiKeyResultRow };
  return {
    user: toUser(rows.user),
    application: toApplication(rows.application),
    apiKey: toApiKey(rows.api_key),
  };
}

/** Every user that is not soft-deleted, newest first, one row per application and environment. */
export async function listUserApplicationRows(db: Db): Promise<UserApplicationRow[]> {
  const rows: UserApplicationRow[] = [];
  // The API caps the rows of one response, so read in pages until one comes back short.
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await db
      .rpc("list_user_applications")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`list_user_applications failed: ${error.message}`);
    const page = data as UserApplicationRow[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}
