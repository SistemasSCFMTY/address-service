export const APPLICATION_HASH_PREFIX = "app_";
const RANDOM_BYTES = 16;

const APPLICATION_HASH_PATTERN = new RegExp(
  `^${APPLICATION_HASH_PREFIX}[0-9a-f]{${RANDOM_BYTES * 2}}$`,
);

/**
 * A new application hash: `app_` plus 32 lowercase hex characters (128 random bits).
 * It identifies the application and is stored as issued; the secret is the API key.
 */
export function generateApplicationHash(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(RANDOM_BYTES));
  let hex = "";
  for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
  return APPLICATION_HASH_PREFIX + hex;
}

/** True only for the exact shape of an issued application hash. */
export function isApplicationHashFormat(value: unknown): value is string {
  return typeof value === "string" && APPLICATION_HASH_PATTERN.test(value);
}
