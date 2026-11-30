import type { Tier } from "../../users/models/user";

// The admins work in Mexico: dates read in their time zone, not the Worker's (UTC).
const DATE_FORMAT = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "America/Mexico_City",
});

/** An ISO timestamp as a short Spanish date, e.g. «30 nov 2026». */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : DATE_FORMAT.format(date);
}

export const TIER_LABELS: Record<Tier, string> = { closed: "Cerrado", open: "Abierto" };

export const TIER_HINTS: Record<Tier, string> = {
  closed: "Sin límite de solicitudes.",
  open: "Hasta 15 solicitudes por minuto.",
};

export const fullName = (person: { firstName: string; lastNames: string }) =>
  `${person.firstName} ${person.lastNames}`;
