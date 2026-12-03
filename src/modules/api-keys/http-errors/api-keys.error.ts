/**
 * The application has no unrevoked key, so there is nothing to revoke.
 * The controller maps it to 409 `sin_clave_activa`.
 */
export class NoActiveKeyError extends Error {
  constructor(public applicationId: string) {
    super("La aplicación no tiene una clave activa.");
    this.name = "NoActiveKeyError";
  }
}
