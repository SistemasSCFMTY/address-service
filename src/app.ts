import { Hono } from "hono";
import { addressRoutes } from "./modules/address/controllers/address.controller";
import type { AppEnv } from "./modules/config/config";
import { handleError, handleNotFound } from "./modules/errors/errors";

export function createApp() {
  const app = new Hono<AppEnv>();

  app.onError(handleError);
  app.notFound(handleNotFound);

  // No key needed: used by uptime checks.
  app.get("/health", (c) => c.json({ estado: "ok" }));

  // Each module mounts its routes here.
  app.route("/v1/addresses", addressRoutes);

  return app;
}
