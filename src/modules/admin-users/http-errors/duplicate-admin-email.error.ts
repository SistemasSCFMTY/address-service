/**
 * Another admin already has that email (unique violation on admin_user_email_key).
 * Raised from the insert, not a check before it, so two concurrent creates can't both pass.
 * scripts/create-admin prints the message and exits with 1.
 */
export class DuplicateAdminEmailError extends Error {
  constructor() {
    super("An admin with that email already exists.");
    this.name = "DuplicateAdminEmailError";
  }
}
