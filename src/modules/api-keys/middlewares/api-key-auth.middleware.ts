import type { Context, MiddlewareHandler } from "hono";
import { isApplicationHashFormat } from "../../applications/utils/application-hash";
import { createDb } from "../../database/services/database.service";
import { APPLICATION_HASH_HEADER } from "../constants/api-key-auth";
import { findApiKeyByHash } from "../services/api-key.service";
import type { ApiKeyEnv } from "../types/api-key-auth.types";
import { hashApiKey, isApiKeyFormat, timingSafeEqual } from "../utils/key-material";

/** The one answer for every failed check: 401 `no_autorizado`. */
const unauthorized = (c: Context<ApiKeyEnv>) =>
  c.json({ codigo: "no_autorizado", mensaje: "Las credenciales no son válidas." }, 401);

/**
 * Lets a request through only with `Authorization: Bearer <key>` and `X-Application-Hash`,
 * both belonging to the same unrevoked key.
 *
 * Every failure gets the same 401, so the answer never says which check failed. Both formats
 * are checked first: a request without well-formed credentials costs no database call.
 */
export const requireApiKey: MiddlewareHandler<ApiKeyEnv> = async (c, next) => {
  const key = /^Bearer (.+)$/.exec(c.req.header("Authorization") ?? "")?.[1];
  const applicationHash = c.req.header(APPLICATION_HASH_HEADER);
  if (!isApiKeyFormat(key) || !isApplicationHashFormat(applicationHash)) return unauthorized(c);

  const keyHash = await hashApiKey(key);
  const found = await findApiKeyByHash(createDb(c.env), keyHash);
  if (!found) return unauthorized(c);

  // Evaluate every condition, so a revoked key and a wrong hash take the same path.
  const sameKey = timingSafeEqual(found.keyHash, keyHash);
  const sameApplication = timingSafeEqual(found.applicationHash, applicationHash);
  const active = found.revokedAt === null;
  if (!sameKey || !sameApplication || !active) return unauthorized(c);

  c.set("apiClient", {
    applicationId: found.applicationId,
    userId: found.userId,
    apiKeyId: found.id,
    environment: found.environment,
    tier: found.tier,
  });
  await next();
};
