/** A row of `admin_user`. */
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};
