import type { Db } from "../../database/database";
import { toApiKey, type ApiKey, type ApiKeyRow } from "../../api-keys/models/api-key";
import {
  toApplication,
  type Application,
  type ApplicationRow,
} from "../../applications/models/application";
import type { RegisterUserInput } from "../dtos/user-dtos";
import { toUser, type Tier, type User, type UserRow } from "../models/user";

const UNIQUE_VIOLATION = "23505";
const EMAIL_UNIQUE_INDEX = "user_email_key";
const PAGE_SIZE = 500;

export class DuplicateEmailError extends Error {
  constructor() {
    super("a user with that email already exists");
  }
}

/** One row of `list_user_applications`: a user and one of their applications (or none). */
export type UserApplicationRow = {
  user_id: string;
  first_name: string;
  last_names: string;
  business_name: string | null;
  tier: Tier;
  email: string;
  user_created_at: string;
  application_id: string | null;
  application_name: string | null;
  application_hash: string | null;
  application_created_at: string | null;
  key_id: string | null;
  key_version: number | null;
  key_issued_at: string | null;
  key_revoked_at: string | null;
};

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
    p_key_hash: keyHash,
    p_admin_id: adminId,
  });
  if (error) {
    if (error.code === UNIQUE_VIOLATION && error.message.includes(EMAIL_UNIQUE_INDEX)) {
      throw new DuplicateEmailError();
    }
    throw new Error(`register_user failed: ${error.message}`);
  }
  const rows = data as { user: UserRow; application: ApplicationRow; api_key: ApiKeyRow };
  return {
    user: toUser(rows.user),
    application: toApplication(rows.application),
    apiKey: toApiKey(rows.api_key),
  };
}

/** Every user that is not soft-deleted, newest first, one row per application. */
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
