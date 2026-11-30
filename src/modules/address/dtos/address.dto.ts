import type { Address } from "../models/address.model";

/** One settlement (colonia) as callers see it. */
export type AddressDto = {
  codigoPostal: string;
  colonia: string;
  tipoAsentamiento: string;
  zona: string;
  municipio: string;
  /** Null when the catalogue has no city for the settlement. */
  ciudad: string | null;
  estado: string;
  /** INEGI state code, "01" to "32". */
  claveEstado: string;
};

/** One page of search results. */
export type AddressPageDto = {
  resultados: AddressDto[];
  /** Rows matching the filters, across every page. */
  total: number;
  limite: number;
  desplazamiento: number;
};

export function toAddressDto(address: Address): AddressDto {
  return {
    codigoPostal: address.postal_code,
    colonia: address.neighborhood,
    tipoAsentamiento: address.neighborhood_type,
    zona: address.zone,
    municipio: address.municipality,
    ciudad: address.city,
    estado: address.state,
    claveEstado: address.state_code,
  };
}
