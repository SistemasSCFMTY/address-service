import type { Db } from "../../database/types/database.types";
import type { CatalogueImport } from "../models/catalogue-import.model";
import type { CatalogueRow } from "../types/catalogue-row.types";
import type { BatchResult, FinishResult } from "../types/import-result.types";

export class CatalogueImportRepository {
  constructor(private readonly db: Db) {}

  /** Opens a run and returns its id. */
  async createImport(sourceFileName: string): Promise<number> {
    const { data, error } = await this.db
      .from("catalogue_import")
      .insert({ source_file_name: sourceFileName })
      .select("id")
      .single();
    if (error) throw new Error(`catalogue_import insert failed: ${error.message}`);
    return (data as Pick<CatalogueImport, "id">).id;
  }

  /** Hashing, insert and the run's counters all happen inside Postgres. */
  async importBatch(importId: number, rows: CatalogueRow[]): Promise<BatchResult> {
    const { data, error } = await this.db.rpc("import_catalogue_batch", {
      p_import_id: importId,
      p_rows: rows,
    });
    if (error) throw new Error(`import_catalogue_batch failed: ${error.message}`);
    return data as BatchResult;
  }

  async finishImport(importId: number): Promise<FinishResult> {
    const { data, error } = await this.db.rpc("finish_catalogue_import", {
      p_import_id: importId,
    });
    if (error) throw new Error(`finish_catalogue_import failed: ${error.message}`);
    return data as FinishResult;
  }
}
