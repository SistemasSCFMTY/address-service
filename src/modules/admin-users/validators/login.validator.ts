import { MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH } from "../constants/credential-limits";
import type { LoginRequest } from "../requests/login.request";

/**
 * Reads the login form. Returns null when a field is missing or can't belong to any account;
 * the caller answers those the same way as wrong credentials.
 */
export function parseLoginRequest(form: Record<string, unknown>): LoginRequest | null {
  const { email, password } = form;
  if (typeof email !== "string" || typeof password !== "string") return null;
  const trimmedEmail = email.trim();
  if (trimmedEmail === "" || trimmedEmail.length > MAX_EMAIL_LENGTH) return null;
  if (password === "" || password.length > MAX_PASSWORD_LENGTH) return null;
  return { email: trimmedEmail, password };
}
