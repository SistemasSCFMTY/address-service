export const DEFAULT_LIMIT = 50;
/** One postal code has up to 291 colonias, and a form needs them in one call. */
export const MAX_LIMIT = 500;
/** Above the size of the whole catalogue (about 160,000 rows). */
export const MAX_OFFSET = 200_000;
/** The longest names in the catalogue have 60 characters. */
export const MAX_TEXT_LENGTH = 100;

export const TEXT_FILTERS = ["colonia", "estado", "municipio"] as const;
export const DIGITS = /^[0-9]+$/;
export const POSTAL_CODE_PREFIX = /^[0-9]{1,5}$/;
// Control characters, checked after whitespace is collapsed.
// eslint-disable-next-line no-control-regex
export const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
