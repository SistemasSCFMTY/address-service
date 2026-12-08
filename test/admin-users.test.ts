import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import type { AdminEnv } from "../src/modules/admin-users/types/session.types";
import { startSession } from "../src/modules/admin-users/services/session.service";
import { usersPage } from "../src/modules/admin/views/users-page.view";
import { findApiKeyByHash } from "../src/modules/api-keys/services/api-key.service";
import { hashApiKey } from "../src/modules/api-keys/utils/key-material";
import { registerUser } from "../src/modules/users/services/user.service";
import { createDb } from "../src/modules/database/services/database.service";
import { compactHtml, withCompactHtml } from "./compact-html";
import { testEnv } from "./env";

// Needs the local database: `npm run db:start`.
const ORIGIN = "http://localhost";
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const KEY_PATTERN = /adds_scf[A-Za-z0-9]{24}/g;
const HASH_PATTERN = /app_[0-9a-f]{32}/;
/** Every key of these tests is for this environment unless the test says otherwise. */
const ENV = "?environment=production";

const run = crypto.randomUUID().slice(0, 8);
const emailDomain = `admin-users-${run}.test`;

const db = createDb(testEnv);
const app = createApp();
let adminId = "";
let otherAdminId = "";
let cookie = "";
let sequence = 0;

type PostOptions = { origin?: string | null; cookie?: string | null };

function post(path: string, form: Record<string, string>, options: PostOptions = {}) {
  const headers = new Headers();
  const origin = options.origin === undefined ? ORIGIN : options.origin;
  if (origin) headers.set("origin", origin);
  const sent = options.cookie === undefined ? cookie : options.cookie;
  if (sent) headers.set("cookie", sent);
  return withCompactHtml(
    app.request(
      `${ORIGIN}${path}`,
      { method: "POST", body: new URLSearchParams(form), headers },
      testEnv,
    ),
  );
}

const get = (path: string, sent: string | null = cookie) =>
  withCompactHtml(
    app.request(`${ORIGIN}${path}`, { headers: sent ? { cookie: sent } : {} }, testEnv),
  );

const listHtml = async () => (await get("/admin/users")).text();

function form(overrides: Record<string, string> = {}) {
  sequence += 1;
  return {
    firstName: "María",
    lastNames: "López Hernández",
    businessName: "Ejemplo, S.A. de C.V.",
    tier: "open",
    email: `usuario${sequence}@${emailDomain}`,
    applicationName: "Portal de clientes",
    environment: "production",
    ...overrides,
  };
}

/** Registers through the screen and reads the key and the hash off the page, like an admin. */
async function registerOnScreen(overrides: Record<string, string> = {}) {
  const input = form(overrides);
  const res = await post("/admin/users", input);
  const html = await res.text();
  expect(res.status, html).toBe(201);
  const keys = html.match(KEY_PATTERN) ?? [];
  expect(keys).toHaveLength(1);
  const applicationHash = HASH_PATTERN.exec(html)![0];
  const { data } = await db.from("application").select("id").eq("hash", applicationHash).single();
  return { input, res, html, key: keys[0]!, applicationHash, applicationId: data!.id as string };
}

async function keyRows(applicationId: string) {
  const { data, error } = await db
    .from("api_key")
    .select("*")
    .eq("application_id", applicationId)
    .order("environment")
    .order("version");
  expect(error).toBeNull();
  return data ?? [];
}

async function usersWithEmail(email: string) {
  const { data, error } = await db.from("user").select("id").eq("email", email);
  expect(error).toBeNull();
  return data ?? [];
}

async function insertAdmin(name: string): Promise<string> {
  const { data, error } = await db
    .from("admin_user")
    .insert({ name, email: `${name}@${emailDomain}`, password_hash: "not-a-real-hash" })
    .select("id")
    .single();
  expect(error).toBeNull();
  return data!.id as string;
}

/** The part of the list that belongs to one application: its table row. */
function rowOf(html: string, applicationHash: string): string {
  const row = html.split("<tr>").find((part) => part.includes(applicationHash));
  expect(row, `row of ${applicationHash}`).toBeDefined();
  return row!.split("</tr>")[0]!;
}

const expectLoginRedirect = (res: Response) => {
  expect(res.status).toBe(302);
  expect(res.headers.get("location")).toBe("/admin/login");
};

beforeAll(async () => {
  adminId = await insertAdmin("admin-pantalla");
  otherAdminId = await insertAdmin("admin-otro");
  // A session cookie signed like the login's, without spending login attempts.
  const issuer = new Hono<AdminEnv>().get("/", async (c) => {
    await startSession(c, adminId);
    return c.body(null);
  });
  const res = await issuer.request("/", {}, testEnv);
  cookie = (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  expect(cookie).toMatch(/^admin_session=/);
});

afterAll(async () => {
  const { data: users } = await db.from("user").select("id").like("email", `%@${emailDomain}`);
  const userIds = (users ?? []).map((user) => user.id as string);
  if (userIds.length > 0) {
    await db.from("api_key").delete().in("user_id", userIds);
    await db.from("application").delete().in("user_id", userIds);
    await db.from("user").delete().in("id", userIds);
  }
  await db.from("admin_user").delete().like("email", `%@${emailDomain}`);
});

describe("GET /admin/users", () => {
  it("lists a registered user with tier, application hash and key state", async () => {
    const { input, applicationHash, applicationId } = await registerOnScreen({
      tier: "closed",
      applicationName: "Backoffice",
    });

    const res = await get("/admin/users");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const html = await res.text();
    expect(html).toContain("<h1>Usuarios</h1>");
    for (const heading of [
      "Usuario",
      "Nivel",
      "Aplicación y hash",
      "Entorno",
      "Clave",
      "Acciones",
    ]) {
      expect(html).toContain(`<th scope="col">${heading}</th>`);
    }

    const row = rowOf(html, applicationHash);
    expect(row).toContain("María López Hernández");
    expect(row).toContain("Ejemplo, S.A. de C.V.");
    expect(row).toContain(input.email);
    expect(row).toContain("Cerrado");
    expect(row).toContain("Backoffice");
    expect(row).toContain("Versión 1");
    expect(row).toContain("Activa");
    expect(row).toMatch(/Emitida el <time datetime="[^"]+">\d{1,2} [a-z]{3,4}\.? \d{4}<\/time>/);
    expect(row).toContain('<td data-label="Entorno">production</td>');
    expect(row).toContain(`href="/admin/applications/${applicationId}/reissue${ENV}"`);
    expect(row).toContain(`href="/admin/applications/${applicationId}/revoke${ENV}"`);
    expect(row).toContain(`href="/admin/applications/${applicationId}/environments/new"`);
  });

  it("answers an unknown address with the 404 page, and sends a visitor without a session to the login", async () => {
    const res = await get("/admin/no-existe");
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain("<h1>Página no encontrada</h1>");
    expect(html).toContain('href="/admin/users"');

    const anonymous = await get("/admin/no-existe", null);
    expect(anonymous.status).toBe(302);
    expect(anonymous.headers.get("location")).toBe("/admin/login");

    const posted = await post("/admin/no-existe", {});
    expect(posted.status).toBe(404);
  });

  it("says so when there are no users", () => {
    const html = compactHtml(usersPage({ users: [] }).toString());
    expect(html).toContain("Aún no hay usuarios registrados.");
    expect(html).not.toContain("<table");
    expect(html).toContain('href="/admin/users/new"');
  });

  it("ignores a notice code it doesn't know", async () => {
    const res = await get("/admin/users?aviso=%3Cscript%3E");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain("<script");
  });
});

describe("session guard", () => {
  it("sends every route of the screen to the login without a session", async () => {
    const input = form();
    for (const path of [
      "/admin/users",
      "/admin/users/new",
      `/admin/applications/${UNKNOWN_ID}/revoke${ENV}`,
      `/admin/applications/${UNKNOWN_ID}/reissue${ENV}`,
      `/admin/applications/${UNKNOWN_ID}/environments/new`,
    ]) {
      expectLoginRedirect(await get(path, null));
    }
    expectLoginRedirect(await post("/admin/users", input, { cookie: null }));
    expect(await usersWithEmail(input.email)).toHaveLength(0);

    const { applicationId } = await registerOnScreen();
    for (const action of ["revoke", "reissue"]) {
      expectLoginRedirect(
        await post(
          `/admin/applications/${applicationId}/${action}${ENV}`,
          { version: "1" },
          {
            cookie: null,
          },
        ),
      );
    }
    expect(await keyRows(applicationId)).toMatchObject([{ version: 1, revoked_at: null }]);
  });
});

describe("GET /admin/users/new", () => {
  it("shows the form with a label for every field and both tiers explained", async () => {
    const res = await get("/admin/users/new");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<form method="post" action="/admin/users"');
    for (const name of [
      "firstName",
      "lastNames",
      "businessName",
      "email",
      "applicationName",
      "environment",
    ]) {
      expect(html).toContain(`<label for="${name}">`);
      expect(html).toContain(`id="${name}" name="${name}"`);
    }
    expect(html).toContain("<legend>Nivel</legend>");
    expect(html).toContain("Cerrado (closed)");
    expect(html).toContain("Sin límite de solicitudes.");
    expect(html).toContain("Abierto (open)");
    expect(html).toContain("Hasta 15 solicitudes por minuto.");
    expect(html).not.toContain("checked");
  });
});

describe("POST /admin/users", () => {
  it("registers the user and shows a working key once, with the application hash", async () => {
    const { input, res, html, key, applicationHash, applicationId } = await registerOnScreen({
      tier: "closed",
    });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(html).toContain("Usuario registrado");
    expect(html).toContain("Copie la clave ahora.");
    expect(html).toContain("Es la única vez que se muestra");

    expect(html).toContain("<dt>Entorno</dt><dd>production</dd>");
    const lookup = await findApiKeyByHash(db, await hashApiKey(key));
    expect(lookup).toMatchObject({
      version: 1,
      environment: "production",
      revokedAt: null,
      applicationId,
      applicationHash,
      tier: "closed",
    });
    expect(await keyRows(applicationId)).toMatchObject([
      { version: 1, issued_by: adminId, revoked_at: null },
    ]);
    const { data: user } = await db.from("user").select("*").eq("email", input.email).single();
    expect(user).toMatchObject({
      first_name: "María",
      last_names: "López Hernández",
      business_name: "Ejemplo, S.A. de C.V.",
      tier: "closed",
    });
  });

  it("puts the key in no header, and in no later page", async () => {
    const { res, key, applicationHash, applicationId } = await registerOnScreen();
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("set-cookie")).toBeNull();
    for (const [name, value] of res.headers) {
      expect(`${name}: ${value}`).not.toContain(key);
    }

    const list = await get("/admin/users");
    expect(list.headers.get("set-cookie")).toBeNull();
    const html = await list.text();
    expect(html).toContain(applicationHash);
    expect(html).not.toContain(key);
    expect(html).not.toMatch(KEY_PATTERN);
    expect(html).not.toContain(await hashApiKey(key));

    for (const path of [
      "/admin/users/new",
      `/admin/applications/${applicationId}/reissue${ENV}`,
      `/admin/applications/${applicationId}/revoke${ENV}`,
    ]) {
      expect(await (await get(path)).text()).not.toMatch(KEY_PATTERN);
    }
  });

  it("doesn't issue a second key when the page is reloaded", async () => {
    const { input, applicationId } = await registerOnScreen();
    const again = await post("/admin/users", input);
    expect(again.status).toBe(409);
    expect(await again.text()).not.toMatch(KEY_PATTERN);
    expect(await usersWithEmail(input.email)).toHaveLength(1);
    expect(await keyRows(applicationId)).toHaveLength(1);
  });

  it("shows the form again with what was typed and each error next to its field", async () => {
    const input = form({
      firstName: "",
      lastNames: "Ñandú Peña",
      tier: "premium",
      email: "no-es-un-correo",
      applicationName: "",
    });
    const res = await post("/admin/users", input);
    expect(res.status).toBe(400);
    const html = await res.text();
    expect(html).toContain("No fue posible registrar al usuario.");
    expect(html).not.toMatch(KEY_PATTERN);

    // What was typed is still there.
    expect(html).toContain('value="Ñandú Peña"');
    expect(html).toContain('value="Ejemplo, S.A. de C.V."');
    expect(html).toContain('value="no-es-un-correo"');

    // Each message is tied to its input.
    const errors: Record<string, string> = {
      firstName: "El nombre es obligatorio.",
      email: "El correo electrónico no tiene un formato válido.",
      applicationName: "El nombre de la aplicación es obligatorio.",
    };
    for (const [name, message] of Object.entries(errors)) {
      expect(html).toContain(`<p class="field-error" id="${name}-error">${message}</p>`);
      const input = new RegExp(`<input id="${name}"[^>]*>`).exec(html)![0];
      expect(input).toContain('aria-invalid="true"');
      expect(input).toContain(`${name}-error`);
    }
    expect(html).toContain(
      '<p class="field-error" id="tier-error">Seleccione un nivel válido: closed u open.</p>',
    );
    expect(html).not.toContain('id="lastNames-error"');
    expect(html).not.toContain('id="businessName-error"');

    expect(await usersWithEmail(input.email)).toHaveLength(0);
  });

  it("keeps the chosen tier when another field fails", async () => {
    const html = await (await post("/admin/users", form({ tier: "closed", email: "" }))).text();
    expect(/<input id="tier-closed"[^>]*>/.exec(html)![0]).toContain("checked");
    expect(/<input id="tier-open"[^>]*>/.exec(html)![0]).not.toContain("checked");
    expect(html).toContain("El correo electrónico es obligatorio.");
  });

  it("shows the form again when the email is already registered", async () => {
    const { input } = await registerOnScreen();
    const res = await post(
      "/admin/users",
      form({ firstName: "Otra", email: input.email.toUpperCase(), applicationName: "Otra app" }),
    );
    expect(res.status).toBe(409);
    const html = await res.text();
    expect(html).toContain(
      '<p class="field-error" id="email-error">Ya existe un usuario registrado con ese correo electrónico.</p>',
    );
    expect(html).toContain('value="Otra"');
    expect(html).toContain(`value="${input.email.toUpperCase()}"`);
    expect(html).toContain('value="Otra app"');
    expect(html).not.toMatch(KEY_PATTERN);
    expect(await usersWithEmail(input.email)).toHaveLength(1);
  });

  it("escapes what the admin typed, on every page that shows it", async () => {
    const firstName = "<script>alert(1)</script>";
    const applicationName = '"><img src=x onerror=alert(1)>';
    const { html: keyPage, applicationId } = await registerOnScreen({
      firstName,
      applicationName,
      businessName: "Pérez & Hijos <b>",
    });
    const pages = [
      keyPage,
      await listHtml(),
      await (await get(`/admin/applications/${applicationId}/revoke${ENV}`)).text(),
      await (await get(`/admin/applications/${applicationId}/reissue${ENV}`)).text(),
      // The form re-rendered with the same values, in attributes this time.
      await (await post("/admin/users", form({ firstName, applicationName, email: "" }))).text(),
    ];
    for (const html of pages) {
      expect(html).not.toContain("<script");
      expect(html).not.toContain("<img");
      expect(html).not.toContain("<b>");
      expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
      expect(html).toContain("&quot;&gt;&lt;img src=x onerror=alert(1)&gt;");
    }
    expect(pages[1]).toContain("Pérez &amp; Hijos &lt;b&gt;");
  });
});

describe("confirmation step", () => {
  it("asks before reissuing or revoking, and changes nothing by itself", async () => {
    const { input, applicationHash, applicationId } = await registerOnScreen();

    for (const [action, title, button] of [
      ["reissue", "Emitir una nueva clave", "Sí, emitir nueva clave"],
      ["revoke", "Revocar la clave", "Sí, revocar la clave"],
    ] as const) {
      const res = await get(`/admin/applications/${applicationId}/${action}${ENV}`);
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain(`<h1>${title}</h1>`);
      expect(html).toContain(button);
      expect(html).toContain(input.email);
      expect(html).toContain("Portal de clientes");
      expect(html).toContain(applicationHash);
      expect(html).toContain("<dt>Entorno</dt><dd>production</dd>");
      expect(html).toContain("Versión 1, activa");
      expect(html).toContain(
        `<form method="post" action="/admin/applications/${applicationId}/${action}${ENV}">`,
      );
      expect(html).toContain('<input type="hidden" name="version" value="1"');
      expect(html).toContain('<a href="/admin/users">Cancelar</a>');
    }
    expect(await keyRows(applicationId)).toMatchObject([{ version: 1, revoked_at: null }]);
  });

  it("refuses a post that didn't go through the confirmation, or confirmed an older key", async () => {
    const { key, applicationId } = await registerOnScreen();
    for (const action of ["reissue", "revoke"]) {
      const bodies: Record<string, string>[] = [
        {},
        { version: "0" },
        { version: "2" },
        { version: "01" },
      ];
      for (const body of bodies) {
        const res = await post(`/admin/applications/${applicationId}/${action}${ENV}`, body);
        expect(res.status).toBe(409);
        const html = await res.text();
        expect(html).toContain("La clave de ese entorno cambió");
        expect(html).not.toMatch(KEY_PATTERN);
      }
    }
    expect(await keyRows(applicationId)).toMatchObject([{ version: 1, revoked_at: null }]);
    expect((await findApiKeyByHash(db, await hashApiKey(key)))?.revokedAt).toBeNull();
  });
});

describe("POST /admin/applications/:id/reissue", () => {
  it("issues the next version, shows it once and revokes the old key as this admin", async () => {
    // Registered by another admin, so the stamps below can only come from the screen.
    const registered = await registerUser(db, form(), otherAdminId);
    const applicationId = registered.application.id;

    const res = await post(`/admin/applications/${applicationId}/reissue${ENV}`, { version: "1" });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("set-cookie")).toBeNull();
    const html = await res.text();
    expect(html).toContain("Nueva clave emitida");
    expect(html).toContain("Se emitió la versión 2");
    expect(html).toContain("La versión 1 quedó revocada");
    expect(html).toContain("Copie la clave ahora.");
    expect(html).toContain(registered.application.hash);
    const keys = html.match(KEY_PATTERN) ?? [];
    expect(keys).toHaveLength(1);
    const newKey = keys[0]!;
    expect(newKey).not.toBe(registered.key);

    const rows = await keyRows(applicationId);
    expect(rows).toMatchObject([
      { version: 1, issued_by: otherAdminId, revoked_by: adminId },
      { version: 2, issued_by: adminId, revoked_at: null, revoked_by: null },
    ]);
    expect(rows[0]!.revoked_at).not.toBeNull();

    const oldLookup = await findApiKeyByHash(db, await hashApiKey(registered.key));
    expect(oldLookup?.revokedAt).not.toBeNull();
    expect(await findApiKeyByHash(db, await hashApiKey(newKey))).toMatchObject({
      version: 2,
      revokedAt: null,
      applicationId,
      applicationHash: registered.application.hash,
    });

    const list = await listHtml();
    expect(list).not.toMatch(KEY_PATTERN);
    const row = rowOf(list, registered.application.hash);
    expect(row).toContain("Versión 2");
    expect(row).toContain("Activa");
  });

  it("doesn't issue one more key when the page is reloaded", async () => {
    const { applicationId } = await registerOnScreen();
    const path = `/admin/applications/${applicationId}/reissue${ENV}`;
    expect((await post(path, { version: "1" })).status).toBe(200);

    const again = await post(path, { version: "1" });
    expect(again.status).toBe(409);
    expect(await again.text()).not.toMatch(KEY_PATTERN);
    expect(await keyRows(applicationId)).toHaveLength(2);
  });

  it("gives a revoked application a key again", async () => {
    const { applicationId, applicationHash } = await registerOnScreen();
    expect(
      (await post(`/admin/applications/${applicationId}/revoke${ENV}`, { version: "1" })).status,
    ).toBe(303);

    const confirm = await (await get(`/admin/applications/${applicationId}/reissue${ENV}`)).text();
    expect(confirm).toContain("Versión 1, revocada");
    expect(confirm).toContain("Se emitirá la versión 2.");

    const res = await post(`/admin/applications/${applicationId}/reissue${ENV}`, { version: "1" });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).not.toContain("quedó revocada");
    const key = html.match(KEY_PATTERN)![0];
    expect(await findApiKeyByHash(db, await hashApiKey(key))).toMatchObject({
      version: 2,
      revokedAt: null,
      applicationHash,
    });
  });
});

describe("POST /admin/applications/:id/revoke", () => {
  it("revokes the key as this admin and goes back to the list", async () => {
    const registered = await registerUser(db, form(), otherAdminId);
    const applicationId = registered.application.id;

    const res = await post(`/admin/applications/${applicationId}/revoke${ENV}`, { version: "1" });
    expect(res.status).toBe(303);
    const location = res.headers.get("location")!;
    expect(location).toBe("/admin/users?aviso=clave-revocada");

    const rows = await keyRows(applicationId);
    expect(rows).toMatchObject([{ version: 1, issued_by: otherAdminId, revoked_by: adminId }]);
    expect(rows[0]!.revoked_at).not.toBeNull();
    const lookup = await findApiKeyByHash(db, await hashApiKey(registered.key));
    expect(lookup?.revokedAt).not.toBeNull();

    const html = await (await get(location)).text();
    expect(html).toMatch(/<p class="notice" role="status">Se revocó la clave\./);
    const row = rowOf(html, registered.application.hash);
    expect(row).toContain("Versión 1");
    expect(row).toContain("Revocada");
    expect(row).toContain("Revocada el <time");
    // Nothing left to revoke; a new key can still be issued.
    expect(row).not.toContain(`/admin/applications/${applicationId}/revoke?`);
    expect(row).toContain(`/admin/applications/${applicationId}/reissue?environment=production"`);
  });

  it("explains that there is no active key instead of failing", async () => {
    const { applicationId } = await registerOnScreen();
    const path = `/admin/applications/${applicationId}/revoke${ENV}`;
    expect((await post(path, { version: "1" })).status).toBe(303);

    for (const res of [await post(path, { version: "1" }), await get(path)]) {
      expect(res.status).toBe(409);
      expect(res.headers.get("content-type")).toContain("text/html");
      const html = await res.text();
      expect(html).toContain('role="alert"');
      expect(html).toContain("La aplicación no tiene una clave activa");
      expect(html).toContain("<h1>Usuarios</h1>");
    }
    expect(await keyRows(applicationId)).toHaveLength(1);
  });
});

describe("environments", () => {
  const environmentsPath = (applicationId: string) =>
    `/admin/applications/${applicationId}/environments`;

  it("issues the first key of another environment and leaves the others working", async () => {
    const { key, applicationHash, applicationId } = await registerOnScreen();

    const formPage = await get(`${environmentsPath(applicationId)}/new`);
    expect(formPage.status).toBe(200);
    const formHtml = await formPage.text();
    expect(formHtml).toContain("<h1>Agregar entorno</h1>");
    expect(formHtml).toContain(`<form method="post" action="${environmentsPath(applicationId)}"`);
    expect(formHtml).toContain('<label for="environment">');
    expect(formHtml).toContain("<dt>Entornos con clave</dt><dd>production</dd>");

    const res = await post(environmentsPath(applicationId), { environment: "  Staging " });
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("location")).toBeNull();
    const html = await res.text();
    expect(html).toContain("Clave emitida");
    expect(html).toContain("Se emitió la primera clave del entorno «staging»");
    expect(html).toContain("<dt>Entorno</dt><dd>staging</dd>");
    const keys = html.match(KEY_PATTERN) ?? [];
    expect(keys).toHaveLength(1);

    expect(await keyRows(applicationId)).toMatchObject([
      { environment: "production", version: 1, revoked_at: null },
      { environment: "staging", version: 1, issued_by: adminId, revoked_at: null },
    ]);
    expect(await findApiKeyByHash(db, await hashApiKey(keys[0]!))).toMatchObject({
      environment: "staging",
      version: 1,
      revokedAt: null,
      applicationHash,
    });
    expect((await findApiKeyByHash(db, await hashApiKey(key)))?.revokedAt).toBeNull();

    // The list has one row per environment, each with its own actions.
    const list = await listHtml();
    expect(list).not.toMatch(KEY_PATTERN);
    expect(list).toContain(`href="/admin/applications/${applicationId}/reissue${ENV}"`);
    expect(list).toContain(
      `href="/admin/applications/${applicationId}/reissue?environment=staging"`,
    );
    expect(list).toContain(
      `href="/admin/applications/${applicationId}/revoke?environment=staging"`,
    );
    expect(rowOf(list, applicationHash)).toContain('rowspan="2" data-label="Aplicación y hash"');
  });

  it("acts on one environment only", async () => {
    const { applicationId } = await registerOnScreen();
    expect((await post(environmentsPath(applicationId), { environment: "staging" })).status).toBe(
      201,
    );
    const staging = `/admin/applications/${applicationId}/reissue?environment=staging`;
    const confirm = await (await get(staging)).text();
    expect(confirm).toContain("<dt>Entorno</dt><dd>staging</dd>");
    expect((await post(staging, { version: "1" })).status).toBe(200);
    expect(
      (
        await post(`/admin/applications/${applicationId}/revoke?environment=STAGING`, {
          version: "2",
        })
      ).status,
    ).toBe(303);
    const rows = await keyRows(applicationId);
    expect(rows.map((row) => [row.environment, row.version, row.revoked_at === null])).toEqual([
      ["production", 1, true],
      ["staging", 1, false],
      ["staging", 2, false],
    ]);
  });

  it("refuses an environment that already has a key, so a reload issues nothing", async () => {
    const { applicationId } = await registerOnScreen();
    const body = { environment: "qa" };
    expect((await post(environmentsPath(applicationId), body)).status).toBe(201);
    for (const environment of ["qa", "QA ", "production"]) {
      const again = await post(environmentsPath(applicationId), { environment });
      expect(again.status).toBe(409);
      const html = await again.text();
      expect(html).toContain("La aplicación ya tiene una clave en ese entorno.");
      expect(html).toContain('id="environment-error"');
      expect(html).not.toMatch(KEY_PATTERN);
    }
    expect(await keyRows(applicationId)).toHaveLength(2);
  });

  it("shows the form again for an empty or too long environment", async () => {
    const { applicationId } = await registerOnScreen();
    const cases: [string, string][] = [
      ["  ", "El entorno es obligatorio."],
      ["a".repeat(51), "El entorno no debe exceder 50 caracteres."],
    ];
    for (const [environment, message] of cases) {
      const res = await post(environmentsPath(applicationId), { environment });
      expect(res.status).toBe(400);
      const html = await res.text();
      expect(html).toContain(`<p class="field-error" id="environment-error">${message}</p>`);
      expect(html).not.toMatch(KEY_PATTERN);
    }
    expect(await keyRows(applicationId)).toHaveLength(1);
  });

  it("escapes the environment the admin typed", async () => {
    const { applicationId } = await registerOnScreen();
    const environment = '"><b>x</b>&';
    const res = await post(environmentsPath(applicationId), { environment });
    expect(res.status).toBe(201);
    const encoded = encodeURIComponent(environment);
    const pages = [
      await res.text(),
      await listHtml(),
      await (
        await get(`/admin/applications/${applicationId}/revoke?environment=${encoded}`)
      ).text(),
    ];
    for (const html of pages) {
      expect(html).not.toContain("<b>x</b>");
      expect(html).toContain("&quot;&gt;&lt;b&gt;x&lt;/b&gt;&amp;");
    }
    expect(pages[2]).toContain("<h1>Revocar la clave</h1>");
  });

  it("answers with the list when the environment has no key, and for a missing application", async () => {
    const { applicationId } = await registerOnScreen();
    for (const action of ["revoke", "reissue"]) {
      for (const query of ["?environment=staging", ""]) {
        const path = `/admin/applications/${applicationId}/${action}${query}`;
        for (const res of [await get(path), await post(path, { version: "1" })]) {
          expect(res.status).toBe(404);
          const html = await res.text();
          expect(html).toContain("La aplicación no tiene claves en ese entorno.");
          expect(html).not.toMatch(KEY_PATTERN);
        }
      }
    }
    expect(await keyRows(applicationId)).toMatchObject([{ version: 1, revoked_at: null }]);

    for (const res of [
      await get(`${environmentsPath(UNKNOWN_ID)}/new`),
      await post(environmentsPath(UNKNOWN_ID), { environment: "staging" }),
    ]) {
      expect(res.status).toBe(404);
      expect(await res.text()).toContain("La aplicación no existe o fue eliminada.");
    }
  });
});

describe("unknown application", () => {
  it("answers with the list and a message, for every action", async () => {
    for (const id of [UNKNOWN_ID, "no-es-un-id"]) {
      for (const action of ["revoke", "reissue"]) {
        const path = `/admin/applications/${id}/${action}${ENV}`;
        for (const res of [await get(path), await post(path, { version: "1" })]) {
          expect(res.status).toBe(404);
          expect(res.headers.get("content-type")).toContain("text/html");
          const html = await res.text();
          expect(html).toContain("La aplicación no existe o fue eliminada.");
          expect(html).toContain("<h1>Usuarios</h1>");
          expect(html).not.toMatch(KEY_PATTERN);
        }
      }
    }
  });
});

describe("CSRF", () => {
  it("refuses a post from another origin or without one, and does nothing", async () => {
    const { key, applicationId } = await registerOnScreen();
    const input = form();

    for (const origin of ["https://evil.example", null]) {
      const responses = [
        await post("/admin/users", input, { origin }),
        await post(
          `/admin/applications/${applicationId}/reissue${ENV}`,
          { version: "1" },
          { origin },
        ),
        await post(
          `/admin/applications/${applicationId}/revoke${ENV}`,
          { version: "1" },
          { origin },
        ),
        await post(
          `/admin/applications/${applicationId}/environments`,
          { environment: "staging" },
          { origin },
        ),
      ];
      for (const res of responses) {
        expect(res.status).toBe(403);
        const html = await res.text();
        expect(html).toContain("Solicitud rechazada");
        expect(html).not.toMatch(KEY_PATTERN);
      }
    }

    expect(await usersWithEmail(input.email)).toHaveLength(0);
    expect(await keyRows(applicationId)).toMatchObject([{ version: 1, revoked_at: null }]);
    expect((await findApiKeyByHash(db, await hashApiKey(key)))?.revokedAt).toBeNull();
  });
});
