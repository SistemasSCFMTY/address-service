import { Hono } from "hono";
import { addressRoutes } from "./modules/address/controllers/address.controller";
import { createAdminRoutes } from "./modules/admin/controllers/admin.controller";
import { requireApiKey } from "./modules/api-keys/middlewares/api-key-auth.middleware";
import { limitOpenTier } from "./modules/api-keys/middlewares/rate-limit.middleware";
import { catalogueImportRoutes } from "./modules/catalogue/controllers/catalogue-import.controller";
import type { AppEnv } from "./modules/config/types/config.types";

export function createApp() {
  const app = new Hono<AppEnv>();

  // Each module's controller maps its own errors (its `http-errors/` folder) to a response.
  // Whatever reaches this handler is a fault, not a rule the request broke.
  app.onError((err, c) => {
    console.error(err);
    return c.json(
      { codigo: "error_interno", mensaje: "Ocurrió un error interno. Intente de nuevo más tarde." },
      500,
    );
  });

  app.notFound((c) => c.json({ codigo: "no_encontrado", mensaje: "El recurso no existe." }, 404));

  // No key needed: used by uptime checks.
  app.get("/health", (c) => c.json({ estado: "ok" }));

  // The public API: a key and its application hash first, then the rate limit of the tier.
  // Nothing under /v1 runs for a request that fails either.
  app.use("/v1/*", requireApiKey, limitOpenTier);
  app.route("/v1/addresses", addressRoutes);

  // The admin screen has its own session; the import has its own token (IMPORT_TOKEN).
  app.route("/admin", createAdminRoutes());
  app.route("/internal/catalogue", catalogueImportRoutes());

  return app;
}
