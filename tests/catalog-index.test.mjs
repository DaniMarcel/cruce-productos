import test from "node:test";
import assert from "node:assert/strict";
import { catalog, match, seller, shop } from "./fixtures.mjs";
import { encodeCatalog, decodeCatalog, loadCatalog } from "@/lib/catalog/index";
import { resolvePhotos } from "@/lib/catalog/images";

const filename = "a".repeat(64) + ".jpeg";
const signal = () => new AbortController().signal;

test("El índice conserva ambos cruces, sabores vacíos y productos sin entrada curada", () => {
  const master = catalog();
  const index = encodeCatalog(master, () => assert.fail("No hay fotos en este maestro"));
  const restored = decodeCatalog(JSON.parse(JSON.stringify(index)));
  for (const key of [seller, shop]) {
    const rows = master.products.map((product) => ({ [key]: product[key] }));
    assert.deepEqual(match(rows, key, restored), match(rows, key, master));
  }
});

test("Al abrir solo pide el índice y al exportar reutiliza una foto para pedidos repetidos", async (t) => {
  const master = catalog();
  const first = master.products[0];
  const image = { extension: "jpeg", bytes: new Uint8Array([255, 216, 255, 217]) };
  master.catalogFlavors.get(first).photo = image;
  const index = encodeCatalog(master, () => filename);
  const paths = [];
  t.mock.method(globalThis, "fetch", async (path) => {
    paths.push(path);
    return path === "/catalog/products.json" ? Response.json(index) : new Response(image.bytes);
  });
  const restored = await loadCatalog();
  assert.deepEqual(paths, ["/catalog/products.json"]);
  const result = match([first, master.products[1], first], seller, restored);
  assert.equal(result.preview[0].photoSrc, "/catalog/images/" + filename);
  assert.equal(result.preview[1].photoSrc, undefined);
  const photos = await resolvePhotos(result.rowPhotos, signal());
  assert.deepEqual(paths, ["/catalog/products.json", "/catalog/images/" + filename]);
  assert.deepEqual(photos, [image, undefined, image]);
  assert.equal(photos[0], photos[2]);
});

test("No acepta referencias fuera del directorio de fotos", () => {
  const index = encodeCatalog(catalog(), () => filename);
  index.rows[0][1][4] = "../otra.jpeg";
  assert.throws(() => decodeCatalog(index), /Referencia de foto/);
});

test("Una foto inaccesible o inválida impide generar un archivo incompleto", async (t) => {
  const responses = [new Response(null, { status: 404 }), new Response("<html>")];
  t.mock.method(globalThis, "fetch", async () => responses.shift());
  await assert.rejects(resolvePhotos([filename], signal()), /descargar/);
  await assert.rejects(resolvePhotos([filename], signal()), /inválida/);
});

test("Cancelar el cruce antes de descargar no solicita imágenes", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => assert.fail());
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(resolvePhotos([filename], controller.signal), { name: "AbortError" });
  assert.equal(fetch.mock.callCount(), 0);
});
