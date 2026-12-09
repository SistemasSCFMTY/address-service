import type { RegisterUserInput } from "../../users/requests/register-user.request";

/** The form as typed: every field is the raw string, valid or not. */
export type RegisterUserFormValues = Record<keyof RegisterUserInput, string>;
