/**
 * Uploads the official SEPOMEX catalogue (CPdescarga.xml, as downloaded) to the service.
 *
 *   npm run import:catalogue -- <file.xml>
 *
 * Reads SERVICE_URL and IMPORT_TOKEN from `.env` (see `.env.example`). The script only parses
 * and posts; the Worker and Postgres do the writing. Safe to re-run: rows already stored are
 * skipped.
 */
import { createReadStream, existsSync } from "node:fs";
import { basename } from "node:path";
import { SaxesParser } from "saxes";

const BATCH_SIZE = 500;
const ROW_TAG = "table";

/** SEPOMEX field → the field name the service expects. Other fields of the file are ignored. */
const FIELD_MAP = {
  d_codigo: "codigoPostal",
  d_asenta: "colonia",
  d_tipo_asenta: "tipoAsentamiento",
  d_zona: "zona",
  D_mnpio: "municipio",
  d_ciudad: "ciudad",
  d_estado: "estado",
  c_estado: "claveEstado",
} as const;

type SourceField = keyof typeof FIELD_MAP;
type Row = Partial<Record<(typeof FIELD_MAP)[SourceField], string>>;

type ErrorBody = { codigo?: string; mensaje?: string; detalles?: string[] };
type BatchAnswer = { filasEnviadas: number; filasInsertadas: number };
type FinishAnswer = {
  idImportacion: number;
  filasEnviadas: number;
  filasInsertadas: number;
  filasEliminadas: number;
};

class ImportError extends Error {}

const isSourceField = (name: string): name is SourceField => Object.hasOwn(FIELD_MAP, name);

function readConfig(): { serviceUrl: string; token: string } {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const serviceUrl = process.env.SERVICE_URL?.replace(/\/+$/, "");
  const token = process.env.IMPORT_TOKEN;
  if (!serviceUrl || !token) {
    throw new ImportError("SERVICE_URL and IMPORT_TOKEN must be set in .env (see .env.example).");
  }
  return { serviceUrl, token };
}

async function post<T>(
  config: { serviceUrl: string; token: string },
  path: string,
  body: unknown,
  what: string,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${config.serviceUrl}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  } catch (cause) {
    throw new ImportError(
      `${what} failed: could not reach ${config.serviceUrl} (${String(cause)}).`,
    );
  }
  const text = await res.text();
  if (!res.ok) {
    let detail = text.slice(0, 500);
    try {
      const error = JSON.parse(text) as ErrorBody;
      detail = [error.codigo, error.mensaje, ...(error.detalles ?? [])].filter(Boolean).join(" | ");
    } catch {
      // Not JSON: keep the raw text.
    }
    throw new ImportError(`${what} failed: HTTP ${res.status}. ${detail}`);
  }
  return JSON.parse(text) as T;
}

/** Yields the catalogue rows of the file without ever holding the whole file in memory. */
async function* readRows(file: string): AsyncGenerator<Row> {
  const parser = new SaxesParser();
  let parsed: Row[] = [];
  let row: Row | null = null;
  let field: SourceField | null = null;
  let text = "";
  let failure: Error | null = null;

  parser.on("error", (error) => {
    failure ??= error;
  });
  parser.on("opentag", (tag) => {
    if (tag.name === ROW_TAG) {
      row = {};
    } else if (row && isSourceField(tag.name)) {
      field = tag.name;
      text = "";
    }
  });
  parser.on("text", (value) => {
    if (field) text += value;
  });
  parser.on("closetag", (tag) => {
    if (tag.name === ROW_TAG) {
      if (row) parsed.push(row);
      row = null;
    } else if (row && field === tag.name) {
      const value = text.trim();
      if (value !== "") row[FIELD_MAP[field]] = value;
      field = null;
    }
  });

  // Chunks are decoded as UTF-8 by the stream, which also keeps split characters whole.
  for await (const chunk of createReadStream(file, { encoding: "utf8" })) {
    parser.write(chunk as string);
    if (failure)
      throw new ImportError(`The XML could not be parsed: ${(failure as Error).message}`);
    const rows = parsed;
    parsed = [];
    yield* rows;
  }
  parser.close();
  if (failure) throw new ImportError(`The XML could not be parsed: ${(failure as Error).message}`);
  yield* parsed;
}

async function main(): Promise<void> {
  const file = process.argv[2];
  if (!file) throw new ImportError("Usage: npm run import:catalogue -- <file.xml>");
  if (!existsSync(file)) throw new ImportError(`File not found: ${file}`);
  const config = readConfig();
  const startedAt = Date.now();

  const { idImportacion } = await post<{ idImportacion: number }>(
    config,
    "/internal/catalogue/imports",
    { nombreArchivo: basename(file) },
    "Starting the import",
  );
  console.log(`Import ${idImportacion} started against ${config.serviceUrl}.`);

  let sent = 0;
  let inserted = 0;
  let batchNumber = 0;
  const sendBatch = async (rows: Row[]) => {
    batchNumber += 1;
    const first = sent + 1;
    const answer = await post<BatchAnswer>(
      config,
      "/internal/catalogue/batches",
      { idImportacion, filas: rows },
      `Batch ${batchNumber} (rows ${first} to ${sent + rows.length})`,
    );
    sent += answer.filasEnviadas;
    inserted += answer.filasInsertadas;
    if (batchNumber % 20 === 0) console.log(`  ${sent} rows sent, ${inserted} inserted…`);
  };

  let batch: Row[] = [];
  for await (const row of readRows(file)) {
    batch.push(row);
    if (batch.length >= BATCH_SIZE) {
      await sendBatch(batch);
      batch = [];
    }
  }
  if (batch.length > 0) await sendBatch(batch);
  if (sent === 0)
    throw new ImportError(`No <${ROW_TAG}> rows found in ${file}. Nothing was finished.`);

  const totals = await post<FinishAnswer>(
    config,
    `/internal/catalogue/imports/${idImportacion}/finish`,
    {},
    "Finishing the import",
  );

  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`Import ${idImportacion} finished in ${seconds} s.`);
  console.log(`Rows sent:         ${totals.filasEnviadas}`);
  console.log(`Rows inserted:     ${totals.filasInsertadas}`);
  console.log(`Rows soft-deleted: ${totals.filasEliminadas}`);
}

main().catch((error: unknown) => {
  if (error instanceof ImportError) {
    console.error(`Import stopped. ${error.message}`);
    console.error("Nothing was soft-deleted. Fix the problem and run the script again.");
  } else {
    console.error(error);
  }
  process.exit(1);
});
