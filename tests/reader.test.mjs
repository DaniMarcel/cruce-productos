import test from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { parseFile } from "@/lib/excel/reader";
import { workbook } from "./fixtures.mjs";

function asFile(book, bookType = "xlsx") {
  const bytes = XLSX.write(book, { type: "array", bookType });
  return new File([bytes], "pedidos." + bookType);
}

for (const format of ["xlsx", "xls", "csv"]) {
  test("Lee " + format + " conservando los ceros iniciales del SKU", async () => {
    const input = workbook("Pedidos", [
      ["SKU seller", "Cliente"],
      ["00123", "Prueba"],
    ]);
    const parsed = await parseFile(asFile(input, format));
    assert.equal(parsed.fileName, "pedidos." + format);
    assert.deepEqual(parsed.sheets[0].rows, [{ "SKU seller": "00123", Cliente: "Prueba" }]);
  });
}

test("Mantiene las hojas separadas y reconoce una hoja vacía", async () => {
  const input = workbook("Inicio", []);
  XLSX.utils.book_append_sheet(input, XLSX.utils.aoa_to_sheet([["SKU"], ["A"]]), "Ventas");
  const { sheets } = await parseFile(asFile(input));
  assert.deepEqual(sheets, [
    { name: "Inicio", rows: [], headers: [] },
    { name: "Ventas", headers: ["SKU"], rows: [{ SKU: "A" }] },
  ]);
});

test("Distingue encabezados repetidos y vacíos e ignora las filas en blanco", async () => {
  const input = workbook("Pedidos", [["  "], ["SKU", "SKU", ""], [], ["A", "B", "C"]]);
  const { sheets } = await parseFile(asFile(input));
  assert.deepEqual(sheets[0].rows, [{ SKU: "A", "SKU (2)": "B", "Columna 3": "C" }]);
});

test("Un archivo vacío no produce encabezados ni pedidos", async () => {
  const { sheets } = await parseFile(new File([], "vacio.csv"));
  assert.equal(
    sheets.some((sheet) => sheet.headers.length || sheet.rows.length),
    false,
  );
});

test("Rechaza un libro de Excel truncado", async () => {
  const file = asFile(workbook("Pedidos", [["SKU"], ["A"]]));
  await assert.rejects(parseFile(file.slice(0, 20)), /Excel o CSV/);
});

test("Informa los errores de lectura del archivo", async () => {
  await assert.rejects(
    parseFile({
      arrayBuffer: async () => {
        throw new Error("Lectura fallida");
      },
    }),
    /leer el archivo/,
  );
});
