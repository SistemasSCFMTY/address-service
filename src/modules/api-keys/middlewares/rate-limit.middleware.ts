import type { MiddlewareHandler } from "hono";
import type { ApiKeyEnv } from "../types/api-key-auth.types";

/** Must match the `SEARCH_RATE_LIMITER` entry in wrangler.jsonc. */
export const OPEN_TIER_LIMIT = 15;
export const OPEN_TIER_PERIOD_SECONDS = 60;

/**
 * Limits `open` tier applications to 15 requests per minute in each of their environments.
 * Goes after `requireApiKey`.
 *
 * The counter is keyed on the application id and the environment, not the key: issuing a new
 * key version does not reset the window, and one environment's traffic (development, say)
 * does not use up another's. `closed` applications never reach the limiter. Every request of an
 * `open` application counts, including one that is then answered 400.
 *
 * The binding does not say when the window ends, so `Retry-After` is the whole period: the
 * longest a caller could have to wait.
 */
export const limitOpenTier: MiddlewareHandler<ApiKeyEnv> = async (c, next) => {
  const { tier, applicationId, environment } = c.get("apiClient");
  if (tier !== "closed") {
    const { success } = await c.env.SEARCH_RATE_LIMITER.limit({
      key: `${applicationId}:${environment}`,
    });
    if (!success) {
      return c.json(
        {
          codigo: "limite_excedido",
          mensaje: "Se excedió el límite de solicitudes. Intente de nuevo en un minuto.",
        },
        429,
        { "Retry-After": String(OPEN_TIER_PERIOD_SECONDS) },
      );
    }
  }
  await next();
};
