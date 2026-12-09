import type { RegisterUserInput } from "../requests/register-user.request";

/** The first problem found in each field, for a form that shows errors next to its inputs. */
export type RegisterUserFieldErrors = Partial<Record<keyof RegisterUserInput, string>>;

/**
 * What a validator returns: the clean value, or the Spanish messages, one per problem, and
 * the same messages keyed by field.
 */
export type ValidationResult<T> =
  { ok: true; value: T } | { ok: false; errors: string[]; fieldErrors: RegisterUserFieldErrors };
