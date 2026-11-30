import type { RegisterUserInput } from "../../users/requests/register-user.request";

/** The form as typed: every field is the raw string, valid or not. */
export type RegisterUserFormValues = Record<keyof RegisterUserInput, string>;

export const EMPTY_REGISTER_USER_FORM: RegisterUserFormValues = {
  firstName: "",
  lastNames: "",
  businessName: "",
  tier: "",
  email: "",
  applicationName: "",
};
