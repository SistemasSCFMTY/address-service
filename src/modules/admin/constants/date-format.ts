// The admins work in Mexico: dates read in their time zone, not the Worker's (UTC).
export const DATE_FORMAT = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "America/Mexico_City",
});
