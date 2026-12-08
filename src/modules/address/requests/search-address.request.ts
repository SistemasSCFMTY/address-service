/** Query parameters of GET /v1/addresses, as they arrive. */
export type SearchAddressRawQuery = {
  cp?: string;
  colonia?: string;
  estado?: string;
  municipio?: string;
  limit?: string;
  offset?: string;
};

/** The same parameters after validation. A filter that wasn't sent (or was blank) is absent. */
export type SearchAddressQuery = {
  cp?: string;
  colonia?: string;
  estado?: string;
  municipio?: string;
  limit: number;
  offset: number;
};
