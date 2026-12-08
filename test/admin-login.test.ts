import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { requireAdminSession } from "../src/modules/admin-users/middlewares/session-guard.middleware";
import type { AdminEnv } from "../src/modules/admin-users/types/session.types";
import { hashPassword } from "../src/modules/admin-users/services/password.service";
import { SESSION_TTL_SECONDS } from "../src/modules/admin-users/constants/session";
import { startSession } from "../src/modules/admin-users/services/session.service";
import { createDb } from "../src/modules/database/services/database.service";
import { testEnv } from "./env";

// Needs the local database: `npm run db:start`.
const ORIGIN = "http://localhost";
const PASSWORD = "correct horse battery staple";
const run = crypto.randomUUID().slice(0, 8);
const activeEmail = `Admin.${run}@example.com`;
const deletedEmail = `deleted.${run}@example.com`;

const db = createDb(testEnv);
const app = createApp();
let adminId = "";

// The rate limit is per IP: each test gets its own unless it says otherwise.
let lastIp = 0;
const nextIp = () => `203.0.113.${++lastIp}`;

type PostOptions = { origin?: string | null; ip?: string; cookie?: string };

function post(path: string, form: Record<string, string>, options: PostOptions = {}) {
  const headers = new Headers({ "cf-connecting-ip": options.ip ?? nextIp() });
  const origin = options.origin === undefined ? ORIGIN : options.origin;
  if (origin) headers.set("origin", origin);
  if (options.cookie) headers.set("cookie", options.cookie);
  return app.request(
    `${ORIGIN}${path}`,
    { method: "POST", body: new URLSearchParams(form), headers },
    testEnv,
  );
}

const get = (path: string, cookie?: string) =>
  app.request(`${ORIGIN}${path}`, { headers: cookie ? { cookie } : {} }, testEnv);

const login = (email: string, password: string, options?: PostOptions) =>
  post("/admin/login", { email, password }, options);

/** `name=value` of the session cookie in a response, ready for a Cookie header. */
function sessionCookie(res: Response): string {
  const header = res.headers.get("set-cookie") ?? "";
  return header.split(";")[0] ?? "";
}

/** A session cookie issued at `now` (Unix seconds), signed like the real one. */
async function cookieIssuedAt(id: string, now: number): Promise<string> {
  const issuer = new Hono<AdminEnv>().get("/", async (c) => {
    await startSession(c, id, now);
    return c.body(null);
  });
  return sessionCookie(await issuer.request("/", {}, testEnv));
}

const expectLoginRedirect = (res: Response) => {
  expect(res.status).toBe(302);
  expect(res.headers.get("location")).toBe("/admin/login");
};

beforeAll(async () => {
  const password_hash = await hashPassword(PASSWORD);
  const { data, error } = await db
    .from("admin_user")
    .insert([
      { name: "Test Admin", email: activeEmail, password_hash },
      {
        name: "Deleted Admin",
        email: deletedEmail,
        password_hash,
        deleted_at: new Date().toISOString(),
      },
    ])
    .select("id, email");
  expect(error).toBeNull();
  adminId = data!.find((row) => row.email === activeEmail)!.id;
});

afterAll(async () => {
  const { error } = await db.from("admin_user").delete().in("email", [activeEmail, deletedEmail]);
  expect(error).toBeNull();
});

describe("GET /admin/login", () => {
  it("shows the form in Spanish with a restrictive policy", async () => {
    const res = await get("/admin/login");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    const html = await res.text();
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain('<html lang="es-MX">');
    expect(html).toContain("Correo electrónico");
    expect(html).toContain("Contraseña");
    expect(html).toContain('action="/admin/login"');
  });

  it("serves the stylesheet without a session", async () => {
    const res = await get("/admin/assets/admin.css");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/css");
  });

  it("sends an admin who is already logged in to the users screen", async () => {
    const cookie = sessionCookie(await login(activeEmail, PASSWORD));
    const res = await get("/admin/login", cookie);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/admin/users");
  });
});

describe("POST /admin/login", () => {
  it("logs in and sets the session cookie with its flags", async () => {
    const res = await login(activeEmail, PASSWORD);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/users");

    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/^admin_session=/);
    const flags = setCookie.split("; ").slice(1);
    expect(flags).toEqual(
      expect.arrayContaining([
        "HttpOnly",
        "Secure",
        "SameSite=Strict",
        "Path=/admin",
        `Max-Age=${SESSION_TTL_SECONDS}`,
      ]),
    );

    const users = await get("/admin/users", sessionCookie(res));
    expect(users.status).toBe(200);
    expect(await users.text()).toContain("<h1>Usuarios</h1>");
  });

  it("finds the admin whatever the email's letter case", async () => {
    const res = await login(`  ${activeEmail.toUpperCase()} `, PASSWORD);
    expect(res.status).toBe(303);
  });

  it("answers a wrong password and an unknown email the same way", async () => {
    const wrongPassword = await login(activeEmail, "not the password");
    const unknownEmail = await login(activeEmail.replace("Admin", "nobody"), PASSWORD);

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.headers.get("set-cookie")).toBeNull();
    }
    const body = async (res: Response) => (await res.text()).replace(/value="[^"]*"/, "");
    const wrongPasswordBody = await body(wrongPassword);
    expect(wrongPasswordBody).toContain("El correo electrónico o la contraseña no son correctos.");
    expect(await body(unknownEmail)).toBe(wrongPasswordBody);
  });

  it("answers missing fields like wrong credentials", async () => {
    const res = await post("/admin/login", { email: activeEmail });
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("doesn't let a soft-deleted admin in", async () => {
    const res = await login(deletedEmail, PASSWORD);
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});

describe("session guard", () => {
  it("redirects to the login without a session", async () => {
    expectLoginRedirect(await get("/admin/users"));
    expectLoginRedirect(await get("/admin"));
    expectLoginRedirect(await get("/admin/anything/else"));
  });

  it("puts the admin's id on the context", async () => {
    const guarded = new Hono<AdminEnv>()
      .use(requireAdminSession)
      .get("/", (c) => c.text(c.get("adminId")));
    const cookie = sessionCookie(await login(activeEmail, PASSWORD));
    const res = await guarded.request("/", { headers: { cookie } }, testEnv);
    expect(await res.text()).toBe(adminId);
  });

  it("rejects a cookie whose value was changed", async () => {
    const cookie = sessionCookie(await login(activeEmail, PASSWORD));
    expect((await get("/admin/users", cookie)).status).toBe(200);

    // Another admin id, and a later expiry, under the original signature.
    const otherId = cookie.replace(adminId, "00000000-0000-4000-8000-000000000000");
    expect(otherId).not.toBe(cookie);
    expectLoginRedirect(await get("/admin/users", otherId));

    const expiry = /\.(\d+)\./.exec(decodeURIComponent(cookie))![1]!;
    const laterExpiry = cookie.replace(expiry, String(Number(expiry) + 86_400));
    expect(laterExpiry).not.toBe(cookie);
    expectLoginRedirect(await get("/admin/users", laterExpiry));
  });

  it("rejects a cookie whose signature was changed or removed", async () => {
    const cookie = sessionCookie(await login(activeEmail, PASSWORD));
    const flipped = cookie.slice(0, -6) + (cookie.at(-6) === "A" ? "B" : "A") + cookie.slice(-5);
    expectLoginRedirect(await get("/admin/users", flipped));

    const expiry = Math.floor(Date.now() / 1000) + 600;
    expectLoginRedirect(await get("/admin/users", `admin_session=v1.${adminId}.${expiry}`));
  });

  it("rejects an expired session even if the browser still sends the cookie", async () => {
    const now = Math.floor(Date.now() / 1000);
    const live = await cookieIssuedAt(adminId, now - SESSION_TTL_SECONDS + 60);
    expect((await get("/admin/users", live)).status).toBe(200);

    const expired = await cookieIssuedAt(adminId, now - SESSION_TTL_SECONDS - 1);
    expectLoginRedirect(await get("/admin/users", expired));
  });
});

describe("CSRF", () => {
  it("rejects a form post from another origin", async () => {
    const res = await login(activeEmail, PASSWORD, { origin: "https://evil.example" });
    expect(res.status).toBe(403);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(await res.text()).toContain("Solicitud rechazada");
  });

  it("rejects a form post without an origin", async () => {
    const res = await login(activeEmail, PASSWORD, { origin: null });
    expect(res.status).toBe(403);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("covers the logout too", async () => {
    const cookie = sessionCookie(await login(activeEmail, PASSWORD));
    const res = await post("/admin/logout", {}, { origin: "https://evil.example", cookie });
    expect(res.status).toBe(403);
  });
});

describe("login rate limit", () => {
  it("stops an IP after five attempts in a minute, even with the right password", async () => {
    const ip = "198.51.100.7";
    for (let attempt = 1; attempt <= 5; attempt++) {
      const res = await login(activeEmail, "not the password", { ip });
      expect(res.status, `attempt ${attempt}`).toBe(401);
    }

    const blocked = await login(activeEmail, PASSWORD, { ip });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect(blocked.headers.get("set-cookie")).toBeNull();
    expect(await blocked.text()).toContain("Demasiados intentos de inicio de sesión.");

    // Another IP is not affected.
    expect((await login(activeEmail, PASSWORD, { ip: "198.51.100.8" })).status).toBe(303);
  });
});

describe("POST /admin/logout", () => {
  it("clears the cookie and goes back to the login", async () => {
    const cookie = sessionCookie(await login(activeEmail, PASSWORD));
    const res = await post("/admin/logout", {}, { cookie });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/login");

    const cleared = res.headers.get("set-cookie") ?? "";
    expect(cleared).toMatch(/^admin_session=;/);
    expect(cleared).toContain("Max-Age=0");
    expect(cleared).toContain("Path=/admin");
    expectLoginRedirect(await get("/admin/users", sessionCookie(res)));
  });
});
