import { MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH } from "../constants/credential-limits";
import type { CreateAdminRequest } from "../requests/create-admin.request";

const MIN_PASSWORD_LENGTH = 12;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Problems with a new admin's data; empty when it can be saved. */
export function validateCreateAdmin(request: CreateAdminRequest): string[] {
  const problems: string[] = [];
  if (request.name.trim() === "") problems.push("The name is required.");
  const email = request.email.trim();
  if (!EMAIL_RE.test(email) || email.length > MAX_EMAIL_LENGTH) {
    problems.push("The email is not valid.");
  }
  if (
    request.password.length < MIN_PASSWORD_LENGTH ||
    request.password.length > MAX_PASSWORD_LENGTH
  ) {
    problems.push(
      `The password must have between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
    );
  }
  return problems;
}
