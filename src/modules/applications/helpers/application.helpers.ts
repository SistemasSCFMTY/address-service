import type { ApplicationRow } from "../models/application.model";
import type { Application } from "../types/application.types";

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
