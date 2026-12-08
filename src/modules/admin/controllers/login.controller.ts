import { Hono } from "hono";
import type { AppEnv } from "../../config/types/config.types";
import { createDb } from "../../database/services/database.service";
import { MAX_EMAIL_LENGTH } from "../../admin-users/constants/credential-limits";
import { LOGIN_PATH } from "../../admin-users/constants/session";
import { authenticateAdmin } from "../../admin-users/services/auth.service";
import { allowLoginAttempt } from "../../admin-users/services/login-rate-limit.service";
import { endSession, readSession, startSession } from "../../admin-users/services/session.service";
import { parseLoginRequest } from "../../admin-users/validators/login.validator";
import { HOME_PATH } from "../constants/admin-paths";
import { INVALID_CREDENTIALS, TOO_MANY_ATTEMPTS } from "../constants/login-messages";
import { loginPage } from "../views/login-page.view";

/** GET and POST /login, POST /logout. Mounted under /admin, outside the session guard. */
export function loginRoutes() {
  const routes = new Hono<AppEnv>();

  routes.get("/login", async (c) => {
    if (await readSession(c)) return c.redirect(HOME_PATH, 302);
    return c.html(loginPage());
  });

  routes.post("/login", async (c) => {
    const form = await c.req.parseBody();
    const typedEmail =
      typeof form.email === "string" ? form.email.trim().slice(0, MAX_EMAIL_LENGTH) : "";

    // Before any password work, so a flood of attempts costs nothing.
    if (!(await allowLoginAttempt(c))) {
      c.header("Retry-After", "60");
      return c.html(loginPage({ error: TOO_MANY_ATTEMPTS, email: typedEmail }), 429);
    }

    const request = parseLoginRequest(form);
    const admin = request && (await authenticateAdmin(createDb(c.env), request));
    if (!admin) {
      return c.html(loginPage({ error: INVALID_CREDENTIALS, email: typedEmail }), 401);
    }

    await startSession(c, admin.id);
    return c.redirect(HOME_PATH, 303);
  });

  routes.post("/logout", (c) => {
    endSession(c);
    return c.redirect(LOGIN_PATH, 303);
  });

  return routes;
}
