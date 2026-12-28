import type { BookSummary, MasterFile, MatchSummary, ParsedBook, Results } from "@/types";
import { parseFile } from "@/lib/excel/reader";
import { matchOrders } from "@/lib/matching/engine";
import { resolvePhotos } from "@/lib/catalog/images";
import { createOrderWorkbook } from "@/lib/excel/photos";

export type Progress = {
  stage: "read" | "match" | "photos" | "write";
  done?: number;
  total?: number;
};
export type Job =
  | { type: "read"; file: File }
  | {
      type: "match";
      file: File;
      master: MasterFile;
      sheetIndex: number;
      masterKey: string;
      ordersKey: string;
      exportAfterMatch: boolean;
    }
  | { type: "export" };
export type Completed =
  | { type: "loaded"; book: BookSummary }
  | { type: "matched"; summary: MatchSummary }
  | { type: "download"; bytes: ArrayBuffer };
export type WorkerReply =
  Completed | { type: "progress"; progress: Progress } | { type: "error"; message: string };

// Una sesión por archivo. Solo las vistas resumidas y el XLSX final salen del worker.
export function createProcessor(report: (progress: Progress) => void) {
  let book: ParsedBook | undefined;
  let results: Results | undefined;

  async function read(file: File) {
    report({ stage: "read" });
    const parsed = await parseFile(file, (done, total) => report({ stage: "read", done, total }));
    if (!parsed.sheets.some((sheet) => sheet.headers.length))
      throw new Error("No encontramos datos en ese archivo.");
    return parsed;
  }

  return async function process(job: Job): Promise<Completed> {
    if (job.type === "read") {
      results = undefined;
      book = await read(job.file);
      const sheets = book.sheets.map(({ name, headers, rows }) => ({ name, headers, rowCount: rows.length }));
      return { type: "loaded", book: { fileName: book.fileName, sheets } };
    }
    if (job.type === "match") {
      // Un worker recién creado después de cancelar puede recuperar los datos desde el File original.
      book ??= await read(job.file);
      const sheet = book.sheets[job.sheetIndex];
      if (!sheet?.headers.includes(job.ordersKey))
        throw new Error("Selecciona una columna de pedidos válida.");
      report({ stage: "match", done: 0, total: sheet.rows.length });
      results = matchOrders(job.master, sheet, job.masterKey, job.ordersKey, (done, total) =>
        report({ stage: "match", done, total }),
      );
      if (!job.exportAfterMatch) {
        const { matched, unmatched, duplicates, preview, flavorColumns, derivedColumns } = results;
        return {
          type: "matched",
          summary: { matched, unmatched, duplicates, preview, flavorColumns, derivedColumns },
        };
      }
    }
    if (!results) throw new Error("Vuelve a cruzar los pedidos antes de descargar.");
    const controller = new AbortController();
    try {
      const photos = await resolvePhotos(results.rowPhotos, controller.signal, (done, total) =>
        report({ stage: "photos", done, total }),
      );
      report({ stage: "write" });
      return { type: "download", bytes: createOrderWorkbook(results.exportRows, photos) };
    } catch {
      controller.abort();
      throw new Error(
        "No se pudo generar el Excel con todas las fotos. Revisa tu conexión y vuelve a intentar.",
      );
    }
  };
}
