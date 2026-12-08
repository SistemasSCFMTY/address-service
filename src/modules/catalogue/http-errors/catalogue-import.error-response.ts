import type { Context } from "hono";
import type { AppEnv } from "../../config/types/config.types";
import {
  ImportAlreadyFinishedError,
  ImportBodyTooLargeError,
  ImportNotFoundError,
  IncompleteImportError,
  InvalidImportRequestError,
} from "./catalogue-import.error";

/**
 * Turns the errors this module raises into their `{ codigo, mensaje, detalles? }` answer.
 * Anything else is rethrown, so the global handler still answers a fault with a 500.
 */
export const catalogueImportErrorResponse = (c: Context<AppEnv>, err: unknown) => {
  if (err instanceof InvalidImportRequestError) {
    return c.json(
      { codigo: "parametros_invalidos", mensaje: err.message, detalles: err.detalles },
      400,
    );
  }
  if (err instanceof ImportBodyTooLargeError) {
    return c.json({ codigo: "cuerpo_demasiado_grande", mensaje: err.message }, 413);
  }
  if (err instanceof ImportNotFoundError) {
    return c.json({ codigo: "importacion_no_encontrada", mensaje: err.message }, 404);
  }
  if (err instanceof ImportAlreadyFinishedError) {
    return c.json({ codigo: "importacion_finalizada", mensaje: err.message }, 409);
  }
  if (err instanceof IncompleteImportError) {
    return c.json(
      {
        codigo: "importacion_incompleta",
        mensaje: err.message,
        detalles: [`Filas enviadas: ${err.rowsSent}.`, `Filas vigentes: ${err.liveRows}.`],
      },
      409,
    );
  }
  throw err;
};
