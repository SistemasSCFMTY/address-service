/**
 * Thrown by the validator when the query parameters of a search are not valid. `detalles` lists
 * every problem found, in Spanish, ready to send to the caller. The controller maps it to
 * `400 parametros_invalidos`.
 */
export class InvalidSearchParametersError extends Error {
  constructor(public detalles: string[]) {
    super("Los parámetros de la solicitud no son válidos.");
    this.name = "InvalidSearchParametersError";
  }
}
