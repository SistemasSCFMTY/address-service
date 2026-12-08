import type { Context } from "hono";
import type { AdminEnv } from "../../admin-users/types/session.types";
import { NoActiveKeyError } from "../../api-keys/http-errors/api-keys.error";
import { ApplicationNotFoundError } from "../../applications/http-errors/applications.error";
import type { Db } from "../../database/types/database.types";
import { listUsers } from "../../users/services/user.service";
import { APPLICATION_NOT_FOUND, NO_ACTIVE_KEY } from "../constants/key-action-messages";
import { usersPage } from "../views/users-page.view";

/**
 * The page for an error the key services throw: the list as it is now, with the reason the
 * action was not carried out. `ApplicationNotFoundError` answers 404 and `NoActiveKeyError`
 * 409; anything else is rethrown.
 */
export async function keyActionErrorResponse(
  c: Context<AdminEnv>,
  err: unknown,
  db: Db,
): Promise<Response> {
  if (err instanceof ApplicationNotFoundError) {
    return c.html(usersPage({ users: await listUsers(db), error: APPLICATION_NOT_FOUND }), 404);
  }
  if (err instanceof NoActiveKeyError) {
    return c.html(usersPage({ users: await listUsers(db), error: NO_ACTIVE_KEY }), 409);
  }
  throw err;
}
