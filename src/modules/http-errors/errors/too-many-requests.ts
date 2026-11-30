import { AppError } from "../models/app-error";

export const tooManyRequests = (retryAfterSeconds = 60) =>
  new AppError(
    429,
    "limite_excedido",
    "Se excedió el límite de solicitudes. Intente de nuevo en un minuto.",
    undefined,
    { "Retry-After": String(retryAfterSeconds) },
  );
