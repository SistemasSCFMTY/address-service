/** A row of `catalogue_import`: one run of scripts/import-catalogue. */
export type CatalogueImport = {
  id: number;
  source_file_name: string;
  rows_sent: number;
  rows_inserted: number;
  rows_soft_deleted: number;
  started_at: string;
  finished_at: string | null;
};
