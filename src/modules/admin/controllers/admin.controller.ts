import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { requireAdminSession } from "../../admin-users/middlewares/session-guard.middleware";
import type { AdminEnv } from "../../admin-users/types/session.types";
import { errorPage } from "../views/error-page.view";
import { notFoundPage } from "../views/not-found-page.view";
import { ADMIN_CSS } from "../constants/admin-css";
import { HOME_PATH } from "../constants/admin-paths";
import { requireSameOrigin } from "../middlewares/csrf.middleware";
import { loginRoutes } from "./login.controller";
import { usersRoutes } from "./users.controller";

/** Everything under /admin: the login, then the screens behind the session guard. */
export function createAdminRoutes() {
  const admin = new Hono<AdminEnv>();

  // A fault under /admin answers with a page, not the API's JSON body.
  admin.onError((err, c) => {
    console.error(err);
    return c.html(
      errorPage({
        title: "Error interno",
        message: "Ocurrió un error interno. Intente de nuevo más tarde.",
      }),
      500,
    );
  });

  admin.use(
    secureHeaders({
      // Only the Worker's own stylesheet and forms; no scripts at all.
      contentSecurityPolicy: {
        defaultSrc: ["'none'"],
        styleSrc: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
      },
    }),
  );
  admin.use(async (c, next) => {
    await next();
    if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
  });
  admin.use(requireSameOrigin);

  admin.get("/assets/admin.css", (c) =>
    c.body(ADMIN_CSS, 200, {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    }),
  );
  admin.route("/", loginRoutes());

  admin.use(requireAdminSession);
  admin.get("/", (c) => c.redirect(HOME_PATH, 302));
  admin.route("/", usersRoutes());

  // Any other address under /admin, for a logged-in admin: a page, not the API's JSON body.
  admin.all("*", (c) => c.html(notFoundPage(), 404));

  return admin;
}
