import type { AdminUser } from "../models/admin-user.model";

/** An admin as the rest of the app sees it: never the password hash. */
export type AuthenticatedAdmin = { id: string; name: string; email: string };

export const toAuthenticatedAdmin = (row: AdminUser): AuthenticatedAdmin => ({
  id: row.id,
  name: row.name,
  email: row.email,
});
