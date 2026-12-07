import type { AuthenticatedAdmin } from "../dtos/authenticated-admin.dto";
import type { AdminUser } from "../models/admin-user.model";

export const toAuthenticatedAdmin = (row: AdminUser): AuthenticatedAdmin => ({
  id: row.id,
  name: row.name,
  email: row.email,
});
