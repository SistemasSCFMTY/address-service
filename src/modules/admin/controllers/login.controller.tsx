import { Hono } from "hono";
import type { AppEnv } from "../../config/types/config.types";
import { createDb } from "../../database/services/database.service";
import { LOGIN_PATH } from "../../admin-users/middlewares/session-guard.middleware";
import { authenticateAdmin } from "../../admin-users/services/auth.service";
import { allowLoginAttempt } from "../../admin-users/services/login-rate-limit.service";
import { endSession, readSession, startSession } from "../../admin-users/services/session.service";
import { parseLoginRequest } from "../../admin-users/validators/login.validator";
import { LoginPage } from "../views/login-page.view";

/** Where a logged-in admin lands. */
export const HOME_PATH = "/admin/users";

// One message for an unknown email and a wrong password.
const INVALID_CREDENTIALS =
  "El correo electrónico o la contraseña no son correctos. Verifique sus datos e intente de nuevo.";
const TOO_MANY_ATTEMPTS =
  "Demasiados intentos de inicio de sesión. Espere un minuto e intente de nuevo.";

/** GET and POST /login, POST /logout. Mounted under /admin, outside the session guard. */
export function loginRoutes() {
  const routes = new Hono<AppEnv>();

  routes.get("/login", async (c) => {
    if (await readSession(c)) return c.redirect(HOME_PATH, 302);
    return c.html(<LoginPage />);
  });

  routes.post("/login", async (c) => {
    const form = await c.req.parseBody();
    const typedEmail = typeof form.email === "string" ? form.email.trim().slice(0, 254) : "";

    // Before any password work, so a flood of attempts costs nothing.
    if (!(await allowLoginAttempt(c))) {
      c.header("Retry-After", "60");
      return c.html(<LoginPage error={TOO_MANY_ATTEMPTS} email={typedEmail} />, 429);
    }

    const request = parseLoginRequest(form);
    const admin = request && (await authenticateAdmin(createDb(c.env), request));
    if (!admin) {
      return c.html(<LoginPage error={INVALID_CREDENTIALS} email={typedEmail} />, 401);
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
