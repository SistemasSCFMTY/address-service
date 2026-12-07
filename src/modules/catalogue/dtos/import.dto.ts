/** Answer of POST /internal/catalogue/imports. */
export type ImportStartedDto = {
  idImportacion: number;
};

/** Answer of POST /internal/catalogue/batches: the counts of that batch. */
export type BatchImportedDto = {
  filasEnviadas: number;
  filasInsertadas: number;
};

/** Answer of POST /internal/catalogue/imports/:id/finish: the totals of the run. */
export type ImportFinishedDto = {
  idImportacion: number;
  filasEnviadas: number;
  filasInsertadas: number;
  filasEliminadas: number;
};
