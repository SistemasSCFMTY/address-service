import { Hono } from "hono";
import { addressRoutes } from "./modules/address/controllers/address.controller";
import { catalogueImportRoutes } from "./modules/catalogue/controllers/catalogue-import.controller";
import type { AppEnv } from "./shared/config";
import { handleError, handleNotFound } from "./shared/errors";

export function createApp() {
  const app = new Hono<AppEnv>();

  app.onError(handleError);
  app.notFound(handleNotFound);

  // No key needed: used by uptime checks.
  app.get("/health", (c) => c.json({ estado: "ok" }));

  // Each module mounts its routes here.
  app.route("/v1/addresses", addressRoutes);
  app.route("/internal/catalogue", catalogueImportRoutes());

  return app;
}
