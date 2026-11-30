import type { AppEnv } from "../../config/types/config.types";

/** What the signed session cookie carries. */
export type AdminSession = {
  adminId: string;
  /** Unix time in seconds. Checked on every request, whatever the cookie's Max-Age says. */
  expiresAt: number;
};

/** Hono generics for routes behind `requireAdminSession`: `c.get("adminId")` is the admin's id. */
export type AdminEnv = AppEnv & { Variables: { adminId: string } };
