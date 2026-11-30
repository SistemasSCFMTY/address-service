import { createMiddleware } from "hono/factory";
import type { AdminEnv } from "../types/session.types";
import { readSession } from "../services/session.service";

export const LOGIN_PATH = "/admin/login";

/**
 * Guards the admin screens: without a valid session the request goes to the login.
 * Handlers after it read the admin's id with `c.get("adminId")`.
 */
export const requireAdminSession = createMiddleware<AdminEnv>(async (c, next) => {
  const session = await readSession(c);
  if (!session) return c.redirect(LOGIN_PATH, 302);
  c.set("adminId", session.adminId);
  await next();
});
