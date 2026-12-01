import type { Db } from "../../database/types/database.types";
import type { SearchAddressQuery } from "../requests/search-address.request";
import type { AddressSearchResult } from "../types/address-search.types";

/**
 * Runs `search_address` in Postgres. The function splits each value into words and cleans them;
 * nothing here builds SQL.
 */
export async function searchAddress(
  db: Db,
  query: SearchAddressQuery,
): Promise<AddressSearchResult> {
  const { data, error } = await db.rpc("search_address", {
    p_cp: query.cp ?? null,
    p_colonia: query.colonia ?? null,
    p_estado: query.estado ?? null,
    p_municipio: query.municipio ?? null,
    p_limit: query.limit,
    p_offset: query.offset,
  });
  if (error) throw new Error(`search_address failed: ${error.message}`, { cause: error });
  return data as AddressSearchResult;
}
