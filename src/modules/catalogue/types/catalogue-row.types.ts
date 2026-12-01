/** One catalogue row as the import function reads it (the `address` column names). */
export type CatalogueRow = {
  postal_code: string;
  neighborhood: string;
  neighborhood_type: string;
  zone: string;
  municipality: string;
  city: string | null;
  state: string;
  state_code: string;
};
