/**
 * The data for a new admin can't be saved (empty name, invalid email, weak password).
 * `problems` has one sentence per field at fault. Thrown by the create-admin service;
 * scripts/create-admin prints the message and exits with 1.
 */
export class InvalidAdminError extends Error {
  constructor(public problems: string[]) {
    super(problems.join(" "));
    this.name = "InvalidAdminError";
  }
}
