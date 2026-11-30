/** What `import_catalogue_batch` returns. */
export type BatchResult =
  | { status: "ok"; rows_sent: number; rows_inserted: number }
  | { status: "not_found" }
  | { status: "already_finished" };

/** What `finish_catalogue_import` returns. */
export type FinishResult =
  | { status: "ok"; rows_sent: number; rows_inserted: number; rows_soft_deleted: number }
  | { status: "too_few_rows"; rows_sent: number; live_rows: number }
  | { status: "not_found" }
  | { status: "already_finished" };
