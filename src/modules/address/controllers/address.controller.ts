import { Hono } from "hono";
import type { AppEnv } from "../../config/config";
import { createDb } from "../../database/database";
import { searchAddresses } from "../services/address.service";
import { validateSearchAddress } from "../validators/search-address.validator";

/**
 * Routes under /v1/addresses. No key check or rate limit here: the API-key middleware goes in
 * front of this router where it is mounted (`app.use("/v1/addresses/*", ...)`).
 */
export const addressRoutes = new Hono<AppEnv>();

addressRoutes.get("/", async (c) => {
  const query = validateSearchAddress(c.req.query());
  return c.json(await searchAddresses(createDb(c.env), query));
});
