/** An admin as the rest of the app sees it: never the password hash. */
export type AuthenticatedAdmin = { id: string; name: string; email: string };
