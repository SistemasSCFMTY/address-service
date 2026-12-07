import { Hono } from "hono";
import { addressRoutes } from "./modules/address/controllers/address.controller";
import { createAdminRoutes } from "./modules/admin/controllers/admin.controller";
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

  // Each module mounts its routes here.
  app.route("/v1/addresses", addressRoutes);
  app.route("/admin", createAdminRoutes());
  app.route("/internal/catalogue", catalogueImportRoutes());

  return app;
}
