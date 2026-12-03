export type Application = {
  id: string;
  userId: string;
  name: string;
  /** Identifier sent as `X-Application-Hash`. Not a secret. */
  hash: string;
  createdAt: string;
  updatedAt: string;
};
