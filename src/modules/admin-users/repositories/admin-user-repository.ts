import type { Db } from "../../database/database";
import type { AdminUser } from "../models/admin-user";

/** The admin with that email (any letter case), or null. Soft-deleted rows don't count. */
export async function findActiveAdminByEmail(db: Db, email: string): Promise<AdminUser | null> {
  const { data, error } = await db.rpc("find_admin_user_by_email", { p_email: email });
  if (error) throw new Error(`find_admin_user_by_email failed: ${error.message}`);
  const rows = data as AdminUser[];
  return rows[0] ?? null;
}

export class DuplicateAdminEmailError extends Error {
  constructor() {
    super("An admin with that email already exists.");
  }
}

export async function insertAdmin(
  db: Db,
  row: Pick<AdminUser, "name" | "email" | "password_hash">,
): Promise<AdminUser> {
  const { data, error } = await db.from("admin_user").insert(row).select().single();
  // 23505: unique_violation on admin_user_email_key.
  if (error?.code === "23505") throw new DuplicateAdminEmailError();
  if (error) throw new Error(`admin_user insert failed: ${error.message}`);
  return data as AdminUser;
}
