import type { AddressDto } from "../dtos/address.dto";
import type { AddressSearchItem } from "../types/address-search.types";

export function toAddressDto(address: AddressSearchItem): AddressDto {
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
