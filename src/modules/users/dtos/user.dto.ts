import type { ApiKey } from "../../api-keys/models/api-key.model";
import type { ApplicationListItem } from "../../applications/dtos/application.dto";
import type { Application } from "../../applications/models/application.model";
import type { Tier, User } from "../models/user.model";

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
