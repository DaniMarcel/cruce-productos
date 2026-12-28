import test from "node:test";
import assert from "node:assert/strict";
import { suggestOrderKey } from "@/lib/matching/headers";
import { catalog, seller, shop, match } from "./fixtures.mjs";

test("Sugiere la clave de Falabella, vendedor o SKU genérico según los encabezados", () => {
  assert.deepEqual(suggestOrderKey(["SellerSku", "ShopSku"], seller), {
    masterKey: shop,
    ordersKey: "ShopSku",
  });
  assert.deepEqual(suggestOrderKey(["SKU vendedor"], shop), { masterKey: seller, ordersKey: "SKU vendedor" });
  assert.deepEqual(suggestOrderKey(["SKU"], seller), { masterKey: seller, ordersKey: "SKU" });
});

test("Cruza por vendedor ignorando mayúsculas y espacios adicionales", () => {
  const result = match([{ [seller]: " ab    01 " }]);
  assert.equal(result.matched, 1);
  assert.deepEqual(result.exportRows[1].slice(4), ["001", "Proteína", "Frutilla"]);
});

test("Cruza por Falabella y completa el SKU vendedor", () => {
  const result = match([{ [shop]: "004" }], shop);
  assert.deepEqual(result.exportRows[1].slice(3), ["D", "004", "Batido", "Mango"]);
});

test("No asigna productos ni fotos a claves vacías o desconocidas", () => {
  const result = match([{ [shop]: " " }, { [shop]: "999" }], shop);
  assert.equal(result.matched, 0);
  assert.equal(result.unmatched, 2);
  assert.deepEqual(result.rowPhotos, [undefined, undefined]);
  assert.deepEqual(
    result.exportRows.slice(1).map((row) => row.slice(5)),
    [
      ["", ""],
      ["", ""],
    ],
  );
});

test("Mantiene pedidos repetidos y limita únicamente la vista previa a ocho filas", () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ [seller]: "B", "N° orden": String(i) }));
  const result = match(rows);
  assert.equal(result.matched, 12);
  assert.equal(result.preview.length, 8);
  assert.deepEqual(
    result.exportRows.slice(1).map((row) => row[0]),
    rows.map((row) => row["N° orden"]),
  );
});

test("Cuenta claves repetidas y conserva la primera coincidencia si se omite la validación del maestro", () => {
  const master = catalog();
  master.products.push({ ...master.products[0], Producto: "Otra proteína" });
  const result = match([{ [seller]: "AB 01" }], seller, master);
  assert.equal(result.duplicates, 1);
  assert.equal(result.exportRows[1][5], "Proteína");
});

test("Evita colisiones con encabezados de sabor ya presentes en pedidos", () => {
  const result = match([
    { [seller]: "C", "Sabor consolidado": "Anterior", "Maestro - Sabor consolidado": "Otro" },
  ]);
  assert.equal(result.derivedColumns.flavor, "Maestro - Sabor consolidado (2)");
  assert.equal(result.preview[0].flavors[result.derivedColumns.flavor], "Chocolate");
});

test("Ambas llaves devuelven el mismo producto para un pedido consistente", () => {
  const rows = [{ [seller]: "B", [shop]: "002" }];
  assert.deepEqual(match(rows, seller).exportRows, match(rows, shop).exportRows);
});

// Caracteriza el comportamiento actual. El motor sigue la llave elegida por el usuario.
test("Un pedido con SKU contradictorios da productos diferentes según la llave elegida", () => {
  const rows = [{ [seller]: "B", [shop]: "003" }];
  const bySeller = match(rows, seller).exportRows[1][5];
  const byShop = match(rows, shop).exportRows[1][5];
  assert.deepEqual([bySeller, byShop], ["Creatina", "Barra"]);
});
