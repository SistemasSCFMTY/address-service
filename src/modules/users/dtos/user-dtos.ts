import type { ApiKey } from "../../api-keys/models/api-key";
import type { ApplicationListItem } from "../../applications/dtos/application-dtos";
import type { Application } from "../../applications/models/application";
import type { Tier, User } from "../models/user";

/** Registration input after validation: trimmed, within the length caps, email in lowercase. */
export type RegisterUserInput = {
  firstName: string;
  lastNames: string;
  businessName: string | null;
  tier: Tier;
  email: string;
  applicationName: string;
};

/** Result of a registration. `key` is the clear key: show it once and keep it nowhere. */
export type RegisteredUser = {
  user: User;
  application: Application;
  apiKey: ApiKey;
  key: string;
};

/** One user in the admin list, with each application and its key state. */
export type UserListItem = {
  id: string;
  firstName: string;
  lastNames: string;
  businessName: string | null;
  tier: Tier;
  email: string;
  createdAt: string;
  applications: ApplicationListItem[];
};
