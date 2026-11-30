/** One catalogue row, with the same field names the search endpoint answers with. */
export type BatchRowRequest = {
  codigoPostal: string;
  colonia: string;
  tipoAsentamiento: string;
  zona: string;
  municipio: string;
  /** Missing for most rural settlements. */
  ciudad?: string | null;
  estado: string;
  claveEstado: string;
};

/** Body of POST /internal/catalogue/batches. */
export type ImportBatchRequest = {
  idImportacion: number;
  filas: BatchRowRequest[];
};
