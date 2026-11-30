/**
 * The body, or the run id in the path, is not what the endpoint takes. `detalles` lists each
 * problem found. The controller maps it to `400 parametros_invalidos`.
 */
export class InvalidImportRequestError extends Error {
  constructor(public detalles: string[]) {
    super("Los parámetros de la solicitud no son válidos.");
    this.name = "InvalidImportRequestError";
  }
}

/** The body is over the size the import endpoints take. Maps to `413 cuerpo_demasiado_grande`. */
export class ImportBodyTooLargeError extends Error {
  constructor() {
    super("El cuerpo de la solicitud es demasiado grande.");
    this.name = "ImportBodyTooLargeError";
  }
}

/** No import run has that id. The controller maps it to `404 importacion_no_encontrada`. */
export class ImportNotFoundError extends Error {
  constructor() {
    super("La importación no existe.");
    this.name = "ImportNotFoundError";
  }
}

/**
 * The run was already finished, so it takes no more batches and can't be finished again.
 * The controller maps it to `409 importacion_finalizada`.
 */
export class ImportAlreadyFinishedError extends Error {
  constructor() {
    super("La importación ya fue finalizada.");
    this.name = "ImportAlreadyFinishedError";
  }
}

/**
 * The run sent too few rows next to the live catalogue (a cut file), so finishing it was
 * refused and nothing was deleted. The controller maps it to `409 importacion_incompleta`.
 */
export class IncompleteImportError extends Error {
  constructor(
    public rowsSent: number,
    public liveRows: number,
  ) {
    super(
      "La importación envió muy pocas filas respecto al catálogo vigente. No se eliminó ninguna fila.",
    );
    this.name = "IncompleteImportError";
  }
}
