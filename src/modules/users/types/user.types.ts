import type { Tier } from "../models/user.model";

/** One row of `list_user_applications`: a user and one of their applications (or none). */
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
  key_version: number | null;
  key_issued_at: string | null;
  key_revoked_at: string | null;
};
