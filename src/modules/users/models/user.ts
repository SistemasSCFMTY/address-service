export const TIERS = ["closed", "open"] as const;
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

export type UserRow = {
  id: string;
  first_name: string;
  last_names: string;
  business_name: string | null;
  tier: Tier;
  email: string;
  created_at: string;
  updated_at: string;
};

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    firstName: row.first_name,
    lastNames: row.last_names,
    businessName: row.business_name,
    tier: row.tier,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
