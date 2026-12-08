import type { Address } from "../models/address.model";

/** A catalogue row as `search_address` returns it: the columns a caller sees. */
export type AddressSearchItem = Pick<
  Address,
  | "postal_code"
  | "neighborhood"
  | "neighborhood_type"
  | "zone"
  | "municipality"
  | "city"
  | "state"
  | "state_code"
>;

/** What `search_address` returns: the rows of one page and how many rows match in all. */
export type AddressSearchResult = { total: number; items: AddressSearchItem[] };
