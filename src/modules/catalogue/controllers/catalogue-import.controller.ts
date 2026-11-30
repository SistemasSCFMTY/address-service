import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { AppEnv } from "../../config/types/config.types";
import { createDb } from "../../database/services/database.service";
import {
  ImportBodyTooLargeError,
  InvalidImportRequestError,
} from "../http-errors/catalogue-import.error";
import { catalogueImportErrorResponse } from "../http-errors/catalogue-import.error-response";
import { requireImportToken } from "../middlewares/import-token.middleware";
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
    throw new InvalidImportRequestError(["El cuerpo debe ser JSON válido."]);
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
      // Middleware answers directly instead of throwing; the mapping stays in one place.
      onError: (c) => catalogueImportErrorResponse(c, new ImportBodyTooLargeError()),
    }),
  );

  routes.post("/imports", async (c) => {
    try {
      const request = validateStartImport(await readJson(c));
      return c.json(await serviceFor(c).start(request), 201);
    } catch (err) {
      return catalogueImportErrorResponse(c, err);
    }
  });

  routes.post("/batches", async (c) => {
    try {
      const request = validateImportBatch(await readJson(c));
      return c.json(await serviceFor(c).importBatch(request));
    } catch (err) {
      return catalogueImportErrorResponse(c, err);
    }
  });

  routes.post("/imports/:id/finish", async (c) => {
    try {
      const importId = validateImportId(c.req.param("id"));
      return c.json(await serviceFor(c).finish(importId));
    } catch (err) {
      return catalogueImportErrorResponse(c, err);
    }
  });

  return routes;
}
