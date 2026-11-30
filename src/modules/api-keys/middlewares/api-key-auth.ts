import type { MiddlewareHandler } from "hono";
import { findApiKeyByHash } from "../services/api-key-service";
import { hashApiKey, isApiKeyFormat, timingSafeEqual } from "../services/key-material";
import { isApplicationHashFormat } from "../../applications/services/application-hash";
import type { Tier } from "../../users/models/user";
import type { AppEnv } from "../../../shared/config";
import { createDb } from "../../../shared/db";
import { unauthorized } from "../../../shared/errors";

export const APPLICATION_HASH_HEADER = "X-Application-Hash";

/** Who is calling, as proved by the key and the application hash. */
export type ApiClient = {
  applicationId: string;
  userId: string;
  apiKeyId: string;
  tier: Tier;
};

/** Hono generics for routes behind `requireApiKey`: `c.get("apiClient")` is always set there. */
export type ApiKeyEnv = AppEnv & { Variables: { apiClient: ApiClient } };

/**
 * Lets a request through only with `Authorization: Bearer <key>` and `X-Application-Hash`,
 * both belonging to the same unrevoked key.
 *
 * Every failure throws the same `unauthorized()`, so the answer never says which check failed.
 * Both formats are checked first: a request without well-formed credentials costs no
 * database call.
 */
export const requireApiKey: MiddlewareHandler<ApiKeyEnv> = async (c, next) => {
  const key = /^Bearer (.+)$/.exec(c.req.header("Authorization") ?? "")?.[1];
  const applicationHash = c.req.header(APPLICATION_HASH_HEADER);
  if (!isApiKeyFormat(key) || !isApplicationHashFormat(applicationHash)) throw unauthorized();

  const keyHash = await hashApiKey(key);
  const found = await findApiKeyByHash(createDb(c.env), keyHash);
  if (!found) throw unauthorized();

  // Evaluate every condition, so a revoked key and a wrong hash take the same path.
  const sameKey = timingSafeEqual(found.keyHash, keyHash);
  const sameApplication = timingSafeEqual(found.applicationHash, applicationHash);
  const active = found.revokedAt === null;
  if (!sameKey || !sameApplication || !active) throw unauthorized();

  c.set("apiClient", {
    applicationId: found.applicationId,
    userId: found.userId,
    apiKeyId: found.id,
    tier: found.tier,
  });
  await next();
};
