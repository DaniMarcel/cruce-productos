import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as XLSX from "xlsx";
import { parseMasterWorkbook, mergeFlavorCatalog } from "@/lib/catalog/loader";
import { encodeCatalog } from "@/lib/catalog/index";

function workbook(name, bookFiles = false) {
  return XLSX.read(readFileSync(new URL("../data/" + name, import.meta.url)), { type: "buffer", bookFiles });
}

const master = mergeFlavorCatalog(
  parseMasterWorkbook(workbook("falabella-productos.xlsx")),
  workbook("catalogo_sabores.xlsx", true),
);
const output = fileURLToPath(new URL("../public/catalog/", import.meta.url));
const images = join(output, "images");
mkdirSync(images, { recursive: true });
const previous = new Set(readdirSync(images));
const used = new Set();
let written = 0;

function savePhoto({ bytes, extension }) {
  const digest = createHash("sha256").update(bytes).digest("hex");
  const name = digest + "." + extension;
  if (!used.has(name) && !previous.has(name)) {
    const path = join(images, name);
    writeFileSync(path + ".tmp", bytes);
    renameSync(path + ".tmp", path);
    written++;
  }
  used.add(name);
  return name;
}

const json = JSON.stringify(encodeCatalog(master, savePhoto));
const path = join(output, "products.json");
writeFileSync(path + ".tmp", json);
renameSync(path + ".tmp", path);
// Solo retirar imágenes generadas por este proceso una vez publicado el nuevo índice.
for (const name of previous) {
  if (/^[a-f0-9]{64}\.(jpeg|png)$/.test(name) && !used.has(name)) unlinkSync(join(images, name));
}
console.log(
  master.products.length +
    " productos, " +
    used.size +
    " fotos (" +
    written +
    " nuevas), " +
    Buffer.byteLength(json) +
    " bytes de índice.",
);
