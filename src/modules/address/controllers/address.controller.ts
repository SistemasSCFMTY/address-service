import { Hono } from "hono";
import type { AppEnv } from "../../config/types/config.types";
import { createDb } from "../../database/services/database.service";
import { InvalidSearchParametersError } from "../http-errors/invalid-search-parameters.error";
import { searchAddresses } from "../services/address.service";
import { validateSearchAddress } from "../validators/search-address.validator";

/**
 * Routes under /v1/addresses. No key check or rate limit here: the API-key middleware goes in
 * front of this router where it is mounted (`app.use("/v1/addresses/*", ...)`).
 */
export const addressRoutes = new Hono<AppEnv>();

addressRoutes.get("/", async (c) => {
  try {
    const query = validateSearchAddress(c.req.query());
    return c.json(await searchAddresses(createDb(c.env), query));
  } catch (err) {
    if (err instanceof InvalidSearchParametersError) {
      return c.json(
        { codigo: "parametros_invalidos", mensaje: err.message, detalles: err.detalles },
        400,
      );
    }
    // A failed database call or any other fault: the global handler answers with a 500.
    throw err;
  }
});
