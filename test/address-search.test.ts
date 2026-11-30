import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import type { AddressDto, AddressPageDto } from "../src/modules/address/dtos/address.dto";
import type { RegisteredUser } from "../src/modules/users/dtos/user-dtos";
import { createDb } from "../src/modules/database/services/database.service";
import { accountsFixture, credentials } from "./accounts-fixture";
import { testEnv } from "./env";

// Needs the local database (`npm run db:start`). The catalogue starts empty: see
// test/global-setup.ts.
const SOURCE = "address-search.test";

type Row = [
  postalCode: string,
  neighborhood: string,
  neighborhoodType: string,
  zone: string,
  municipality: string,
  city: string | null,
  state: string,
  stateCode: string,
  deleted?: boolean,
];

const CDMX = "Ciudad de México";
const ROWS: Row[] = [
  ["01000", "San Ángel Inn", "Colonia", "Urbano", "Álvaro Obregón", CDMX, CDMX, "09"],
  ["37000", "León de los Aldama Centro", "Colonia", "Urbano", "León", "León", "Guanajuato", "11"],
  ["37010", "San Ángel", "Colonia", "Urbano", "León", "León", "Guanajuato", "11"],
  ["64000", "Monterrey Centro", "Colonia", "Urbano", "Monterrey", "Monterrey", "Nuevo León", "19"],
  ["64000", "La Finca", "Condominio", "Urbano", "Monterrey", "Monterrey", "Nuevo León", "19"],
  ["64010", "Los Ángeles", "Colonia", "Urbano", "Monterrey", "Monterrey", "Nuevo León", "19"],
  [
    "64020",
    "Borrada Centro",
    "Colonia",
    "Urbano",
    "Monterrey",
    "Monterrey",
    "Nuevo León",
    "19",
    true,
  ],
  ["85203", "Campo 1 1/2 (C.T.M.)", "Ranchería", "Rural", "Cajeme", null, "Sonora", "26"],
];

const db = createDb(testEnv);
const accounts = accountsFixture("address-search");
/** Every request goes through the key check with this `closed` (unlimited) client. */
let client: RegisteredUser;

async function removeFixture() {
  const { data, error } = await db
    .from("catalogue_import")
    .select("id")
    .eq("source_file_name", SOURCE);
  if (error) throw new Error(error.message);
  const ids = (data ?? []).map((row) => row.id as number);
  if (ids.length === 0) return;
  const addresses = await db.from("address").delete().in("import_id", ids);
  if (addresses.error) throw new Error(addresses.error.message);
  const imports = await db.from("catalogue_import").delete().in("id", ids);
  if (imports.error) throw new Error(imports.error.message);
}

beforeAll(async () => {
  client = await accounts.register("closed");
  await removeFixture();
  const run = await db
    .from("catalogue_import")
    .insert({ source_file_name: SOURCE })
    .select("id")
    .single();
  if (run.error) throw new Error(run.error.message);
  const importId = run.data.id as number;
  const { error } = await db.from("address").insert(
    ROWS.map(
      (
        [
          postal_code,
          neighborhood,
          neighborhood_type,
          zone,
          municipality,
          city,
          state,
          state_code,
          deleted,
        ],
        i,
      ) => ({
        row_hash: `${SOURCE}-${i}`,
        import_id: importId,
        last_seen_import_id: importId,
        deleted_at: deleted ? new Date().toISOString() : null,
        postal_code,
        neighborhood,
        neighborhood_type,
        zone,
        municipality,
        city,
        state,
        state_code,
      }),
    ),
  );
  if (error) throw new Error(error.message);
});

afterAll(async () => {
  await removeFixture();
  await accounts.cleanup();
});

function request(params: Record<string, string>) {
  return createApp().request(
    `/v1/addresses?${new URLSearchParams(params)}`,
    { headers: credentials(client) },
    testEnv,
  );
}

async function search(params: Record<string, string>): Promise<AddressPageDto> {
  const res = await request(params);
  expect(res.status, JSON.stringify(params)).toBe(200);
  return res.json();
}

/** The colonias found, in the order returned. */
async function colonias(params: Record<string, string>): Promise<string[]> {
  return (await search(params)).resultados.map((item) => item.colonia);
}

async function badRequest(params: Record<string, string>): Promise<string[]> {
  const res = await request(params);
  expect(res.status, JSON.stringify(params)).toBe(400);
  const body = await res.json<{ codigo: string; mensaje: string; detalles?: string[] }>();
  expect(body.codigo).toBe("parametros_invalidos");
  expect(body.mensaje).toBe("Los parámetros de la solicitud no son válidos.");
  return body.detalles ?? [];
}

describe("GET /v1/addresses", () => {
  describe("response", () => {
    it("returns a page with the Spanish field names", async () => {
      expect(await search({ cp: "64000" })).toEqual({
        resultados: [
          {
            codigoPostal: "64000",
            colonia: "La Finca",
            tipoAsentamiento: "Condominio",
            zona: "Urbano",
            municipio: "Monterrey",
            ciudad: "Monterrey",
            estado: "Nuevo León",
            claveEstado: "19",
          },
          {
            codigoPostal: "64000",
            colonia: "Monterrey Centro",
            tipoAsentamiento: "Colonia",
            zona: "Urbano",
            municipio: "Monterrey",
            ciudad: "Monterrey",
            estado: "Nuevo León",
            claveEstado: "19",
          },
        ] satisfies AddressDto[],
        total: 2,
        limite: 50,
        desplazamiento: 0,
      });
    });

    it("gives a null «ciudad» when the catalogue has none", async () => {
      const page = await search({ cp: "85203" });
      expect(page.resultados).toHaveLength(1);
      expect(page.resultados[0]?.ciudad).toBeNull();
    });

    it("returns an empty list when nothing matches", async () => {
      expect(await search({ cp: "99999" })).toEqual({
        resultados: [],
        total: 0,
        limite: 50,
        desplazamiento: 0,
      });
    });

    it("orders by postal code, then colonia", async () => {
      expect(await colonias({ estado: "nuevo leon" })).toEqual([
        "La Finca",
        "Monterrey Centro",
        "Los Ángeles",
      ]);
    });
  });

  describe("matching", () => {
    it("ignores accents and case", async () => {
      expect(await colonias({ municipio: "leon" })).toEqual([
        "León de los Aldama Centro",
        "San Ángel",
      ]);
      expect(await colonias({ municipio: "LEÓN" })).toHaveLength(2);
      expect(await colonias({ colonia: "ANGEL" })).toEqual([
        "San Ángel Inn",
        "San Ángel",
        "Los Ángeles",
      ]);
      expect(await colonias({ estado: "méxico" })).toEqual(["San Ángel Inn"]);
    });

    it("matches a postal code by prefix", async () => {
      expect(await colonias({ cp: "640" })).toEqual([
        "La Finca",
        "Monterrey Centro",
        "Los Ángeles",
      ]);
      expect(await colonias({ cp: "6" })).toHaveLength(3);
      expect(await colonias({ cp: "64010" })).toEqual(["Los Ángeles"]);
      // A prefix only: not digits inside the code.
      expect(await colonias({ cp: "4000" })).toEqual([]);
    });

    it("matches a state by prefix only", async () => {
      expect(await colonias({ estado: "nue" })).toHaveLength(3);
      expect(await colonias({ estado: "uevo" })).toEqual([]);
    });

    it("finds text inside a word of colonia or municipio with 3 or more characters", async () => {
      expect(await colonias({ colonia: "ngel" })).toEqual([
        "San Ángel Inn",
        "San Ángel",
        "Los Ángeles",
      ]);
      expect(await colonias({ colonia: "nge" })).toHaveLength(3);
      expect(await colonias({ municipio: "terr" })).toHaveLength(3);
      expect(await colonias({ municipio: "BREG" })).toEqual(["San Ángel Inn"]);
    });

    it("matches a 2-character word as a prefix only", async () => {
      expect(await colonias({ colonia: "ng" })).toEqual([]);
      expect(await colonias({ colonia: "ge" })).toEqual([]);
      expect(await colonias({ colonia: "sa" })).toEqual(["San Ángel Inn", "San Ángel"]);
      expect(await colonias({ municipio: "on" })).toEqual([]);
      expect(await colonias({ municipio: "le" })).toHaveLength(2);
    });

    it("combines filters with AND", async () => {
      expect(await colonias({ colonia: "centro" })).toEqual([
        "León de los Aldama Centro",
        "Monterrey Centro",
      ]);
      expect(await colonias({ colonia: "centro", estado: "nuevo leon" })).toEqual([
        "Monterrey Centro",
      ]);
      expect(await colonias({ colonia: "centro", municipio: "leon", cp: "37" })).toEqual([
        "León de los Aldama Centro",
      ]);
      expect(await colonias({ colonia: "centro", estado: "sonora" })).toEqual([]);
      expect(
        await colonias({ cp: "01000", colonia: "angel", estado: "ciudad", municipio: "obregon" }),
      ).toEqual(["San Ángel Inn"]);
    });

    it("requires every word of a filter, in any order", async () => {
      expect(await colonias({ colonia: "san angel" })).toEqual(["San Ángel Inn", "San Ángel"]);
      expect(await colonias({ colonia: "inn  ngel   san" })).toEqual(["San Ángel Inn"]);
      expect(await colonias({ colonia: "san centro" })).toEqual([]);
      expect(await colonias({ estado: "leon nuevo" })).toHaveLength(3);
      expect(await colonias({ estado: "nuevo mexico" })).toEqual([]);
    });

    it("finds names with punctuation and digits as the catalogue writes them", async () => {
      const expected = ["Campo 1 1/2 (C.T.M.)"];
      expect(await colonias({ colonia: "Campo 1 1/2 (C.T.M.)" })).toEqual(expected);
      expect(await colonias({ colonia: "1/2" })).toEqual(expected);
      expect(await colonias({ colonia: "c.t.m" })).toEqual(expected);
      expect(await colonias({ colonia: "angel-inn" })).toEqual(["San Ángel Inn"]);
    });

    it("never returns soft-deleted rows", async () => {
      expect(await colonias({ colonia: "borrada" })).toEqual([]);
      expect(await colonias({ cp: "64020" })).toEqual([]);
      expect((await search({ municipio: "monterrey" })).total).toBe(3);
    });
  });

  describe("paging", () => {
    it("applies limit and offset and reports the total", async () => {
      const first = await search({ cp: "640", limit: "2" });
      expect(first.resultados.map((item) => item.colonia)).toEqual([
        "La Finca",
        "Monterrey Centro",
      ]);
      expect(first).toMatchObject({ total: 3, limite: 2, desplazamiento: 0 });

      const second = await search({ cp: "640", limit: "2", offset: "2" });
      expect(second.resultados.map((item) => item.colonia)).toEqual(["Los Ángeles"]);
      expect(second).toMatchObject({ total: 3, limite: 2, desplazamiento: 2 });

      const beyond = await search({ cp: "640", limit: "2", offset: "10" });
      expect(beyond).toEqual({ resultados: [], total: 3, limite: 2, desplazamiento: 10 });
    });

    it("accepts the bounds and treats blank values as not sent", async () => {
      expect(await search({ cp: "640", limit: "500", offset: "200000" })).toMatchObject({
        resultados: [],
        total: 3,
        limite: 500,
        desplazamiento: 200000,
      });
      expect(
        await search({ cp: " 640 ", colonia: "", estado: "  ", limit: "", offset: "" }),
      ).toMatchObject({
        total: 3,
        limite: 50,
        desplazamiento: 0,
      });
    });
  });

  describe("special characters", () => {
    it("does not treat LIKE wildcards as wildcards", async () => {
      // Unescaped, each of these would match «Centro» or everything.
      for (const colonia of [
        "cen%ro",
        "cent_o",
        "ce%tro",
        "%",
        "_",
        "___",
        "%%%",
        "%centro%extra",
      ]) {
        expect(await colonias({ colonia }), colonia).toEqual([]);
      }
      for (const municipio of ["mon%rey", "mont_rrey", "%", "_____"]) {
        expect(await colonias({ municipio }), municipio).toEqual([]);
      }
      expect(await colonias({ estado: "%" })).toEqual([]);
    });

    it("does not treat tsquery operators as operators", async () => {
      // OR would find three rows; NOT would find «Monterrey Centro».
      expect(await colonias({ colonia: "centro | finca" })).toEqual([]);
      expect(await colonias({ colonia: "centro|finca" })).toEqual([]);
      expect(await colonias({ colonia: "centro & !finca" })).toEqual([]);
      expect(await colonias({ colonia: "!centro" })).toHaveLength(2);
      expect(await colonias({ estado: "sonora | guanajuato" })).toEqual([]);
      expect(await colonias({ estado: "!sonora" })).toEqual(["Campo 1 1/2 (C.T.M.)"]);
      // «:*» is not needed and changes nothing; «:» alone is no label or weight.
      expect(await colonias({ colonia: "finc:*" })).toEqual(["La Finca"]);
      expect(await colonias({ colonia: "finca:A" })).toEqual([]);
      expect(await colonias({ colonia: "san <-> inn" })).toEqual(["San Ángel Inn"]);
    });

    it("answers 200 for any punctuation", async () => {
      const values = [
        "'",
        "''",
        "\\",
        "centro\\",
        "\\centro",
        "o'higgins",
        "a & b | !c : d",
        "& | ! : ' % _ \\",
        "(centro",
        "centro)",
        "((",
        ":*",
        "<->",
        "'); drop table address; --",
        '$1 $$ {} [] "x"',
      ];
      for (const value of values) {
        for (const filter of ["colonia", "estado", "municipio"]) {
          await search({ [filter]: value });
        }
      }
      // Punctuation around a word is ignored; the word still has to match.
      expect(await colonias({ colonia: "centro\\" })).toHaveLength(2);
      expect(await colonias({ colonia: "(centro" })).toHaveLength(2);
      expect(await colonias({ colonia: "& | ! : ' % _ \\" })).toEqual([]);
      expect((await search({ cp: "0" })).total).toBe(1);
    });
  });

  describe("bad parameters", () => {
    const noFilter = "Indique al menos un filtro: «cp», «colonia», «estado» o «municipio».";

    it("requires at least one filter", async () => {
      expect(await badRequest({})).toEqual([noFilter]);
      expect(await badRequest({ limit: "10", offset: "0" })).toEqual([noFilter]);
      expect(await badRequest({ cp: "", colonia: "   ", estado: "", municipio: "\t" })).toEqual([
        noFilter,
      ]);
    });

    it("requires 1 to 5 digits in «cp»", async () => {
      for (const cp of ["640000", "64a", "abc", "64 0", "-6400", "6.4", "64%", "64:*"]) {
        expect(await badRequest({ cp }), cp).toEqual(["«cp» debe tener de 1 a 5 dígitos."]);
      }
    });

    it("caps the length of the text filters", async () => {
      const long = "a".repeat(101);
      for (const filter of ["colonia", "estado", "municipio"]) {
        expect(await badRequest({ [filter]: long })).toEqual([
          `«${filter}» no debe tener más de 100 caracteres.`,
        ]);
        await search({ [filter]: "a".repeat(100) });
      }
    });

    it("rejects control characters in the text filters", async () => {
      for (const filter of ["colonia", "estado", "municipio"]) {
        expect(await badRequest({ [filter]: "cen\u0000tro" })).toEqual([
          `«${filter}» contiene caracteres no válidos.`,
        ]);
      }
    });

    it("bounds «limit» and «offset»", async () => {
      for (const limit of ["0", "501", "-1", "1.5", "abc", "1e2", "10 20"]) {
        expect(await badRequest({ cp: "640", limit }), limit).toEqual([
          "«limit» debe ser un número entero entre 1 y 500.",
        ]);
      }
      for (const offset of ["-1", "200001", "1.5", "abc"]) {
        expect(await badRequest({ cp: "640", offset }), offset).toEqual([
          "«offset» debe ser un número entero entre 0 y 200000.",
        ]);
      }
    });

    it("lists every problem at once", async () => {
      expect(
        await badRequest({ cp: "x", colonia: "a".repeat(101), limit: "0", offset: "-1" }),
      ).toEqual([
        "«cp» debe tener de 1 a 5 dígitos.",
        "«colonia» no debe tener más de 100 caracteres.",
        "«limit» debe ser un número entero entre 1 y 500.",
        "«offset» debe ser un número entero entre 0 y 200000.",
      ]);
    });
  });
});

describe("search_address", () => {
  it("can't be run without the service-role key", async () => {
    // The CLI's public demo anon key.
    const anonKey =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";
    const anon = createClient(testEnv.SUPABASE_URL, anonKey, { auth: { persistSession: false } });
    const { data, error } = await anon.rpc("search_address", { p_cp: "64000" });
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });

  it("clamps limit and offset and matches nothing without a filter", async () => {
    const all = await db.rpc("search_address", { p_cp: "640", p_limit: 100000, p_offset: -5 });
    expect(all.error).toBeNull();
    expect(all.data).toMatchObject({ total: 3 });
    const none = await db.rpc("search_address", {});
    expect(none.data).toEqual({ total: 0, items: [] });
    const blank = await db.rpc("search_address", { p_colonia: "  " });
    expect(blank.data).toEqual({ total: 0, items: [] });
  });
});
