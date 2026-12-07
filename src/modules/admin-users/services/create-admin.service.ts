import type { Db } from "../../database/types/database.types";
import type { AuthenticatedAdmin } from "../dtos/authenticated-admin.dto";
import { toAuthenticatedAdmin } from "../helpers/admin-user.helpers";
import { InvalidAdminError } from "../http-errors/invalid-admin.error";
import { insertAdmin } from "../repositories/admin-user.repository";
import type { CreateAdminRequest } from "../requests/create-admin.request";
import { validateCreateAdmin } from "../validators/create-admin.validator";
import { hashPassword } from "./password.service";

/** Used by scripts/create-admin; there is no admin sign-up over HTTP. */
export async function createAdmin(
  db: Db,
  request: CreateAdminRequest,
): Promise<AuthenticatedAdmin> {
  const problems = validateCreateAdmin(request);
  if (problems.length > 0) throw new InvalidAdminError(problems);
  const row = await insertAdmin(db, {
    name: request.name.trim(),
    email: request.email.trim(),
    password_hash: await hashPassword(request.password),
  });
  return toAuthenticatedAdmin(row);
}
