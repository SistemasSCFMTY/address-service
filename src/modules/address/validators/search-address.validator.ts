import { InvalidSearchParametersError } from "../http-errors/invalid-search-parameters.error";
import type { SearchAddressQuery, SearchAddressRawQuery } from "../requests/search-address.request";

export const DEFAULT_LIMIT = 50;
/** One postal code has up to 291 colonias, and a form needs them in one call. */
export const MAX_LIMIT = 500;
/** Above the size of the whole catalogue (about 160,000 rows). */
export const MAX_OFFSET = 200_000;
/** The longest names in the catalogue have 60 characters. */
export const MAX_TEXT_LENGTH = 100;

const TEXT_FILTERS = ["colonia", "estado", "municipio"] as const;
const DIGITS = /^[0-9]+$/;
// Control characters, checked after whitespace is collapsed.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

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
    if (/^[0-9]{1,5}$/.test(cp)) query.cp = cp;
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
