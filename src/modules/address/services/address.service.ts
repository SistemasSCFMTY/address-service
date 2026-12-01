import type { Db } from "../../database/types/database.types";
import type { AddressPageDto } from "../dtos/address.dto";
import { toAddressDto } from "../helpers/address.helpers";
import { searchAddress } from "../repositories/address.repository";
import type { SearchAddressQuery } from "../requests/search-address.request";

/** Searches the catalogue and shapes one page of results for the caller. */
export async function searchAddresses(db: Db, query: SearchAddressQuery): Promise<AddressPageDto> {
  const result = await searchAddress(db, query);
  return {
    resultados: result.items.map(toAddressDto),
    total: result.total,
    limite: query.limit,
    desplazamiento: query.offset,
  };
}
