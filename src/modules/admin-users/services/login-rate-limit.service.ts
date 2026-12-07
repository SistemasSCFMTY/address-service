import type { Context } from "hono";
import type { AppEnv } from "../../config/types/config.types";

/**
 * Counts one login attempt for the caller's IP and says whether it may proceed.
 * The limit itself (attempts per period) is on the LOGIN_RATE_LIMITER binding in wrangler.jsonc.
 * Every attempt counts, not only failed ones: the binding can't be read without counting,
 * so counting after a failure would still let the next guess through.
 */
export async function allowLoginAttempt(c: Context<AppEnv>): Promise<boolean> {
  // Set by Cloudflare on every request; absent only when the Worker is called directly in tests.
  const ip = c.req.header("cf-connecting-ip") ?? "unknown";
  const { success } = await c.env.LOGIN_RATE_LIMITER.limit({ key: `login:${ip}` });
  return success;
}
