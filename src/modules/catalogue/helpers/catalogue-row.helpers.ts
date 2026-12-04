import type { BatchRowRequest } from "../requests/import-batch.request";
import type { CatalogueRow } from "../types/catalogue-row.types";

export const toCatalogueRow = (row: BatchRowRequest): CatalogueRow => ({
  postal_code: row.codigoPostal,
  neighborhood: row.colonia,
  neighborhood_type: row.tipoAsentamiento,
  zone: row.zona,
  municipality: row.municipio,
  city: row.ciudad ?? null,
  state: row.estado,
  state_code: row.claveEstado,
});
