/** A catalogue row as `search_address` returns it. */
export type Address = {
  postal_code: string;
  neighborhood: string;
  neighborhood_type: string;
  zone: string;
  municipality: string;
  city: string | null;
  state: string;
  state_code: string;
};

/** What `search_address` returns: the rows of one page and how many rows match in all. */
export type AddressSearchResult = { total: number; items: Address[] };
