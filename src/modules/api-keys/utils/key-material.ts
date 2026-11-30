/** Every key starts with this, so a leaked one is easy to recognise. */
export const API_KEY_PREFIX = "adds_scf";
export const API_KEY_RANDOM_LENGTH = 24;
export const API_KEY_LENGTH = API_KEY_PREFIX.length + API_KEY_RANDOM_LENGTH;

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
// Largest multiple of the alphabet size that fits in a byte (248). Bytes at or above it are
// thrown away: keeping them would make the first characters of the alphabet more likely.
const UNBIASED_LIMIT = 256 - (256 % ALPHABET.length);

const API_KEY_PATTERN = new RegExp(`^${API_KEY_PREFIX}[A-Za-z0-9]{${API_KEY_RANDOM_LENGTH}}$`);
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;

/** `length` characters drawn uniformly from A–Z, a–z, 0–9 (rejection sampling, no modulo bias). */
export function randomAlphanumeric(length: number): string {
  let out = "";
  // getRandomValues takes at most 65,536 bytes per call.
  const bytes = new Uint8Array(Math.min(Math.max(length * 2, 16), 65_536));
  while (out.length < length) {
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte >= UNBIASED_LIMIT) continue;
      out += ALPHABET[byte % ALPHABET.length];
      if (out.length === length) break;
    }
  }
  return out;
}

/** A new clear key: `adds_scf` plus 24 random characters (about 143 bits). */
export function generateApiKey(): string {
  return API_KEY_PREFIX + randomAlphanumeric(API_KEY_RANDOM_LENGTH);
}

/** True only for the exact shape of an issued key. Call it before touching the database. */
export function isApiKeyFormat(value: unknown): value is string {
  return typeof value === "string" && API_KEY_PATTERN.test(value);
}

/** SHA-256 of the key as 64 lowercase hex characters. This is the only form that is stored. */
export async function hashApiKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  let hex = "";
  for (const byte of new Uint8Array(digest)) hex += byte.toString(16).padStart(2, "0");
  return hex;
}

export function isKeyHashFormat(value: unknown): value is string {
  return typeof value === "string" && SHA256_HEX_PATTERN.test(value);
}

/**
 * Compares two strings without stopping at the first difference, so the time taken says
 * nothing about where they differ. Meant for hashes and identifiers of a known, public length:
 * a length mismatch returns false straight away.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i]! ^ right[i]!;
  return diff === 0;
}
