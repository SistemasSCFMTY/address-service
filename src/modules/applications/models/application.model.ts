/** The `application` table. */
export type ApplicationRow = {
  id: string;
  user_id: string;
  name: string;
  /** Random identifier issued at registration. Not the secret: stored as issued. */
  hash: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};
