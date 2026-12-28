import test from "node:test";
import assert from "node:assert/strict";
import { canonicalFlavor, resolveFlavor } from "@/lib/catalog/flavors";
import { parseMasterWorkbook, mergeFlavorCatalog } from "@/lib/catalog/loader";
import { catalog, historical, flavors, workbook, match, seller } from "./fixtures.mjs";

test("Prioriza Columna1 y recupera Name cuando hay un error o un nombre vacío", () => {
  assert.deepEqual(
    historical().products.map((p) => p.Producto),
    ["Proteína", "Creatina", "Barra"],
  );
});

test("Rechaza un maestro sin la columna ShopSku", () => {
  assert.throws(() => parseMasterWorkbook(workbook("Productos", [["SellerSku", "Name"]])), /columnas/);
});

test("Exige la hoja Sabores y las columnas obligatorias", () => {
  assert.throws(() => mergeFlavorCatalog(historical(), workbook("Otra", [])), /hoja Sabores/);
  assert.throws(
    () => mergeFlavorCatalog(historical(), workbook("Sabores", [["Nombre"], ["Producto"]])),
    /columnas/,
  );
});

for (const [key, repeated] of [
  ["SellerSku", [" ab  01 ", "099", "Duplicado"]],
  ["ShopSku", ["Z", "002", "Duplicado"]],
]) {
  test("Detecta " + key + " duplicado en el histórico", () => {
    assert.throws(
      () => mergeFlavorCatalog(historical([repeated]), flavors([["C", "003", "Barra"]])),
      /duplicados/,
    );
  });
  test("Detecta " + key + " duplicado en Sabores", () => {
    const table = flavors([["AB 01", "001", "Proteína"], ["B", "002", "Creatina"], repeated]);
    assert.throws(() => mergeFlavorCatalog(historical(), table), /duplicados/);
  });
}

test("Rechaza una combinación de SKU de productos distintos entre maestros", () => {
  assert.throws(() => mergeFlavorCatalog(historical(), flavors([["B", "003", "Barra"]])), /no coinciden/);
});

test("Exige los dos SKU en cada fila del catálogo de sabores", () => {
  assert.throws(() => mergeFlavorCatalog(historical(), flavors([["B", "", "Creatina"]])), /incompletas/);
});

test("Incorpora productos exclusivos del catálogo sin duplicar los históricos", () => {
  assert.deepEqual(
    catalog().products.map((p) => p.Producto),
    ["Proteína", "Creatina", "Barra", "Batido"],
  );
});

test("Da prioridad al sabor manual y respeta el vacío intencional", () => {
  const result = match([{ [seller]: "AB 01" }, { [seller]: "B" }]);
  assert.deepEqual(
    result.exportRows.slice(1).map((row) => row[6]),
    ["Frutilla", ""],
  );
  assert.equal(result.preview[0].flavors[result.derivedColumns.source], "Manual");
});

test("Usa el sabor histórico para productos ausentes de Sabores", () => {
  assert.equal(match([{ [seller]: "C" }]).exportRows[1][6], "Chocolate");
});

test("Fresa, strawberry y frutilla son equivalentes", () => {
  assert.deepEqual(["Fresa", "STRAWBERRY", "Frutilla"].map(canonicalFlavor), Array(3).fill("frutilla"));
  assert.equal(resolveFlavor({ Variation: "Frutilla", SaborVariant: "Fresa" }, []).review, "No");
});

test("Señala alternativas de sabor contradictorias sin perder la prioridad", () => {
  const result = resolveFlavor({ Variation: "Vainilla", SaborVariant: "Limón" }, []);
  assert.equal(result.flavor, "Limón");
  assert.match(result.review, /valores distintos/);
});
