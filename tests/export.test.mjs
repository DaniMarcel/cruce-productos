import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";
import { parseMasterWorkbook, mergeFlavorCatalog } from "@/lib/catalog/loader";
import { createOrderWorkbook, readCatalogPhotos } from "@/lib/excel/photos";
import { match, seller, shop } from "./fixtures.mjs";

function reopen(result) {
  const bytes = createOrderWorkbook(result.exportRows, result.rowPhotos);
  return XLSX.read(bytes, { type: "array", bookFiles: true });
}

function media(book) {
  return Object.keys(book.files).filter((path) => path.startsWith("xl/media/"));
}

function xml(book, path) {
  return new TextDecoder().decode(book.files[path].content);
}

test("Reabre el XLSX con las ocho columnas, datos del cliente y orden de filas intactos", () => {
  const rows = [
    {
      [shop]: "002",
      "N° orden": "090",
      "Nombre del cliente": "Persona ficticia",
      "N° Documento del cliente": "000-X",
    },
    { [shop]: "001", "N° orden": "007" },
    { [shop]: "999", "N° orden": "050" },
  ];
  const book = reopen(match(rows, shop));
  assert.deepEqual(book.SheetNames, ["Pedidos cruzados"]);
  const sheet = book.Sheets["Pedidos cruzados"];
  assert.equal(sheet["!ref"], "A1:H4");
  assert.deepEqual(XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" }), [
    [
      "N° orden",
      "Nombre del cliente",
      "N° Documento del cliente",
      "SKU del vendedor",
      "SKU de Falabella",
      "Nombre actualizado",
      "Sabor consolidado",
      "FOTO",
    ],
    ["090", "Persona ficticia", "000-X", "B", "002", "Creatina", "", ""],
    ["007", "", "", "AB 01", "001", "Proteína", "Frutilla", ""],
    ["050", "", "", "", "999", "", "", ""],
  ]);
});

test("Los pedidos sin fotografías generan un libro sin archivos multimedia", () => {
  const book = reopen(match([{ [seller]: "C" }]));
  assert.deepEqual(media(book), []);
  assert.equal(book.Sheets["Pedidos cruzados"].H1.v, "FOTO");
  assert.doesNotMatch(xml(book, "xl/worksheets/sheet1.xml"), / vm="/);
});

test("Los textos con aspecto de fórmula se exportan como texto literal", () => {
  const book = reopen(match([{ [seller]: "B", "Nombre cliente": "=1+1" }]));
  const cell = book.Sheets["Pedidos cruzados"].B2;
  assert.equal(cell.v, "=1+1");
  assert.equal(cell.f, undefined);
});

// Esta hoja sintética rompe la coincidencia entre número de fila y número de imagen.
test("Sigue las relaciones del libro incluso con imágenes en orden inverso y filas sin foto", () => {
  const files = {};
  function put(path, text) {
    files["xl/" + path] = { content: Buffer.from(text) };
  }
  put("workbook.xml", '<sheet name="Sabores" r:id="hoja"/>');
  put("_rels/workbook.xml.rels", '<Relationship Id="hoja" Target="worksheets/sheet2.xml"/>');
  put("worksheets/sheet2.xml", '<c r="C2" vm="2"/><c r="B3" vm="1"/><c r="C4" vm="1"/>');
  put(
    "metadata.xml",
    '<futureMetadata name="XLRICHVALUE"><xlrd:rvb i="0"/><xlrd:rvb i="1"/></futureMetadata><valueMetadata><rc v="0"/><rc v="1"/></valueMetadata>',
  );
  put("richData/rdrichvaluestructure.xml", '<s t="_localImage"/>');
  put("richData/rdrichvalue.xml", '<rv s="0"><v>0</v></rv><rv s="0"><v>1</v></rv>');
  put("richData/richValueRel.xml", '<rel r:id="A"/><rel r:id="B"/>');
  put(
    "richData/_rels/richValueRel.xml.rels",
    '<Relationship Id="B" Target="../media/image2.jpg"/><Relationship Id="A" Target="../media/image1.png"/>',
  );
  put("media/image1.png", "primera");
  put("media/image2.jpg", "segunda");
  const photos = readCatalogPhotos({ files }, 2);
  assert.deepEqual([...photos.keys()], [2, 4]);
  assert.equal(Buffer.from(photos.get(2).bytes).toString(), "segunda");
  assert.equal(photos.get(2).extension, "jpeg");
  assert.equal(Buffer.from(photos.get(4).bytes).toString(), "primera");
  assert.equal(photos.get(4).extension, "png");
});

test("Cruce con los catálogos del proyecto exporta solo las fotos solicitadas y reutiliza las repetidas", () => {
  function read(name) {
    return XLSX.read(readFileSync(new URL("../data/" + name, import.meta.url)), {
      type: "buffer",
      bookFiles: true,
    });
  }
  const master = mergeFlavorCatalog(
    parseMasterWorkbook(read("falabella-productos.xlsx")),
    read("catalogo_sabores.xlsx"),
  );
  const photos = new Map();
  for (const [product, entry] of master.catalogFlavors) {
    if (entry.photo) photos.set(entry.photo, product);
    if (photos.size === 3) break;
  }
  assert.equal(photos.size, 3, "El catálogo debe ofrecer al menos tres imágenes distintas para esta prueba");
  const [[photoA, a], [photoB, b]] = [...photos];
  const rows = [b, a, b, {}].map((product) => ({ [seller]: product[seller] ?? "" }));
  const result = match(rows, seller, master);
  assert.equal(result.matched, 3);
  assert.equal(result.unmatched, 1);
  assert.equal(result.rowPhotos[0], photoB);
  assert.equal(result.rowPhotos[1], photoA);
  assert.equal(result.rowPhotos[2], photoB);
  assert.equal(result.rowPhotos[3], undefined);
  const book = reopen(result);
  assert.equal(media(book).length, 2);
  for (const [i, photo] of [photoB, photoA].entries()) {
    const filename = "image" + (i + 1) + "." + photo.extension;
    const data = book.files["xl/media/" + filename].content;
    assert.ok(
      Buffer.from(data).equals(Buffer.from(photo.bytes)),
      "La foto exportada debe conservar los bytes originales",
    );
    assert.ok(xml(book, "xl/richData/_rels/richValueRel.xml.rels").includes("../media/" + filename));
  }
  const sheet = xml(book, "xl/worksheets/sheet1.xml");
  const cells = [...sheet.matchAll(/<c r="(H\d+)"[^>]* vm="(\d+)"/g)].map((m) => m.slice(1));
  assert.deepEqual(cells, [
    ["H2", "1"],
    ["H3", "2"],
    ["H4", "1"],
  ]);
  assert.match(xml(book, "xl/metadata.xml"), /<valueMetadata count="2">/);
  assert.match(xml(book, "xl/_rels/workbook.xml.rels"), /richData\/richValueRel.xml/);
});
