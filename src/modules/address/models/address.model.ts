/**
 * A row of `address`: one settlement (colonia) of the SEPOMEX catalogue. The generated search
 * columns (`postal_code_ts`, `neighborhood_ts`, `municipality_ts`, `state_ts`) are left out:
 * only Postgres reads them.
 */
export type Address = {
  id: number;
  row_hash: string;
  import_id: number;
  last_seen_import_id: number;
  created_at: string;
  deleted_at: string | null;
  postal_code: string;
  neighborhood: string;
  neighborhood_type: string;
  zone: string;
  municipality: string;
  city: string | null;
  state: string;
  state_code: string;
};
