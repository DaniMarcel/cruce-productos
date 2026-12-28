import * as XLSX from "xlsx";
import type { ParsedBook } from "@/types";

export async function parseFile(
  file: File,
  onSheet?: (done: number, total: number) => void,
): Promise<ParsedBook> {
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    throw new Error("No se pudo leer el archivo.");
  }
  try {
    const workbook = XLSX.read(bytes, { type: "array", cellDates: true });
    const sheets = workbook.SheetNames.map((name, index) => {
      const matrix = XLSX.utils.sheet_to_json<string[]>(workbook.Sheets[name], {
        header: 1,
        defval: "",
        raw: false,
      });
      const firstNonEmpty = matrix.findIndex((row) => row.some((cell) => String(cell).trim()));
      if (firstNonEmpty < 0) {
        onSheet?.(index + 1, workbook.SheetNames.length);
        return { name, headers: [], rows: [] };
      }
      const used = new Map<string, number>();
      const headers = matrix[firstNonEmpty].map((cell, index) => {
        const base = String(cell).trim() || `Columna ${index + 1}`;
        const seen = used.get(base) ?? 0;
        used.set(base, seen + 1);
        return seen ? `${base} (${seen + 1})` : base;
      });
      const rows = matrix
        .slice(firstNonEmpty + 1)
        .filter((row) => row.some((cell) => String(cell).trim()))
        .map((row) => Object.fromEntries(headers.map((header, index) => [header, String(row[index] ?? "")])));
      onSheet?.(index + 1, workbook.SheetNames.length);
      return { name, headers, rows };
    });
    return { fileName: file.name, sheets };
  } catch {
    throw new Error("El archivo no parece ser un Excel o CSV válido.");
  }
}
