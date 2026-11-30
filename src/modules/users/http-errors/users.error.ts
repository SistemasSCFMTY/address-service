import type { RegisterUserFieldErrors } from "../types/validation.types";

/**
 * The registration form did not pass `validateRegisterUser`. `detalles` holds the Spanish
 * messages, one per problem, in the order of the form; `fieldErrors` holds the same messages
 * keyed by field, for a form that shows them next to its inputs.
 * The controller maps it to 400 `parametros_invalidos`, with `detalles` in the body.
 */
export class InvalidRegistrationError extends Error {
  constructor(
    public detalles: string[],
    public fieldErrors: RegisterUserFieldErrors,
  ) {
    super("Los parámetros de la solicitud no son válidos.");
    this.name = "InvalidRegistrationError";
  }
}

/**
 * Another user already has that email, whatever its case.
 * The controller maps it to 409 `correo_duplicado`.
 */
export class DuplicateEmailError extends Error {
  constructor() {
    super("Ya existe un usuario registrado con ese correo electrónico.");
    this.name = "DuplicateEmailError";
  }
}
