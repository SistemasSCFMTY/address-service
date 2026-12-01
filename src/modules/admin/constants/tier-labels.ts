import type { Tier } from "../../users/types/user.types";

export const TIER_LABELS: Record<Tier, string> = { closed: "Cerrado", open: "Abierto" };

export const TIER_HINTS: Record<Tier, string> = {
  closed: "Sin límite de solicitudes.",
  open: "Hasta 15 solicitudes por minuto.",
};
