import type { Tier } from "../models/user.model";

/** Registration input after validation: trimmed, within the length caps, email in lowercase. */
export type RegisterUserInput = {
  firstName: string;
  lastNames: string;
  businessName: string | null;
  tier: Tier;
  email: string;
  applicationName: string;
};
