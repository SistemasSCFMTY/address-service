import { InvalidImportRequestError } from "../http-errors/catalogue-import.error";
import type { BatchRowRequest, ImportBatchRequest } from "../requests/import-batch.request";
import type { StartImportRequest } from "../requests/start-import.request";

/** The script sends about 500 rows; anything above this is refused. */
export const MAX_BATCH_ROWS = 1000;
/** The longest field in the official file is 60 characters. */
export const MAX_FIELD_LENGTH = 120;
export const MAX_FILE_NAME_LENGTH = 200;
/** Stop listing problems after this many, so a broken batch doesn't answer with thousands. */
const MAX_DETAILS = 20;

const REQUIRED_TEXT_FIELDS = [
  "colonia",
  "tipoAsentamiento",
  "zona",
  "municipio",
  "estado",
] as const;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function validateImportId(value: unknown): number {
  const id = typeof value === "string" && /^[0-9]{1,15}$/.test(value) ? Number(value) : value;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1) {
    throw new InvalidImportRequestError(["idImportacion debe ser un número entero positivo."]);
  }
  return id;
}

export function validateStartImport(body: unknown): StartImportRequest {
  const name = isObject(body) ? body.nombreArchivo : undefined;
  if (typeof name !== "string" || name.trim() === "") {
    throw new InvalidImportRequestError(["nombreArchivo es obligatorio."]);
  }
  if (name.trim().length > MAX_FILE_NAME_LENGTH) {
    throw new InvalidImportRequestError([
      `nombreArchivo admite hasta ${MAX_FILE_NAME_LENGTH} caracteres.`,
    ]);
  }
  return { nombreArchivo: name.trim() };
}

function validateRow(row: unknown, index: number, details: string[]): BatchRowRequest | null {
  const at = `filas[${index}]`;
  if (!isObject(row)) {
    details.push(`${at} debe ser un objeto.`);
    return null;
  }
  const before = details.length;

  const text = (field: string, required: boolean): string | null => {
    const value = row[field];
    if (value === undefined || value === null) {
      if (required) details.push(`${at}.${field} es obligatorio.`);
      return null;
    }
    if (typeof value !== "string") {
      details.push(`${at}.${field} debe ser texto.`);
      return null;
    }
    const trimmed = value.trim();
    if (trimmed === "") {
      if (required) details.push(`${at}.${field} es obligatorio.`);
      return null;
    }
    if (trimmed.length > MAX_FIELD_LENGTH) {
      details.push(`${at}.${field} admite hasta ${MAX_FIELD_LENGTH} caracteres.`);
      return null;
    }
    return trimmed;
  };

  const codigoPostal = text("codigoPostal", true);
  if (codigoPostal !== null && !/^[0-9]{5}$/.test(codigoPostal)) {
    details.push(`${at}.codigoPostal debe tener 5 dígitos.`);
  }
  const claveEstado = text("claveEstado", true);
  if (claveEstado !== null && !/^[0-9]{2}$/.test(claveEstado)) {
    details.push(`${at}.claveEstado debe tener 2 dígitos.`);
  }
  const [colonia, tipoAsentamiento, zona, municipio, estado] = REQUIRED_TEXT_FIELDS.map((field) =>
    text(field, true),
  );
  const ciudad = text("ciudad", false);

  if (details.length > before) return null;
  return {
    codigoPostal: codigoPostal!,
    colonia: colonia!,
    tipoAsentamiento: tipoAsentamiento!,
    zona: zona!,
    municipio: municipio!,
    ciudad,
    estado: estado!,
    claveEstado: claveEstado!,
  };
}

export function validateImportBatch(body: unknown): ImportBatchRequest {
  if (!isObject(body)) throw new InvalidImportRequestError(["El cuerpo debe ser un objeto JSON."]);

  const idImportacion = validateImportId(body.idImportacion);
  const rows = body.filas;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new InvalidImportRequestError(["filas debe ser una lista con al menos una fila."]);
  }
  if (rows.length > MAX_BATCH_ROWS) {
    throw new InvalidImportRequestError([`filas admite hasta ${MAX_BATCH_ROWS} filas por lote.`]);
  }

  const details: string[] = [];
  const filas: BatchRowRequest[] = [];
  for (const [index, row] of rows.entries()) {
    const valid = validateRow(row, index, details);
    if (valid) filas.push(valid);
    if (details.length >= MAX_DETAILS) break;
  }
  if (details.length > 0) throw new InvalidImportRequestError(details.slice(0, MAX_DETAILS));

  return { idImportacion, filas };
}
