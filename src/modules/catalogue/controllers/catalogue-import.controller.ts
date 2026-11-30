import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { AppEnv } from "../../../shared/config";
import { createDb } from "../../../shared/db";
import { AppError, badRequest } from "../../../shared/errors";
import { requireImportToken } from "../../../shared/import-token";
import { CatalogueImportRepository } from "../repositories/catalogue-import.repository";
import { CatalogueImportService } from "../services/catalogue-import.service";
import {
  validateImportBatch,
  validateImportId,
  validateStartImport,
} from "../validators/import.validator";

/** A batch of 500 rows is about 100 KB. */
const MAX_BODY_BYTES = 2 * 1024 * 1024;

const serviceFor = (c: Context<AppEnv>) =>
  new CatalogueImportService(new CatalogueImportRepository(createDb(c.env)));

async function readJson(c: Context<AppEnv>): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw badRequest(["El cuerpo debe ser JSON válido."]);
  }
}

/** Routes used by scripts/import-catalogue. Mounted at /internal/catalogue. */
export function catalogueImportRoutes() {
  const routes = new Hono<AppEnv>();

  // The token is checked before the body is read.
  routes.use("*", requireImportToken);
  routes.use(
    "*",
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: () => {
        throw new AppError(
          413,
          "cuerpo_demasiado_grande",
          "El cuerpo de la solicitud es demasiado grande.",
        );
      },
    }),
  );

  routes.post("/imports", async (c) => {
    const request = validateStartImport(await readJson(c));
    return c.json(await serviceFor(c).start(request), 201);
  });

  routes.post("/batches", async (c) => {
    const request = validateImportBatch(await readJson(c));
    return c.json(await serviceFor(c).importBatch(request));
  });

  routes.post("/imports/:id/finish", async (c) => {
    const importId = validateImportId(c.req.param("id"));
    return c.json(await serviceFor(c).finish(importId));
  });

  return routes;
}
