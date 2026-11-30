import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { ErrorBody } from "../dtos/error-body";

/** An error with an HTTP status. Anything thrown that isn't one of these becomes a 500. */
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
