import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

/** Error body sent to callers. Field names and messages are in Spanish. */
export type ErrorBody = { codigo: string; mensaje: string; detalles?: string[] };

export class AppError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly codigo: string,
    mensaje: string,
    readonly detalles?: string[],
    /** Extra response headers, e.g. `Retry-After`. */
    readonly headers?: Record<string, string>,
  ) {
    super(mensaje);
  }

  toBody(): ErrorBody {
    return { codigo: this.codigo, mensaje: this.message, detalles: this.detalles };
  }
}

export const badRequest = (detalles: string[]) =>
  new AppError(
    400,
    "parametros_invalidos",
    "Los parámetros de la solicitud no son válidos.",
    detalles,
  );

export const unauthorized = () =>
  new AppError(401, "no_autorizado", "Las credenciales no son válidas.");

export const tooManyRequests = (retryAfterSeconds = 60) =>
  new AppError(
    429,
    "limite_excedido",
    "Se excedió el límite de solicitudes. Intente de nuevo en un minuto.",
    undefined,
    { "Retry-After": String(retryAfterSeconds) },
  );

export function handleError(err: Error, c: Context): Response {
  if (err instanceof AppError) return c.json(err.toBody(), err.status, err.headers);
  console.error(err);
  return c.json<ErrorBody>(
    { codigo: "error_interno", mensaje: "Ocurrió un error interno. Intente de nuevo más tarde." },
    500,
  );
}

export function handleNotFound(c: Context): Response {
  return c.json<ErrorBody>({ codigo: "no_encontrado", mensaje: "El recurso no existe." }, 404);
}
