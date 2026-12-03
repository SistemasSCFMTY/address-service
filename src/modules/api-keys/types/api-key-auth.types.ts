import type { AppEnv } from "../../config/types/config.types";
import type { Tier } from "../../users/types/user.types";

/** Who is calling, as proved by the key and the application hash. */
export type ApiClient = {
  applicationId: string;
  userId: string;
  apiKeyId: string;
  /** The environment the key was issued for. */
  environment: string;
  tier: Tier;
};

/** Hono generics for routes behind `requireApiKey`: `c.get("apiClient")` is always set there. */
export type ApiKeyEnv = AppEnv & { Variables: { apiClient: ApiClient } };
