import type { RegisterUserFormValues } from "../requests/register-user-form.request";

export const EMPTY_REGISTER_USER_FORM: RegisterUserFormValues = {
  firstName: "",
  lastNames: "",
  businessName: "",
  tier: "",
  email: "",
  applicationName: "",
  environment: "",
};
