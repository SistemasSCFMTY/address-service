import type { Db } from "../../database/database";
import { toAuthenticatedAdmin, type AuthenticatedAdmin } from "../dtos/authenticated-admin";
import { findActiveAdminByEmail } from "../repositories/admin-user-repository";
import type { LoginRequest } from "../requests/login-request";
import { hashPassword, verifyPassword } from "./password";

/**
 * The admin for those credentials, or null. Null says nothing about which part was wrong:
 * an unknown (or soft-deleted) email costs one derivation too, like a wrong password.
 */
export async function authenticateAdmin(
  db: Db,
  { email, password }: LoginRequest,
): Promise<AuthenticatedAdmin | null> {
  const admin = await findActiveAdminByEmail(db, email);
  if (!admin) {
    await hashPassword(password);
    return null;
  }
  const matches = await verifyPassword(password, admin.password_hash);
  return matches ? toAuthenticatedAdmin(admin) : null;
}
