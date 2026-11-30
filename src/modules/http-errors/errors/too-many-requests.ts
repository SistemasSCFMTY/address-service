import { AppError } from "../models/app-error";

export const tooManyRequests = () =>
  new AppError(
    429,
    "limite_excedido",
    "Se excedió el límite de solicitudes. Intente de nuevo en un minuto.",
  );
