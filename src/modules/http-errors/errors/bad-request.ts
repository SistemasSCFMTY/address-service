import { AppError } from "../models/app-error";

export const badRequest = (detalles: string[]) =>
  new AppError(
    400,
    "parametros_invalidos",
    "Los parámetros de la solicitud no son válidos.",
    detalles,
  );
