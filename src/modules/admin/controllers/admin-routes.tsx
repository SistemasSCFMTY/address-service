import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import { requireAdminSession } from "../../admin-users/controllers/session-guard";
import type { AdminEnv } from "../../admin-users/models/session";
import { ErrorPage } from "../views/error-page";
import { ADMIN_CSS } from "../views/styles";
import { UsersPlaceholderPage } from "../views/users-placeholder-page";
import { HOME_PATH, loginRoutes } from "./login-controller";

/** Everything under /admin: the login, then the screens behind the session guard. */
export function createAdminRoutes() {
  const admin = new Hono<AdminEnv>();

  // Errors here answer with a page, not the API's JSON body.
  admin.onError((err, c) => {
    if (err instanceof HTTPException && err.status === 403) {
      return c.html(
        <ErrorPage
          title="Solicitud rechazada"
          message="No fue posible verificar el origen de la solicitud. Regrese a la página anterior e intente de nuevo."
        />,
        403,
      );
    }
    console.error(err);
    return c.html(
      <ErrorPage
        title="Error interno"
        message="Ocurrió un error interno. Intente de nuevo más tarde."
      />,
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
  // Every form post must come from this origin.
  admin.use(csrf());

  admin.get("/assets/admin.css", (c) =>
    c.body(ADMIN_CSS, 200, {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    }),
  );
  admin.route("/", loginRoutes());

  admin.use(requireAdminSession);
  admin.get("/", (c) => c.redirect(HOME_PATH, 302));
  // Placeholder: the Usuarios phase replaces this route with the real screen.
  admin.get("/users", (c) => c.html(<UsersPlaceholderPage />));

  return admin;
}
