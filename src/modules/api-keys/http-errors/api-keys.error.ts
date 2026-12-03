/**
 * The application has no unrevoked key in that environment, so there is nothing to revoke.
 * The controller maps it to 409 `sin_clave_activa`.
 */
export class NoActiveKeyError extends Error {
  constructor(
    public applicationId: string,
    public environment: string,
  ) {
    super("La aplicación no tiene una clave activa en ese entorno.");
    this.name = "NoActiveKeyError";
  }
}

/**
 * The environment is empty or too long. `detalles` holds the Spanish message.
 * The controller maps it to 400 `parametros_invalidos`, with `detalles` in the body.
 */
export class InvalidEnvironmentError extends Error {
  constructor(public detalles: string[]) {
    super("Los parámetros de la solicitud no son válidos.");
    this.name = "InvalidEnvironmentError";
  }
}
