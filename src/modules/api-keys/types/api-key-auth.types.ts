import type { AppEnv } from "../../config/types/config.types";
import type { Tier } from "../../users/models/user.model";

/** Who is calling, as proved by the key and the application hash. */
export type ApiClient = {
  applicationId: string;
  userId: string;
  apiKeyId: string;
  tier: Tier;
};

/** Hono generics for routes behind `requireApiKey`: `c.get("apiClient")` is always set there. */
export type ApiKeyEnv = AppEnv & { Variables: { apiClient: ApiClient } };
