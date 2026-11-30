import { AppError } from "../models/app-error";

export const unauthorized = () =>
  new AppError(401, "no_autorizado", "Las credenciales no son válidas.");
