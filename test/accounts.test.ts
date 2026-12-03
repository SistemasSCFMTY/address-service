import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  InvalidEnvironmentError,
  NoActiveKeyError,
} from "../src/modules/api-keys/http-errors/api-keys.error";
import {
  findApiKeyByHash,
  issueApiKey,
  revokeApiKey,
} from "../src/modules/api-keys/services/api-key.service";
import {
  hashApiKey,
  isApiKeyFormat,
  timingSafeEqual,
} from "../src/modules/api-keys/utils/key-material";
import { ApplicationNotFoundError } from "../src/modules/applications/http-errors/applications.error";
import { isApplicationHashFormat } from "../src/modules/applications/utils/application-hash";
import {
  DuplicateEmailError,
  InvalidRegistrationError,
} from "../src/modules/users/http-errors/users.error";
import type { RegisteredUser } from "../src/modules/users/dtos/user.dto";
import { listUsers, registerUser } from "../src/modules/users/services/user.service";
import { createDb } from "../src/modules/database/services/database.service";
import { testEnv } from "./env";

// Needs the local database: `npm run db:start`.
const db = createDb(testEnv);
const run = crypto.randomUUID().slice(0, 8);
const emailDomain = `accounts-${run}.test`;
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

let adminId: string;
let otherAdminId: string;
let sequence = 0;

/** Every clear key issued in this file, to prove none is stored or logged. */
const issuedKeys: string[] = [];
const logLines: string[] = [];

function form(overrides: Record<string, unknown> = {}) {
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

async function register(overrides: Record<string, unknown> = {}): Promise<RegisteredUser> {
  const result = await registerUser(db, form(overrides), adminId);
  issuedKeys.push(result.key);
  return result;
}

async function issue(applicationId: string, admin = adminId, environment = "production") {
  const result = await issueApiKey(db, applicationId, environment, admin);
  issuedKeys.push(result.key);
  return result;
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

async function insertAdmin(name: string): Promise<string> {
  const { data, error } = await db
    .from("admin_user")
    .insert({ name, email: `${name}@${emailDomain}`, password_hash: "not-a-real-hash" })
    .select("id")
    .single();
  expect(error).toBeNull();
  return data!.id as string;
}

async function expectError<E extends Error>(
  promise: Promise<unknown>,
  errorClass: new (...args: never[]) => E,
): Promise<E> {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(errorClass);
  expect((err as E).name).toBe(errorClass.name);
  return err as E;
}

async function expectApplicationNotFound(promise: Promise<unknown>, applicationId: string) {
  const err = await expectError(promise, ApplicationNotFoundError);
  expect(err.message).toBe("La aplicación no existe.");
  expect(err.applicationId).toBe(applicationId);
}

beforeAll(async () => {
  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logLines.push(args.map((arg) => (typeof arg === "string" ? arg : String(arg))).join(" "));
    });
  }
  adminId = await insertAdmin("admin-uno");
  otherAdminId = await insertAdmin("admin-dos");
});

afterAll(async () => {
  vi.restoreAllMocks();
  const { data: users } = await db.from("user").select("id").like("email", `%@${emailDomain}`);
  const userIds = (users ?? []).map((user) => user.id as string);
  if (userIds.length > 0) {
    await db.from("api_key").delete().in("user_id", userIds);
    await db.from("application").delete().in("user_id", userIds);
    await db.from("user").delete().in("id", userIds);
  }
  await db.from("admin_user").delete().like("email", `%@${emailDomain}`);
});

describe("registerUser", () => {
  it("creates the user, the application and key version 1", async () => {
    const input = form({ tier: "closed" });
    const result = await registerUser(db, input, adminId);
    issuedKeys.push(result.key);

    expect(isApiKeyFormat(result.key)).toBe(true);
    expect(isApplicationHashFormat(result.application.hash)).toBe(true);
    expect(result.user).toMatchObject({
      firstName: input.firstName,
      lastNames: input.lastNames,
      businessName: input.businessName,
      tier: "closed",
      email: input.email,
    });
    expect(result.application).toMatchObject({
      userId: result.user.id,
      name: "Portal de clientes",
    });
    expect(result.apiKey).toMatchObject({
      version: 1,
      applicationId: result.application.id,
      userId: result.user.id,
      environment: "production",
      issuedBy: adminId,
      revokedAt: null,
      revokedBy: null,
    });
    expect(JSON.stringify(result.apiKey)).not.toContain(await hashApiKey(result.key));

    const { data: users } = await db.from("user").select("*").eq("id", result.user.id);
    expect(users).toHaveLength(1);
    expect(users![0]).toMatchObject({ email: input.email, tier: "closed", deleted_at: null });

    const { data: applications } = await db
      .from("application")
      .select("*")
      .eq("user_id", result.user.id);
    expect(applications).toHaveLength(1);
    expect(applications![0]).toMatchObject({
      id: result.application.id,
      hash: result.application.hash,
    });

    const keys = await keyRows(result.application.id);
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatchObject({
      id: result.apiKey.id,
      version: 1,
      user_id: result.user.id,
      environment: "production",
      key_hash: await hashApiKey(result.key),
      issued_by: adminId,
      revoked_at: null,
      revoked_by: null,
    });
  });

  it("stores a blank razón social as null", async () => {
    const result = await register({ businessName: "  " });
    expect(result.user.businessName).toBeNull();
    const { data } = await db.from("user").select("business_name").eq("id", result.user.id);
    expect(data![0]!.business_name).toBeNull();
  });

  it("rejects an invalid form with the Spanish errors and writes nothing", async () => {
    const input = form({ firstName: " ", email: "no-es-correo" });
    const err = await expectError(registerUser(db, input, adminId), InvalidRegistrationError);
    expect(err.message).toBe("Los parámetros de la solicitud no son válidos.");
    expect(err.detalles).toEqual([
      "El nombre es obligatorio.",
      "El correo electrónico no tiene un formato válido.",
    ]);
  });

  it("answers a duplicate email with a clear error, whatever its case", async () => {
    const first = await register();
    const err = await expectError(
      registerUser(db, form({ email: first.user.email.toUpperCase() }), adminId),
      DuplicateEmailError,
    );
    expect(err.message).toBe("Ya existe un usuario registrado con ese correo electrónico.");

    const { data } = await db.from("user").select("id").eq("email", first.user.email);
    expect(data).toHaveLength(1);
    const { data: applications } = await db
      .from("application")
      .select("id")
      .eq("user_id", first.user.id);
    expect(applications).toHaveLength(1);
  });

  it("leaves no user or application behind when the key cannot be inserted", async () => {
    const input = form();
    // An admin id that does not exist breaks the last insert of the three.
    await expect(registerUser(db, input, UNKNOWN_ID)).rejects.toThrow(/register_user failed/);
    const { data } = await db.from("user").select("id").eq("email", input.email);
    expect(data).toEqual([]);
  });
});

describe("issueApiKey", () => {
  it("counts versions up and revokes the previous key with the admin stamp", async () => {
    const registered = await register();
    const applicationId = registered.application.id;

    const second = await issue(applicationId, otherAdminId);
    expect(isApiKeyFormat(second.key)).toBe(true);
    expect(second.key).not.toBe(registered.key);
    expect(second.apiKey).toMatchObject({
      version: 2,
      applicationId,
      userId: registered.user.id,
      issuedBy: otherAdminId,
      revokedAt: null,
    });

    const third = await issue(applicationId);
    expect(third.apiKey.version).toBe(3);

    const rows = await keyRows(applicationId);
    expect(rows.map((row) => row.version)).toEqual([1, 2, 3]);
    expect(rows[0]).toMatchObject({ issued_by: adminId, revoked_by: otherAdminId });
    expect(rows[0]!.revoked_at).not.toBeNull();
    expect(rows[1]).toMatchObject({ issued_by: otherAdminId, revoked_by: adminId });
    expect(rows[1]!.revoked_at).not.toBeNull();
    expect(rows[2]).toMatchObject({
      key_hash: await hashApiKey(third.key),
      issued_by: adminId,
      revoked_at: null,
      revoked_by: null,
    });
  });

  it("keeps exactly one unrevoked key when reissues race", async () => {
    const registered = await register();
    const applicationId = registered.application.id;
    const racers = 8;

    const results = await Promise.all(
      Array.from({ length: racers }, (_, i) =>
        issue(applicationId, i % 2 === 0 ? adminId : otherAdminId),
      ),
    );

    expect(results.map((result) => result.apiKey.version).sort((a, b) => a - b)).toEqual(
      Array.from({ length: racers }, (_, i) => i + 2),
    );
    expect(new Set(results.map((result) => result.key)).size).toBe(racers);

    const rows = await keyRows(applicationId);
    expect(rows.map((row) => row.version)).toEqual(
      Array.from({ length: racers + 1 }, (_, i) => i + 1),
    );
    const active = rows.filter((row) => row.revoked_at === null);
    expect(active).toHaveLength(1);
    expect(active[0]!.version).toBe(racers + 1);
    for (const row of rows.slice(0, -1)) expect(row.revoked_by).not.toBeNull();

    // Only the winner's key still works.
    const winner = results.find((result) => result.apiKey.version === racers + 1)!;
    expect(active[0]!.key_hash).toBe(await hashApiKey(winner.key));
  });

  it("keeps at most one unrevoked key when reissues and revokes race", async () => {
    const registered = await register();
    const applicationId = registered.application.id;

    await Promise.all([
      issue(applicationId),
      revokeApiKey(db, applicationId, "production", otherAdminId).catch(() => null),
      issue(applicationId),
      revokeApiKey(db, applicationId, "production", otherAdminId).catch(() => null),
      issue(applicationId),
    ]);

    const rows = await keyRows(applicationId);
    expect(rows.map((row) => row.version)).toEqual([1, 2, 3, 4]);
    expect(rows.filter((row) => row.revoked_at === null).length).toBeLessThanOrEqual(1);
    for (const row of rows.slice(0, -1)) expect(row.revoked_at).not.toBeNull();
  });

  it("issues the next version after a revoke", async () => {
    const registered = await register();
    await revokeApiKey(db, registered.application.id, "production", adminId);
    const next = await issue(registered.application.id);
    expect(next.apiKey).toMatchObject({ version: 2, revokedAt: null });
    const rows = await keyRows(registered.application.id);
    expect(rows.filter((row) => row.revoked_at === null)).toHaveLength(1);
  });

  it("answers 404 for an application that does not exist", async () => {
    await expectApplicationNotFound(issueApiKey(db, UNKNOWN_ID, "production", adminId), UNKNOWN_ID);
    await expectApplicationNotFound(
      issueApiKey(db, "no-es-uuid", "production", adminId),
      "no-es-uuid",
    );
  });

  it("the database refuses a second unrevoked key for an application and environment", async () => {
    const registered = await register();
    const second = {
      version: 2,
      application_id: registered.application.id,
      user_id: registered.user.id,
      environment: "production",
      key_hash: await hashApiKey(`second-${registered.application.id}`),
      issued_by: adminId,
    };
    const refused = await db.from("api_key").insert(second);
    expect(refused.error?.code).toBe("23505");
    // The same row is fine in another environment.
    const accepted = await db.from("api_key").insert({ ...second, environment: "staging" });
    expect(accepted.error).toBeNull();
  });

  it("the database refuses an environment that is not trimmed and in lowercase", async () => {
    const registered = await register();
    for (const environment of ["Staging", " staging", "", "a".repeat(51)]) {
      const { error } = await db.from("api_key").insert({
        version: 1,
        application_id: registered.application.id,
        user_id: registered.user.id,
        environment,
        key_hash: await hashApiKey(`bad-${environment}-${registered.application.id}`),
        issued_by: adminId,
      });
      expect(error?.code, JSON.stringify(environment)).toBe("23514");
    }
  });
});

describe("environments", () => {
  it("keeps one active key per environment, each with its own versions", async () => {
    const registered = await register({ environment: "production" });
    const applicationId = registered.application.id;

    const staging = await issue(applicationId, otherAdminId, "staging");
    expect(staging.apiKey).toMatchObject({ environment: "staging", version: 1, revokedAt: null });
    const development = await issue(applicationId, adminId, "development");
    expect(development.apiKey).toMatchObject({ environment: "development", version: 1 });

    let rows = await keyRows(applicationId);
    expect(rows.map((row) => [row.environment, row.version, row.revoked_at])).toEqual([
      ["development", 1, null],
      ["production", 1, null],
      ["staging", 1, null],
    ]);

    // A new staging key revokes only the staging one.
    const stagingTwo = await issue(applicationId, adminId, "staging");
    expect(stagingTwo.apiKey).toMatchObject({ environment: "staging", version: 2 });
    rows = await keyRows(applicationId);
    expect(rows.map((row) => [row.environment, row.version, row.revoked_at === null])).toEqual([
      ["development", 1, true],
      ["production", 1, true],
      ["staging", 1, false],
      ["staging", 2, true],
    ]);

    // Revoking production leaves the others working.
    const revoked = await revokeApiKey(db, applicationId, "production", adminId);
    expect(revoked).toMatchObject({ id: registered.apiKey.id, environment: "production" });
    const active = (await keyRows(applicationId)).filter((row) => row.revoked_at === null);
    expect(active.map((row) => row.environment)).toEqual(["development", "staging"]);
    expect((await findApiKeyByHash(db, await hashApiKey(development.key)))!.revokedAt).toBeNull();
    expect((await findApiKeyByHash(db, await hashApiKey(stagingTwo.key)))!.revokedAt).toBeNull();
  });

  it("takes the environment trimmed and in lowercase", async () => {
    const registered = await register({ environment: "  Staging " });
    expect(registered.apiKey.environment).toBe("staging");
    const next = await issue(registered.application.id, adminId, " STAGING");
    expect(next.apiKey).toMatchObject({ environment: "staging", version: 2 });
    const revoked = await revokeApiKey(db, registered.application.id, "Staging ", adminId);
    expect(revoked.id).toBe(next.apiKey.id);
  });

  it("rejects an empty or too long environment and writes nothing", async () => {
    const registered = await register();
    const applicationId = registered.application.id;
    for (const environment of ["", "   ", undefined, 7]) {
      const err = await expectError(
        issueApiKey(db, applicationId, environment, adminId),
        InvalidEnvironmentError,
      );
      expect(err.message).toBe("Los parámetros de la solicitud no son válidos.");
      expect(err.detalles).toEqual(["El entorno es obligatorio."]);
    }
    const tooLong = await expectError(
      revokeApiKey(db, applicationId, "a".repeat(51), adminId),
      InvalidEnvironmentError,
    );
    expect(tooLong.detalles).toEqual(["El entorno no debe exceder 50 caracteres."]);
    const invalidForm = await expectError(
      registerUser(db, form({ environment: " " }), adminId),
      InvalidRegistrationError,
    );
    expect(invalidForm.detalles).toEqual(["El entorno es obligatorio."]);
    const rows = await keyRows(applicationId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.revoked_at).toBeNull();
  });

  it("answers 409 when revoking an environment without an active key", async () => {
    const registered = await register({ environment: "production" });
    const err = await expectError(
      revokeApiKey(db, registered.application.id, "staging", adminId),
      NoActiveKeyError,
    );
    expect(err.message).toBe("La aplicación no tiene una clave activa en ese entorno.");
    expect(err.environment).toBe("staging");
    const rows = await keyRows(registered.application.id);
    expect(rows[0]!.revoked_at).toBeNull();
  });

  it("writes the environment in the audit log", async () => {
    const registered = await register({ environment: "qa" });
    await issue(registered.application.id, adminId, "qa");
    await issue(registered.application.id, adminId, "demo");
    const lines = logLines
      .filter((line) => line.includes(registered.application.id))
      .map((line) => JSON.parse(line) as { event: string; environment: string; version: number });
    expect(lines.map((line) => [line.event, line.environment, line.version])).toEqual([
      ["api_key.issued", "qa", 1],
      ["api_key.reissued", "qa", 2],
      ["api_key.issued", "demo", 1],
    ]);
  });
});

describe("revokeApiKey", () => {
  it("revokes the current key with the admin stamp and issues nothing", async () => {
    const registered = await register();
    const revoked = await revokeApiKey(db, registered.application.id, "production", otherAdminId);
    expect(revoked).toMatchObject({
      id: registered.apiKey.id,
      version: 1,
      issuedBy: adminId,
      revokedBy: otherAdminId,
    });
    expect(revoked.revokedAt).not.toBeNull();

    const rows = await keyRows(registered.application.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ version: 1, revoked_by: otherAdminId });
    expect(rows[0]!.revoked_at).not.toBeNull();
  });

  it("answers 409 when there is no active key, and keeps the first stamp", async () => {
    const registered = await register();
    const first = await revokeApiKey(db, registered.application.id, "production", adminId);
    const err = await expectError(
      revokeApiKey(db, registered.application.id, "production", otherAdminId),
      NoActiveKeyError,
    );
    expect(err.message).toBe("La aplicación no tiene una clave activa en ese entorno.");
    expect(err.applicationId).toBe(registered.application.id);
    expect(err.environment).toBe("production");
    const rows = await keyRows(registered.application.id);
    expect(rows[0]).toMatchObject({ revoked_by: adminId });
    expect(new Date(rows[0]!.revoked_at as string).getTime()).toBe(
      new Date(first.revokedAt!).getTime(),
    );
  });

  it("answers 404 for an application that does not exist", async () => {
    await expectApplicationNotFound(
      revokeApiKey(db, UNKNOWN_ID, "production", adminId),
      UNKNOWN_ID,
    );
    await expectApplicationNotFound(revokeApiKey(db, "", "production", adminId), "");
  });
});

describe("findApiKeyByHash (middleware lookup)", () => {
  it("returns an active key with its application and the user's tier", async () => {
    const registered = await register({ tier: "closed" });
    const keyHash = await hashApiKey(registered.key);
    const found = await findApiKeyByHash(db, keyHash);
    expect(found).toEqual({
      id: registered.apiKey.id,
      version: 1,
      environment: "production",
      keyHash,
      revokedAt: null,
      applicationId: registered.application.id,
      applicationHash: registered.application.hash,
      userId: registered.user.id,
      tier: "closed",
    });
    expect(timingSafeEqual(found!.keyHash, keyHash)).toBe(true);
    expect(timingSafeEqual(found!.applicationHash, registered.application.hash)).toBe(true);
  });

  it("returns a revoked key with revoked_at set", async () => {
    const registered = await register({ tier: "open" });
    await revokeApiKey(db, registered.application.id, "production", adminId);
    const found = await findApiKeyByHash(db, await hashApiKey(registered.key));
    expect(found).toMatchObject({ id: registered.apiKey.id, tier: "open" });
    expect(found!.revokedAt).not.toBeNull();
  });

  it("tells the old key from the new one after a reissue", async () => {
    const registered = await register();
    const next = await issue(registered.application.id);
    const oldKey = await findApiKeyByHash(db, await hashApiKey(registered.key));
    const newKey = await findApiKeyByHash(db, await hashApiKey(next.key));
    expect(oldKey).toMatchObject({ version: 1, applicationId: registered.application.id });
    expect(oldKey!.revokedAt).not.toBeNull();
    expect(newKey).toMatchObject({
      version: 2,
      revokedAt: null,
      applicationHash: registered.application.hash,
    });
  });

  it("returns null for an unknown hash, and for anything that is not a hash", async () => {
    expect(await findApiKeyByHash(db, await hashApiKey("adds_scf" + "0".repeat(24)))).toBeNull();
    expect(await findApiKeyByHash(db, "")).toBeNull();
    expect(await findApiKeyByHash(db, "adds_scf" + "0".repeat(24))).toBeNull();
  });

  it("hides the key of a soft-deleted application", async () => {
    const registered = await register();
    await db
      .from("application")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", registered.application.id);
    expect(await findApiKeyByHash(db, await hashApiKey(registered.key))).toBeNull();
  });
});

describe("listUsers (admin screen)", () => {
  it("lists a user with tier, application and the state of its latest key", async () => {
    const registered = await register({ tier: "closed", applicationName: "Backoffice" });
    const find = async () => (await listUsers(db)).find((user) => user.id === registered.user.id);

    let listed = await find();
    expect(listed).toMatchObject({
      firstName: "María",
      lastNames: "López Hernández",
      businessName: "Ejemplo, S.A. de C.V.",
      tier: "closed",
      email: registered.user.email,
    });
    expect(listed!.applications).toHaveLength(1);
    expect(listed!.applications[0]).toMatchObject({
      id: registered.application.id,
      name: "Backoffice",
      hash: registered.application.hash,
      keys: [
        {
          apiKeyId: registered.apiKey.id,
          environment: "production",
          version: 1,
          status: "active",
          revokedAt: null,
        },
      ],
    });
    expect(new Date(listed!.applications[0]!.keys[0]!.issuedAt).getTime()).toBe(
      new Date(registered.apiKey.issuedAt).getTime(),
    );

    await revokeApiKey(db, registered.application.id, "production", adminId);
    listed = await find();
    expect(listed!.applications[0]!.keys).toHaveLength(1);
    expect(listed!.applications[0]!.keys[0]).toMatchObject({ version: 1, status: "revoked" });
    expect(listed!.applications[0]!.keys[0]!.revokedAt).not.toBeNull();

    const next = await issue(registered.application.id);
    listed = await find();
    expect(listed!.applications).toHaveLength(1);
    expect(listed!.applications[0]!.keys).toEqual([
      expect.objectContaining({
        apiKeyId: next.apiKey.id,
        environment: "production",
        version: 2,
        status: "active",
        revokedAt: null,
      }),
    ]);

    // Another environment adds a second key state to the same application.
    const staging = await issue(registered.application.id, adminId, "staging");
    listed = await find();
    expect(listed!.applications).toHaveLength(1);
    expect(
      listed!.applications[0]!.keys.map((key) => [key.environment, key.apiKeyId, key.status]),
    ).toEqual([
      ["production", next.apiKey.id, "active"],
      ["staging", staging.apiKey.id, "active"],
    ]);
  });

  it("puts the newest user first and leaves soft-deleted users out", async () => {
    const older = await register();
    const newer = await register();
    let ids = (await listUsers(db)).map((user) => user.id);
    expect(ids.indexOf(newer.user.id)).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf(newer.user.id)).toBeLessThan(ids.indexOf(older.user.id));

    await db.from("user").update({ deleted_at: new Date().toISOString() }).eq("id", older.user.id);
    ids = (await listUsers(db)).map((user) => user.id);
    expect(ids).not.toContain(older.user.id);
    expect(ids).toContain(newer.user.id);
  });

  it("does not expose key hashes", async () => {
    const registered = await register();
    expect(JSON.stringify(await listUsers(db))).not.toContain(await hashApiKey(registered.key));
  });
});

describe("SQL function grants", () => {
  it("refuses a caller without the service-role key", async () => {
    // The CLI's public demo anon key.
    const anonKey =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";
    const anon = createClient(testEnv.SUPABASE_URL, anonKey, { auth: { persistSession: false } });
    const registered = await register();
    const calls = [
      anon.rpc("list_user_applications"),
      anon.rpc("find_api_key_by_hash", { p_key_hash: await hashApiKey(registered.key) }),
      anon.rpc("revoke_api_key", {
        p_application_id: registered.application.id,
        p_environment: "production",
        p_admin_id: adminId,
      }),
      anon.rpc("issue_api_key", {
        p_application_id: registered.application.id,
        p_environment: "production",
        p_key_hash: await hashApiKey("anon"),
        p_admin_id: adminId,
      }),
      anon.rpc("register_user", {
        p_first_name: "x",
        p_last_names: "x",
        p_business_name: null,
        p_tier: "open",
        p_email: `anon@${emailDomain}`,
        p_application_name: "x",
        p_application_hash: "app_anon",
        p_environment: "production",
        p_key_hash: await hashApiKey("anon2"),
        p_admin_id: adminId,
      }),
    ];
    for (const call of calls) {
      const { data, error } = await call;
      expect(error?.code).toBe("42501");
      expect(data).toBeNull();
    }
    const rows = await keyRows(registered.application.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.revoked_at).toBeNull();
  });
});

// Keep this last: it looks at everything the tests above issued.
describe("the clear key", () => {
  it("is in no table", async () => {
    expect(issuedKeys.length).toBeGreaterThan(20);
    let dump = "";
    for (const table of ["user", "application", "api_key", "admin_user", "catalogue_import"]) {
      const { data, error } = await db.from(table).select("*");
      expect(error, table).toBeNull();
      dump += JSON.stringify(data);
    }
    expect(dump).toContain(await hashApiKey(issuedKeys[0]!));
    for (const key of issuedKeys) {
      expect(dump).not.toContain(key);
      expect(dump).not.toContain(key.slice("adds_scf".length));
    }
  });

  it("is in no log line, and neither is its hash", async () => {
    const lines = logLines.join("\n");
    expect(lines).toContain('"event":"api_key.issued"');
    expect(lines).toContain('"event":"api_key.reissued"');
    expect(lines).toContain('"event":"api_key.revoked"');
    expect(lines).not.toContain("adds_scf");
    for (const key of issuedKeys) {
      expect(lines).not.toContain(key.slice("adds_scf".length));
      expect(lines).not.toContain(await hashApiKey(key));
    }
  });
});
