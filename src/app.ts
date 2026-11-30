import { Hono } from "hono";
import { addressRoutes } from "./modules/address/controllers/address.controller";
import { requireApiKey } from "./modules/api-keys/middlewares/api-key-auth";
import { limitOpenTier } from "./modules/api-keys/middlewares/rate-limit";
import { catalogueImportRoutes } from "./modules/catalogue/controllers/catalogue-import.controller";
import type { AppEnv } from "./modules/config/config";
import { handleError, handleNotFound } from "./modules/http-errors";

export function createApp() {
  const app = new Hono<AppEnv>();

  app.onError(handleError);
  app.notFound(handleNotFound);

  // No key needed: used by uptime checks.
  app.get("/health", (c) => c.json({ estado: "ok" }));

  // The public API: a key and its application hash first, then the rate limit of the tier.
  // Nothing under /v1 runs for a request that fails either.
  app.use("/v1/*", requireApiKey, limitOpenTier);
  app.route("/v1/addresses", addressRoutes);

  // Has its own token check (IMPORT_TOKEN), not an API key.
  app.route("/internal/catalogue", catalogueImportRoutes());

  return app;
}
