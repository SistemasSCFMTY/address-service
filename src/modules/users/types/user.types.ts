import type { TIERS } from "../constants/tiers";

/** `closed`: unlimited requests. `open`: 15 requests per minute. */
export type Tier = (typeof TIERS)[number];

export type User = {
  id: string;
  firstName: string;
  lastNames: string;
  businessName: string | null;
  tier: Tier;
  email: string;
  createdAt: string;
  updatedAt: string;
};

/**
 * One row of `list_user_applications`: a user, one of their applications (or none) and the
 * latest key of one of its environments.
 */
export type UserApplicationRow = {
  user_id: string;
  first_name: string;
  last_names: string;
  business_name: string | null;
  tier: Tier;
  email: string;
  user_created_at: string;
  application_id: string | null;
  application_name: string | null;
  application_hash: string | null;
  application_created_at: string | null;
  key_id: string | null;
  key_environment: string | null;
  key_version: number | null;
  key_issued_at: string | null;
  key_revoked_at: string | null;
};
