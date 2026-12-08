import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { issueApiKey, revokeApiKey } from "../src/modules/api-keys/services/api-key.service";
import { generateApiKey } from "../src/modules/api-keys/utils/key-material";
import { generateApplicationHash } from "../src/modules/applications/utils/application-hash";
import type { RegisteredUser } from "../src/modules/users/dtos/user.dto";
import { requireApiKey } from "../src/modules/api-keys/middlewares/api-key-auth.middleware";
import { limitOpenTier } from "../src/modules/api-keys/middlewares/rate-limit.middleware";
import type { ApiKeyEnv } from "../src/modules/api-keys/types/api-key-auth.types";
import type { Bindings } from "../src/modules/config/types/config.types";
import { accountsFixture, credentials } from "./accounts-fixture";
import { testEnv } from "./env";

// Needs the local database: `npm run db:start`.
const accounts = accountsFixture("api-key-auth");
const app = createApp();

const UNAUTHORIZED = { codigo: "no_autorizado", mensaje: "Las credenciales no son válidas." };
const TOO_MANY = {
  codigo: "limite_excedido",
  mensaje: "Se excedió el límite de solicitudes. Intente de nuevo en un minuto.",
};

let closed: RegisteredUser;
let other: RegisteredUser;

beforeAll(async () => {
  closed = await accounts.register("closed");
  other = await accounts.register("closed");
});

afterAll(accounts.cleanup);

function search(headers: Record<string, string>, query = "cp=64000", env: Bindings = testEnv) {
  return app.request(`/v1/addresses?${query}`, { headers }, env);
}

/** Status, body and headers: everything a caller could use to tell two answers apart. */
async function snapshot(res: Response) {
  return {
    status: res.status,
    body: await res.text(),
    headers: [...res.headers.entries()].sort(),
  };
}

async function statuses(count: number, headers: Record<string, string>): Promise<number[]> {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const res = await search(headers);
    await res.body?.cancel();
    out.push(res.status);
  }
  return out;
}

const ok = (count: number): number[] => Array.from({ length: count }, () => 200);

/**
 * The local rate limiter counts in windows aligned to the wall clock, so a burst that starts
 * just before a minute ends is split over two windows. This runs `burst` again, with a new
 * application, until one whole burst falls inside a single window.
 */
async function inOneWindow<T>(burst: (open: RegisteredUser) => Promise<T>): Promise<T> {
  for (;;) {
    const open = await accounts.register("open");
    const window = Math.floor(Date.now() / 60_000);
    const result = await burst(open);
    if (Math.floor(Date.now() / 60_000) === window) return result;
  }
}

describe("API key check on /v1/addresses", () => {
  it("lets a valid key with its application hash through", async () => {
    const res = await search(credentials(closed));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ resultados: [], total: 0 });
  });

  it("answers every failure with the same 401", async () => {
    const revoked = await accounts.register("closed");
    await revokeApiKey(accounts.db, revoked.application.id, "production", await accounts.admin());

    const replaced = await accounts.register("closed");
    await issueApiKey(accounts.db, replaced.application.id, "production", await accounts.admin());

    const deleted = await accounts.register("closed");
    const softDelete = await accounts.db
      .from("application")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", deleted.application.id);
    expect(softDelete.error).toBeNull();

    const { Authorization: bearer, "X-Application-Hash": hash } = credentials(closed);
    const cases: Record<string, Record<string, string>> = {
      "no headers": {},
      "no Authorization": { "X-Application-Hash": hash },
      "empty Authorization": { Authorization: "", "X-Application-Hash": hash },
      "not Bearer": { Authorization: `Basic ${closed.key}`, "X-Application-Hash": hash },
      "the key without a scheme": { Authorization: closed.key, "X-Application-Hash": hash },
      "lowercase scheme": { Authorization: `bearer ${closed.key}`, "X-Application-Hash": hash },
      "Bearer without a key": { Authorization: "Bearer ", "X-Application-Hash": hash },
      "key too short": { Authorization: bearer.slice(0, -1), "X-Application-Hash": hash },
      "key too long": { Authorization: `${bearer}A`, "X-Application-Hash": hash },
      "key with another prefix": {
        Authorization: `Bearer adds_xyz${closed.key.slice(8)}`,
        "X-Application-Hash": hash,
      },
      "key with a character outside the alphabet": {
        Authorization: `Bearer ${closed.key.slice(0, -1)}-`,
        "X-Application-Hash": hash,
      },
      "key followed by a space": { Authorization: `${bearer} x`, "X-Application-Hash": hash },
      "well-formed unknown key": {
        Authorization: `Bearer ${generateApiKey()}`,
        "X-Application-Hash": hash,
      },
      "revoked key": credentials(revoked),
      "key replaced by a newer version": credentials(replaced),
      "key of a deleted application": credentials(deleted),
      "no application hash": { Authorization: bearer },
      "empty application hash": { Authorization: bearer, "X-Application-Hash": "" },
      "malformed application hash": {
        Authorization: bearer,
        "X-Application-Hash": hash.slice(0, -1),
      },
      "uppercase application hash": {
        Authorization: bearer,
        "X-Application-Hash": hash.toUpperCase(),
      },
      "well-formed unknown application hash": {
        Authorization: bearer,
        "X-Application-Hash": generateApplicationHash(),
      },
      "another application's valid hash": {
        Authorization: bearer,
        "X-Application-Hash": other.application.hash,
      },
      "the key as the hash and the hash as the key": {
        Authorization: `Bearer ${hash}`,
        "X-Application-Hash": closed.key,
      },
      "key in the query string only": {},
    };

    const expected = await snapshot(await search({}));
    expect(expected.status).toBe(401);
    expect(JSON.parse(expected.body)).toEqual(UNAUTHORIZED);

    for (const [name, headers] of Object.entries(cases)) {
      const query =
        name === "key in the query string only"
          ? `cp=64000&key=${closed.key}&applicationHash=${hash}`
          : "cp=64000";
      expect(await snapshot(await search(headers, query)), name).toEqual(expected);
    }

    // The same credentials still work afterwards: none of the failures locked anything.
    expect((await search(credentials(closed))).status).toBe(200);
    expect((await search(credentials(other))).status).toBe(200);
  });

  it("accepts the new key after a reissue, with the same application hash", async () => {
    const registered = await accounts.register("closed");
    const next = await issueApiKey(
      accounts.db,
      registered.application.id,
      "production",
      await accounts.admin(),
    );
    expect((await search(credentials(registered))).status).toBe(401);
    expect(
      (await search(credentials({ key: next.key, application: registered.application }))).status,
    ).toBe(200);
  });

  it("keeps the key of one environment working when another's is revoked", async () => {
    const registered = await accounts.register("closed");
    const admin = await accounts.admin();
    const staging = await issueApiKey(accounts.db, registered.application.id, "staging", admin);
    const stagingCredentials = credentials({
      key: staging.key,
      application: registered.application,
    });
    expect((await search(stagingCredentials)).status).toBe(200);

    await revokeApiKey(accounts.db, registered.application.id, "production", admin);
    expect((await search(credentials(registered))).status).toBe(401);
    expect((await search(stagingCredentials)).status).toBe(200);
  });

  it("rejects before the search runs: bad parameters are still a 401", async () => {
    for (const query of ["", "cp=abc", "limit=0"]) {
      const res = await search({}, query);
      expect(res.status, query).toBe(401);
      expect(await res.json()).toEqual(UNAUTHORIZED);
    }
    // With a valid key the same queries reach the validator.
    expect((await search(credentials(closed), "cp=abc")).status).toBe(400);
  });

  it("checks both formats before touching the database, and never searches for a rejected key", async () => {
    const { Authorization: bearer, "X-Application-Hash": hash } = credentials(closed);
    const fetched = vi.spyOn(globalThis, "fetch");
    /** The database functions called while answering one request. */
    const databaseCalls = async (headers: Record<string, string>, status: number) => {
      fetched.mockClear();
      const res = await search(headers);
      await res.body?.cancel();
      expect(res.status, JSON.stringify(headers)).toBe(status);
      return fetched.mock.calls.map(([input]) =>
        new URL(input instanceof Request ? input.url : String(input)).pathname.replace(
          "/rest/v1/rpc/",
          "",
        ),
      );
    };

    try {
      for (const headers of [
        {},
        { Authorization: bearer },
        { "X-Application-Hash": hash },
        { Authorization: "Bearer not-a-key", "X-Application-Hash": hash },
        { Authorization: bearer, "X-Application-Hash": "not-a-hash" },
      ] as Record<string, string>[]) {
        expect(await databaseCalls(headers, 401)).toEqual([]);
      }

      // Well-formed credentials cost one lookup, and the search never runs for a rejected one.
      const unknownKey = {
        Authorization: `Bearer ${generateApiKey()}`,
        "X-Application-Hash": hash,
      };
      expect(await databaseCalls(unknownKey, 401)).toEqual(["find_api_key_by_hash"]);
      const wrongHash = { Authorization: bearer, "X-Application-Hash": other.application.hash };
      expect(await databaseCalls(wrongHash, 401)).toEqual(["find_api_key_by_hash"]);

      expect(await databaseCalls(credentials(closed), 200)).toEqual([
        "find_api_key_by_hash",
        "search_address",
      ]);
    } finally {
      fetched.mockRestore();
    }
  });

  it("puts the application, user, key, environment and tier on the context", async () => {
    const open = await accounts.register("open");
    const probe = new Hono<ApiKeyEnv>();
    probe.get("/", requireApiKey, (c) => c.json(c.get("apiClient")));

    for (const [registered, tier] of [
      [closed, "closed"],
      [open, "open"],
    ] as const) {
      const res = await probe.request("/", { headers: credentials(registered) }, testEnv);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        applicationId: registered.application.id,
        userId: registered.user.id,
        apiKeyId: registered.apiKey.id,
        environment: "production",
        tier,
      });
    }
  });

  it("covers everything under /v1, and nothing else", async () => {
    const unknown = await app.request("/v1/nope", {}, testEnv);
    expect(unknown.status).toBe(401);
    await unknown.body?.cancel();

    const health = await app.request("/health", {}, testEnv);
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ estado: "ok" });

    // The import endpoints take the import token and no API key...
    const withToken = await app.request(
      "/internal/catalogue/imports",
      { method: "POST", headers: { Authorization: `Bearer ${testEnv.IMPORT_TOKEN}` }, body: "{}" },
      testEnv,
    );
    expect(withToken.status).toBe(400);
    await withToken.body?.cancel();

    // ...and an API key is not an import token.
    const withKey = await app.request(
      "/internal/catalogue/imports",
      { method: "POST", headers: credentials(closed), body: "{}" },
      testEnv,
    );
    expect(withKey.status).toBe(401);
    await withKey.body?.cancel();
  });
});

describe("rate limit", () => {
  it("never limits a closed key", async () => {
    expect(await statuses(40, credentials(closed))).toEqual(ok(40));
  });

  it("lets an open key make 15 requests in a minute and answers 429 to the 16th", async () => {
    const { allowed, sixteenth, seventeenth } = await inOneWindow(async (open) => ({
      allowed: await statuses(15, credentials(open)),
      sixteenth: await snapshot(await search(credentials(open))),
      // Still limited, and still before the search: bad parameters are not a 400.
      seventeenth: await snapshot(await search(credentials(open), "cp=abc")),
    }));

    expect(allowed).toEqual(ok(15));
    expect(sixteenth.status).toBe(429);
    expect(JSON.parse(sixteenth.body)).toEqual(TOO_MANY);
    expect(Object.fromEntries(sixteenth.headers)).toMatchObject({ "retry-after": "60" });
    expect(seventeenth).toEqual(sixteenth);
  });

  it("counts each open application on its own", async () => {
    const result = await inOneWindow(async (open) => {
      const second = await accounts.register("open");
      return {
        first: await statuses(16, credentials(open)),
        second: await statuses(15, credentials(second)),
        closed: await statuses(1, credentials(closed)),
      };
    });
    expect(result.first).toEqual([...ok(15), 429]);
    expect(result.second).toEqual(ok(15));
    expect(result.closed).toEqual([200]);
  });

  it("counts each environment of an open application on its own", async () => {
    const result = await inOneWindow(async (open) => {
      const staging = await issueApiKey(
        accounts.db,
        open.application.id,
        "staging",
        await accounts.admin(),
      );
      return {
        production: await statuses(16, credentials(open)),
        staging: await statuses(
          16,
          credentials({ key: staging.key, application: open.application }),
        ),
      };
    });
    expect(result.production).toEqual([...ok(15), 429]);
    expect(result.staging).toEqual([...ok(15), 429]);
  });

  it("does not reset an open application's window when its key is reissued", async () => {
    const result = await inOneWindow(async (open) => {
      const before = await statuses(10, credentials(open));
      const next = await issueApiKey(
        accounts.db,
        open.application.id,
        "production",
        await accounts.admin(),
      );
      const reissued = credentials({ key: next.key, application: open.application });
      return {
        before,
        oldKey: await statuses(1, credentials(open)),
        after: await statuses(6, reissued),
      };
    });
    expect(result.before).toEqual(ok(10));
    // The old key is rejected by the key check, so it does not count.
    expect(result.oldKey).toEqual([401]);
    expect(result.after).toEqual([...ok(5), 429]);
  });

  it("does not count requests that fail the key check", async () => {
    const result = await inOneWindow(async (open) => {
      const wrongHash = { ...credentials(open), "X-Application-Hash": other.application.hash };
      return {
        rejected: await statuses(20, wrongHash),
        valid: await statuses(16, credentials(open)),
      };
    });
    expect(new Set(result.rejected)).toEqual(new Set([401]));
    expect(result.valid).toEqual([...ok(15), 429]);
  });

  it("asks the limiter for open applications only, keyed on the application and its environment", async () => {
    const keys: string[] = [];
    const env: Bindings = {
      ...testEnv,
      SEARCH_RATE_LIMITER: {
        limit: async ({ key }) => {
          keys.push(key);
          return { success: keys.length < 3 };
        },
      },
    };
    const probe = new Hono<ApiKeyEnv>();
    probe.get("/", requireApiKey, limitOpenTier, (c) => c.json({}));
    const call = async (registered: RegisteredUser) => {
      const res = await probe.request("/", { headers: credentials(registered) }, env);
      await res.body?.cancel();
      return res.status;
    };

    const open = await accounts.register("open");
    expect(await call(closed)).toBe(200);
    expect(keys).toEqual([]);

    expect([await call(open), await call(open), await call(open)]).toEqual([200, 200, 429]);
    expect(keys).toEqual(Array(3).fill(`${open.application.id}:production`));
    expect(await call(closed)).toBe(200);
    expect(keys).toHaveLength(3);
  });
});
