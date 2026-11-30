// Runs in the Worker and in Node (scripts/create-admin): WebCrypto and globals only.

const ALGORITHM = "pbkdf2-sha256";
/** 100,000 is the most the Workers runtime accepts for PBKDF2. */
export const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const HASH_BYTES = 32;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

function fromBase64(value: string): Uint8Array | null {
  try {
    return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

async function derive(
  password: string,
  salt: Uint8Array,
  iterations: number,
  bytes: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    bytes * 8,
  );
  return new Uint8Array(bits);
}

/** Compares every byte whatever the content, so the time doesn't tell where they differ. */
function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

/**
 * Hashes a password with a new random salt. The result carries everything needed to verify it:
 * `pbkdf2-sha256$<iterations>$<salt, base64>$<hash, base64>`.
 */
export async function hashPassword(
  password: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, iterations, HASH_BYTES);
  return [ALGORITHM, iterations, toBase64(salt), toBase64(hash)].join("$");
}

/**
 * Checks a password against a stored hash, with the iteration count stored in it.
 * A value that isn't in the format above never verifies.
 */
export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, iterationsText, saltText, hashText, ...rest] = encoded.split("$");
  if (algorithm !== ALGORITHM || rest.length > 0) return false;
  if (!iterationsText || !/^[1-9]\d{0,8}$/.test(iterationsText)) return false;
  const salt = fromBase64(saltText ?? "");
  const expected = fromBase64(hashText ?? "");
  if (!salt || !expected || salt.length === 0 || expected.length === 0) return false;
  const actual = await derive(password, salt, Number(iterationsText), expected.length);
  return constantTimeEqual(actual, expected);
}
