/** State of an application's latest key, for the admin list. */
export type ApplicationKeyState = {
  apiKeyId: string;
  /** The latest version issued for the application. */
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
  /** Null only if the application never had a key, which registration does not allow. */
  key: ApplicationKeyState | null;
};
