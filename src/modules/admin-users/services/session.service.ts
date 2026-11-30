import type { Context } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import type { AppEnv } from "../../config/types/config.types";
import type { AdminSession } from "../types/session.types";

export const SESSION_COOKIE = "admin_session";
/** Fixed lifetime from login; activity doesn't extend it. */
export const SESSION_TTL_SECONDS = 30 * 60;

const COOKIE_OPTIONS = {
  path: "/admin",
  httpOnly: true,
  secure: true,
  sameSite: "Strict",
} as const;
const VERSION = "v1";
const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const nowSeconds = () => Math.floor(Date.now() / 1000);

function sessionSecret<E extends AppEnv>(c: Context<E>): string {
  const secret = c.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set to at least 32 characters.");
  }
  return secret;
}

/** Sets the session cookie: `v1.<admin id>.<expiry>`, signed with HMAC-SHA256 by Hono. */
export async function startSession<E extends AppEnv>(
  c: Context<E>,
  adminId: string,
  now = nowSeconds(),
): Promise<void> {
  const value = [VERSION, adminId, now + SESSION_TTL_SECONDS].join(".");
  await setSignedCookie(c, SESSION_COOKIE, value, sessionSecret(c), {
    ...COOKIE_OPTIONS,
    maxAge: SESSION_TTL_SECONDS,
  });
}

/** The session in the request's cookie, or null when it's missing, altered or expired. */
export async function readSession<E extends AppEnv>(
  c: Context<E>,
  now = nowSeconds(),
): Promise<AdminSession | null> {
  // undefined: no cookie. false: the signature doesn't match.
  const value = await getSignedCookie(c, sessionSecret(c), SESSION_COOKIE);
  if (!value) return null;
  const [version, adminId, expiresText, ...rest] = value.split(".");
  if (version !== VERSION || rest.length > 0) return null;
  if (!adminId || !UUID_RE.test(adminId)) return null;
  if (!expiresText || !/^\d{1,12}$/.test(expiresText)) return null;
  const expiresAt = Number(expiresText);
  if (expiresAt <= now) return null;
  return { adminId, expiresAt };
}

export function endSession<E extends AppEnv>(c: Context<E>): void {
  deleteCookie(c, SESSION_COOKIE, COOKIE_OPTIONS);
}
