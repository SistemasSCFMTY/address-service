import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { createDb } from "../src/modules/database/services/database.service";
import { secretsMatch } from "../src/modules/catalogue/middlewares/import-token.middleware";
import { MAX_BATCH_ROWS } from "../src/modules/catalogue/validators/import.validator";
import { testEnv } from "./env";

// Needs the local database: `npm run db:start`. Every test starts from an empty catalogue.
const db = createDb(testEnv);
const app = createApp();
const TOKEN = "test-import-token";

type Row = Record<string, unknown>;

const row = (n: number, overrides: Row = {}): Row => ({
  codigoPostal: String(64000 + n).padStart(5, "0"),
  colonia: `Colonia ${n}`,
  tipoAsentamiento: "Colonia",
  zona: "Urbano",
  municipio: "Monterrey",
  ciudad: "Monterrey",
  estado: "Nuevo León",
  claveEstado: "19",
  ...overrides,
});

const rows = (count: number): Row[] => Array.from({ length: count }, (_, n) => row(n));

function post(path: string, body: unknown, token: string | null = TOKEN) {
  return app.request(
    path,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token === null ? {} : { Authorization: `Bearer ${token}` }),
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    },
    testEnv,
  );
}

async function startImport(): Promise<number> {
  const res = await post("/internal/catalogue/imports", { nombreArchivo: "CPdescarga.xml" });
  expect(res.status).toBe(201);
  return ((await res.json()) as { idImportacion: number }).idImportacion;
}

const sendBatch = (idImportacion: number, filas: unknown[]) =>
  post("/internal/catalogue/batches", { idImportacion, filas });

const finish = (id: number) => post(`/internal/catalogue/imports/${id}/finish`, {});

/** A whole run: start, one batch, finish. Returns the finish answer. */
async function runImport(filas: Row[]) {
  const id = await startImport();
  const batch = await sendBatch(id, filas);
  expect(batch.status).toBe(200);
  const res = await finish(id);
  return { id, status: res.status, body: (await res.json()) as Record<string, unknown> };
}

async function liveCount(): Promise<number> {
  const { count, error } = await db
    .from("address")
    .select("id", { count: "exact", head: true })
    .is("deleted_at", null);
  expect(error).toBeNull();
  return count ?? 0;
}

beforeEach(async () => {
  const addresses = await db.from("address").delete().gte("id", 0);
  expect(addresses.error).toBeNull();
  const imports = await db.from("catalogue_import").delete().gte("id", 0);
  expect(imports.error).toBeNull();
});

describe("import token", () => {
  const calls: [string, unknown][] = [
    ["/internal/catalogue/imports", { nombreArchivo: "x.xml" }],
    ["/internal/catalogue/batches", { idImportacion: 1, filas: rows(1) }],
    ["/internal/catalogue/imports/1/finish", {}],
  ];

  it("answers 401 without a token, with a wrong one or with another scheme", async () => {
    for (const [path, body] of calls) {
      for (const token of [null, "wrong-token", "", `${TOKEN}x`]) {
        const res = await post(path, body, token);
        expect(res.status, `${path} with ${token}`).toBe(401);
        expect(await res.json()).toMatchObject({ codigo: "no_autorizado" });
      }
      const basic = await app.request(
        path,
        { method: "POST", headers: { Authorization: `Basic ${TOKEN}` }, body: "{}" },
        testEnv,
      );
      expect(basic.status).toBe(401);
    }
    const { count } = await db
      .from("catalogue_import")
      .select("id", { count: "exact", head: true });
    expect(count).toBe(0);
  });

  it("answers 401 when the Worker has no token configured", async () => {
    const res = await app.request(
      "/internal/catalogue/imports",
      { method: "POST", headers: { Authorization: "Bearer " }, body: "{}" },
      { ...testEnv, IMPORT_TOKEN: "" },
    );
    expect(res.status).toBe(401);
  });

  it("compares secrets of any length", async () => {
    expect(await secretsMatch("abc", "abc")).toBe(true);
    expect(await secretsMatch("abc", "abd")).toBe(false);
    expect(await secretsMatch("abc", "abcd")).toBe(false);
  });
});

describe("body validation", () => {
  const expectBadRequest = async (res: Response, detail: RegExp) => {
    expect(res.status).toBe(400);
    const body = (await res.json()) as { codigo: string; detalles: string[] };
    expect(body.codigo).toBe("parametros_invalidos");
    expect(body.detalles.join("\n")).toMatch(detail);
  };

  it("requires the source file name to start a run", async () => {
    await expectBadRequest(await post("/internal/catalogue/imports", {}), /nombreArchivo/);
    await expectBadRequest(
      await post("/internal/catalogue/imports", { nombreArchivo: "  " }),
      /nombreArchivo/,
    );
    await expectBadRequest(await post("/internal/catalogue/imports", "not json"), /JSON/);
  });

  it("rejects a batch without an import id or without rows", async () => {
    await expectBadRequest(
      await post("/internal/catalogue/batches", { filas: rows(1) }),
      /idImportacion/,
    );
    await expectBadRequest(
      await post("/internal/catalogue/batches", { idImportacion: "abc", filas: rows(1) }),
      /idImportacion/,
    );
    await expectBadRequest(
      await post("/internal/catalogue/batches", { idImportacion: 1 }),
      /filas/,
    );
    await expectBadRequest(
      await post("/internal/catalogue/batches", { idImportacion: 1, filas: [] }),
      /filas/,
    );
  });

  it("rejects a batch above the size cap", async () => {
    const id = await startImport();
    await expectBadRequest(await sendBatch(id, rows(MAX_BATCH_ROWS + 1)), /hasta 1000 filas/);
    expect(await liveCount()).toBe(0);
  });

  it("rejects bad postal codes, bad state codes and missing fields, storing nothing", async () => {
    const id = await startImport();
    const res = await sendBatch(id, [
      row(0),
      row(1, { codigoPostal: "6400" }),
      row(2, { codigoPostal: "64OOO" }),
      row(3, { claveEstado: "9" }),
      row(4, { claveEstado: 19 }),
      row(5, { colonia: "   " }),
      row(6, { municipio: undefined }),
      row(7, { estado: null }),
      row(8, { zona: "x".repeat(121) }),
      "not a row",
    ]);
    expect(res.status).toBe(400);
    const { detalles } = (await res.json()) as { detalles: string[] };
    expect(detalles).toEqual([
      "filas[1].codigoPostal debe tener 5 dígitos.",
      "filas[2].codigoPostal debe tener 5 dígitos.",
      "filas[3].claveEstado debe tener 2 dígitos.",
      "filas[4].claveEstado debe ser texto.",
      "filas[5].colonia es obligatorio.",
      "filas[6].municipio es obligatorio.",
      "filas[7].estado es obligatorio.",
      "filas[8].zona admite hasta 120 caracteres.",
      "filas[9] debe ser un objeto.",
    ]);
    expect(await liveCount()).toBe(0);
  });

  it("accepts a row without a city and stores it as null", async () => {
    const id = await startImport();
    const res = await sendBatch(id, [row(0, { ciudad: undefined }), row(1, { ciudad: "" })]);
    expect(res.status).toBe(200);
    const { data } = await db.from("address").select("city");
    expect(data).toEqual([{ city: null }, { city: null }]);
  });

  it("rejects a finish with a non-numeric id", async () => {
    await expectBadRequest(
      await post("/internal/catalogue/imports/abc/finish", {}),
      /idImportacion/,
    );
  });
});

describe("import runs", () => {
  it("stores trimmed rows and counts them on the run", async () => {
    const id = await startImport();
    const res = await sendBatch(id, [row(0, { colonia: "  Centro  " }), row(1)]);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ filasEnviadas: 2, filasInsertadas: 2 });

    const { data } = await db
      .from("address")
      .select("postal_code, neighborhood, row_hash, import_id, last_seen_import_id, deleted_at")
      .order("postal_code");
    expect(data).toHaveLength(2);
    expect(data?.[0]).toMatchObject({
      postal_code: "64000",
      neighborhood: "Centro",
      import_id: id,
      last_seen_import_id: id,
      deleted_at: null,
    });
    expect(data?.[0]?.row_hash).toMatch(/^[0-9a-f]{64}$/);

    const { data: run } = await db.from("catalogue_import").select("*").eq("id", id).single();
    expect(run).toMatchObject({
      source_file_name: "CPdescarga.xml",
      rows_sent: 2,
      rows_inserted: 2,
      finished_at: null,
    });
  });

  it("hashes in Postgres with SHA-256 over the trimmed fields", async () => {
    const id = await startImport();
    await sendBatch(id, [row(0, { colonia: " Centro ", ciudad: undefined })]);
    const fields = ["64000", "Centro", "Colonia", "Urbano", "Monterrey", "", "Nuevo León", "19"];
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(fields.join("\u001f")),
    );
    const expected = [...new Uint8Array(digest)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const { data } = await db.from("address").select("row_hash").single();
    expect(data?.row_hash).toBe(expected);
  });

  it("inserts nothing on a re-run", async () => {
    const first = await runImport(rows(30));
    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      idImportacion: first.id,
      filasEnviadas: 30,
      filasInsertadas: 30,
      filasEliminadas: 0,
    });

    const second = await runImport(rows(30));
    expect(second.status).toBe(200);
    expect(second.body).toEqual({
      idImportacion: second.id,
      filasEnviadas: 30,
      filasInsertadas: 0,
      filasEliminadas: 0,
    });

    expect(await liveCount()).toBe(30);
    const { data } = await db.from("address").select("import_id, last_seen_import_id");
    expect(new Set(data?.map((r) => r.import_id))).toEqual(new Set([first.id]));
    expect(new Set(data?.map((r) => r.last_seen_import_id))).toEqual(new Set([second.id]));
  });

  it("counts a row repeated inside one batch as sent, and stores it once", async () => {
    const id = await startImport();
    const res = await sendBatch(id, [row(0), row(0), row(1)]);
    expect(await res.json()).toEqual({ filasEnviadas: 3, filasInsertadas: 2 });
    expect(await liveCount()).toBe(2);
  });

  it("refuses to finish a cut file and deletes nothing", async () => {
    await runImport(rows(30));

    // 26 of 30 is under 90%.
    const cut = await runImport(rows(26));
    expect(cut.status).toBe(409);
    expect(cut.body).toMatchObject({
      codigo: "importacion_incompleta",
      detalles: ["Filas enviadas: 26.", "Filas vigentes: 30."],
    });
    expect(await liveCount()).toBe(30);
    const { data: run } = await db.from("catalogue_import").select("*").eq("id", cut.id).single();
    expect(run).toMatchObject({ rows_sent: 26, rows_soft_deleted: 0, finished_at: null });

    // Exactly 90% passes.
    const allowed = await runImport(rows(27));
    expect(allowed.status).toBe(200);
    expect(allowed.body).toMatchObject({ filasEnviadas: 27, filasEliminadas: 3 });
    expect(await liveCount()).toBe(27);
  });

  it("soft-deletes a removed row and brings it back live on the next full run", async () => {
    const all = rows(30);
    const first = await runImport(all);

    const without = await runImport(all.slice(0, 29));
    expect(without.status).toBe(200);
    expect(without.body).toMatchObject({
      filasEnviadas: 29,
      filasInsertadas: 0,
      filasEliminadas: 1,
    });
    expect(await liveCount()).toBe(29);
    const removed = await db
      .from("address")
      .select("id, deleted_at, last_seen_import_id")
      .eq("postal_code", "64029")
      .single();
    expect(removed.data?.deleted_at).not.toBeNull();
    expect(removed.data?.last_seen_import_id).toBe(first.id);

    const full = await runImport(all);
    expect(full.status).toBe(200);
    expect(full.body).toMatchObject({ filasEnviadas: 30, filasInsertadas: 0, filasEliminadas: 0 });
    expect(await liveCount()).toBe(30);
    const back = await db
      .from("address")
      .select("id, deleted_at, import_id, last_seen_import_id")
      .eq("postal_code", "64029")
      .single();
    expect(back.data).toEqual({
      id: removed.data?.id,
      deleted_at: null,
      import_id: first.id,
      last_seen_import_id: full.id,
    });
    const { count } = await db.from("address").select("id", { count: "exact", head: true });
    expect(count).toBe(30);
  });

  it("answers 404 for an unknown run and 409 for a finished one", async () => {
    const unknownBatch = await sendBatch(999_999_999, rows(1));
    expect(unknownBatch.status).toBe(404);
    expect(await unknownBatch.json()).toMatchObject({ codigo: "importacion_no_encontrada" });
    expect((await finish(999_999_999)).status).toBe(404);

    const done = await runImport(rows(3));
    const lateBatch = await sendBatch(done.id, rows(5));
    expect(lateBatch.status).toBe(409);
    expect(await lateBatch.json()).toMatchObject({ codigo: "importacion_finalizada" });
    expect((await finish(done.id)).status).toBe(409);
    expect(await liveCount()).toBe(3);
  });
});

describe("function grants", () => {
  it("does not let the anon role call the import functions", async () => {
    // The CLI's public demo anon key.
    const anonKey =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";
    for (const [name, args] of [
      ["import_catalogue_batch", { p_import_id: 1, p_rows: [] }],
      ["finish_catalogue_import", { p_import_id: 1 }],
    ] as const) {
      const res = await fetch(`${testEnv.SUPABASE_URL}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(args),
      });
      expect([401, 403, 404], name).toContain(res.status);
      await res.body?.cancel();
    }
  });
});
