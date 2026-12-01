import type { Tier } from "../types/user.types";

/** The `user` table. */
export type UserRow = {
  id: string;
  first_name: string;
  last_names: string;
  business_name: string | null;
  tier: Tier;
  email: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};
