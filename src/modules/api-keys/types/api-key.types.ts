import type { Tier } from "../../users/models/user.model";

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
