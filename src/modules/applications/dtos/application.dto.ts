/** State of the latest key of one of an application's environments, for the admin list. */
export type ApplicationKeyState = {
  apiKeyId: string;
  environment: string;
  /** The latest version issued for the application in that environment. */
  version: number;
  issuedAt: string;
  status: "active" | "revoked";
  revokedAt: string | null;
};

export type ApplicationListItem = {
  id: string;
  name: string;
  hash: string;
  createdAt: string;
  /** One per environment the application ever had a key in, ordered by environment. */
  keys: ApplicationKeyState[];
};
