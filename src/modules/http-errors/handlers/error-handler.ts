import type { Context } from "hono";
import type { ErrorBody } from "../dtos/error-body";
import { AppError } from "../models/app-error";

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
