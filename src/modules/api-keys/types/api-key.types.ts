import type { Tier } from "../../users/types/user.types";
import type { ApiKeyRow } from "../models/api-key.model";

/** One issued key. The hash stays in the database; the clear key is never stored anywhere. */
export type ApiKey = {
  id: string;
  /** Counter per application: 1 at first issue, +1 on each new key. */
  version: number;
  applicationId: string;
  userId: string;
  issuedAt: string;
  issuedBy: string;
  revokedAt: string | null;
  revokedBy: string | null;
};

/** `api_key` row as the SQL functions return it (without `key_hash`). */
export type ApiKeyResultRow = Omit<ApiKeyRow, "key_hash">;

/** One row of `find_api_key_by_hash`. */
export type ApiKeyLookupRow = {
  id: string;
  version: number;
  key_hash: string;
  revoked_at: string | null;
  application_id: string;
  application_hash: string;
  user_id: string;
  tier: Tier;
};

/** The key changes written to the audit log. */
export type KeyEvent = "api_key.issued" | "api_key.reissued" | "api_key.revoked";
