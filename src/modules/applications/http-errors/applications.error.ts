/**
 * No application has that id (or the id is not even a UUID).
 * The controller maps it to 404 `aplicacion_no_encontrada`.
 */
export class ApplicationNotFoundError extends Error {
  constructor(public applicationId: string) {
    super("La aplicación no existe.");
    this.name = "ApplicationNotFoundError";
  }
}
