import { Hono } from "hono";
import type { ApiKeyEnv } from "../../api-keys/middlewares/api-key-auth";
import { createDb } from "../../database/database";
import { searchAddresses } from "../services/address.service";
import { validateSearchAddress } from "../validators/search-address.validator";

/**
 * Routes under /v1/addresses. The key check and the rate limit are not here: `createApp` puts
 * them in front of everything under /v1, so `c.get("apiClient")` is set in every handler.
 */
export const addressRoutes = new Hono<ApiKeyEnv>();

addressRoutes.get("/", async (c) => {
  const query = validateSearchAddress(c.req.query());
  return c.json(await searchAddresses(createDb(c.env), query));
});
