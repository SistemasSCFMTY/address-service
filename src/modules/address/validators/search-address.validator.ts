import {
  CONTROL_CHARACTERS,
  DEFAULT_LIMIT,
  DIGITS,
  MAX_LIMIT,
  MAX_OFFSET,
  MAX_TEXT_LENGTH,
  POSTAL_CODE_PREFIX,
  TEXT_FILTERS,
} from "../constants/search-address";
import { InvalidSearchParametersError } from "../http-errors/invalid-search-parameters.error";
import type { SearchAddressQuery, SearchAddressRawQuery } from "../requests/search-address.request";

/** Trims and collapses whitespace. A blank value counts as not sent. */
function clean(value: string | undefined): string | undefined {
  const cleaned = value?.replace(/\s+/g, " ").trim();
  return cleaned ? cleaned : undefined;
}

function parseInteger(
  value: string | undefined,
  name: string,
  fallback: number,
  min: number,
  max: number,
  errors: string[],
): number {
  if (value === undefined) return fallback;
  const parsed = DIGITS.test(value) ? Number(value) : NaN;
  if (Number.isNaN(parsed) || parsed < min || parsed > max) {
    errors.push(`«${name}» debe ser un número entero entre ${min} y ${max}.`);
    return fallback;
  }
  return parsed;
}

/** Checks the query parameters. Throws `InvalidSearchParametersError` listing every problem found. */
export function validateSearchAddress(raw: SearchAddressRawQuery): SearchAddressQuery {
  const errors: string[] = [];
  const query: SearchAddressQuery = { limit: DEFAULT_LIMIT, offset: 0 };

  const cp = clean(raw.cp);
  if (cp !== undefined) {
    if (POSTAL_CODE_PREFIX.test(cp)) query.cp = cp;
    else errors.push("«cp» debe tener de 1 a 5 dígitos.");
  }

  for (const name of TEXT_FILTERS) {
    const value = clean(raw[name]);
    if (value === undefined) continue;
    if (value.length > MAX_TEXT_LENGTH) {
      errors.push(`«${name}» no debe tener más de ${MAX_TEXT_LENGTH} caracteres.`);
    } else if (CONTROL_CHARACTERS.test(value)) {
      errors.push(`«${name}» contiene caracteres no válidos.`);
    } else {
      query[name] = value;
    }
  }

  if (cp === undefined && TEXT_FILTERS.every((name) => clean(raw[name]) === undefined)) {
    errors.push("Indique al menos un filtro: «cp», «colonia», «estado» o «municipio».");
  }

  query.limit = parseInteger(clean(raw.limit), "limit", DEFAULT_LIMIT, 1, MAX_LIMIT, errors);
  query.offset = parseInteger(clean(raw.offset), "offset", 0, 0, MAX_OFFSET, errors);

  if (errors.length > 0) throw new InvalidSearchParametersError(errors);
  return query;
}
