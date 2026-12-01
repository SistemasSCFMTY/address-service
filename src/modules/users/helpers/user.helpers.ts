import type { UserRow } from "../models/user.model";
import type { User } from "../types/user.types";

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
