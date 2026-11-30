import type { BatchImportedDto, ImportFinishedDto, ImportStartedDto } from "../dtos/import.dto";
import {
  ImportAlreadyFinishedError,
  ImportNotFoundError,
  IncompleteImportError,
} from "../http-errors/catalogue-import.error";
import type { CatalogueRow } from "../models/catalogue-row.model";
import type { CatalogueImportRepository } from "../repositories/catalogue-import.repository";
import type { BatchRowRequest, ImportBatchRequest } from "../requests/import-batch.request";
import type { StartImportRequest } from "../requests/start-import.request";

const toCatalogueRow = (row: BatchRowRequest): CatalogueRow => ({
  postal_code: row.codigoPostal,
  neighborhood: row.colonia,
  neighborhood_type: row.tipoAsentamiento,
  zone: row.zona,
  municipality: row.municipio,
  city: row.ciudad ?? null,
  state: row.estado,
  state_code: row.claveEstado,
});

export class CatalogueImportService {
  constructor(private readonly repository: CatalogueImportRepository) {}

  async start(request: StartImportRequest): Promise<ImportStartedDto> {
    return { idImportacion: await this.repository.createImport(request.nombreArchivo) };
  }

  async importBatch(request: ImportBatchRequest): Promise<BatchImportedDto> {
    const result = await this.repository.importBatch(
      request.idImportacion,
      request.filas.map(toCatalogueRow),
    );
    if (result.status === "not_found") throw new ImportNotFoundError();
    if (result.status === "already_finished") throw new ImportAlreadyFinishedError();
    return { filasEnviadas: result.rows_sent, filasInsertadas: result.rows_inserted };
  }

  async finish(importId: number): Promise<ImportFinishedDto> {
    const result = await this.repository.finishImport(importId);
    if (result.status === "not_found") throw new ImportNotFoundError();
    if (result.status === "already_finished") throw new ImportAlreadyFinishedError();
    if (result.status === "too_few_rows") {
      throw new IncompleteImportError(result.rows_sent, result.live_rows);
    }
    return {
      idImportacion: importId,
      filasEnviadas: result.rows_sent,
      filasInsertadas: result.rows_inserted,
      filasEliminadas: result.rows_soft_deleted,
    };
  }
}
