export type Application = {
  id: string;
  userId: string;
  name: string;
  /** Identifier sent as `X-Application-Hash`. Not a secret. */
  hash: string;
  createdAt: string;
  updatedAt: string;
};

export type ApplicationRow = {
  id: string;
  user_id: string;
  name: string;
  hash: string;
  created_at: string;
  updated_at: string;
};

export function toApplication(row: ApplicationRow): Application {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    hash: row.hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
