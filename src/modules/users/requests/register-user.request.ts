import type { Tier } from "../types/user.types";

/**
 * Registration input after validation: trimmed, within the length caps, email and
 * environment in lowercase.
 */
export type RegisterUserInput = {
  firstName: string;
  lastNames: string;
  businessName: string | null;
  tier: Tier;
  email: string;
  applicationName: string;
  /** The environment the first key is for. */
  environment: string;
};
