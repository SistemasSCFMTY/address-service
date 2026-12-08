import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../../config/types/config.types";

const encoder = new TextEncoder();

/**
 * Compares two secrets without leaking where they differ. Both are hashed first, so the
 * comparison always runs over 32 bytes whatever the lengths are.
 */
export async function secretsMatch(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(given)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

/** Lets a request through only with `Authorization: Bearer <IMPORT_TOKEN>`. */
export const requireImportToken: MiddlewareHandler<AppEnv> = async (c, next) => {
  const expected = c.env.IMPORT_TOKEN;
  const given = /^Bearer (.+)$/.exec(c.req.header("Authorization") ?? "")?.[1];
  // An unset secret must never match an empty token.
  if (!expected || !given || !(await secretsMatch(given, expected))) {
    return c.json({ codigo: "no_autorizado", mensaje: "Las credenciales no son válidas." }, 401);
  }
  await next();
};
