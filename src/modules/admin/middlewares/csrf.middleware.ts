import { csrf } from "hono/csrf";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { AdminEnv } from "../../admin-users/types/session.types";
import { errorPage } from "../views/error-page.view";

const checkOrigin = csrf();

/**
 * Every form post must come from this origin. Hono's check signals a refusal by throwing;
 * a refused post is an expected outcome, so this answers it here with the 403 page.
 */
export const requireSameOrigin = createMiddleware<AdminEnv>(async (c, next) => {
  try {
    // Only the check runs inside the try: the rest of the chain continues below.
    await checkOrigin(c, async () => {});
  } catch (err) {
    if (!(err instanceof HTTPException) || err.status !== 403) throw err;
    return c.html(
      errorPage({
        title: "Solicitud rechazada",
        message:
          "No fue posible verificar el origen de la solicitud. Regrese a la página anterior e intente de nuevo.",
      }),
      403,
    );
  }
  await next();
});
