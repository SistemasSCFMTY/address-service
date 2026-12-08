import type { Tier } from "../../users/types/user.types";
import type { ApiKey } from "../types/api-key.types";

/** Result of issuing a key. `key` is the clear key: show it once and keep it nowhere. */
export type IssuedApiKey = {
  apiKey: ApiKey;
  key: string;
};

/** What the API middleware needs to accept or reject a request. */
export type ApiKeyLookup = {
  id: string;
  version: number;
  environment: string;
  /** As stored, to compare against the presented key's hash in constant time. */
  keyHash: string;
  /** Set when the key was revoked: the middleware must reject it. */
  revokedAt: string | null;
  applicationId: string;
  /** Must equal the `X-Application-Hash` header. */
  applicationHash: string;
  userId: string;
  tier: Tier;
};
