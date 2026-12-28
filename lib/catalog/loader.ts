import * as XLSX from "xlsx";
import type { CatalogFlavor, ExcelRow } from "@/types";

import { normalizeKey, normalizeHeader, cleanCell, isValidFinalName } from "@/lib/catalog/normalization";
import { isFlavorHeader, isSpecificFlavor, canonicalFlavor } from "@/lib/catalog/flavors";
import { readCatalogPhotos } from "@/lib/excel/photos";

export function parseMasterWorkbook(workbook: XLSX.WorkBook) {
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: false });
  const headerIndex = matrix.findIndex((row) => {
    const headers = row.map(normalizeHeader);
    const hasSellerSku = headers.some((header) => ["sku seller", "seller sku", "sellersku"].includes(header));
    const hasProductName = headers.some((header) =>
      ["producto", "nombre producto", "name", "columna 1", "columna1"].includes(header),
    );
    return hasSellerSku && hasProductName;
  });
  if (headerIndex < 0) throw new Error("El maestro no contiene SellerSku y una columna de nombre válida.");

  const originalHeaders = matrix[headerIndex].map(
    (header, index) => cleanCell(header) || `Columna ${index + 1}`,
  );
  const headers = originalHeaders.map(normalizeHeader);
  const findColumn = (...aliases: string[]) => headers.findIndex((header) => aliases.includes(header));
  const sellerSkuIndex = findColumn("sku seller", "seller sku", "sellersku");
  const falabellaSkuIndex = findColumn(
    "shopsku falabella",
    "shop sku falabella",
    "sku falabella",
    "sku",
    "shopsku",
  );
  const productIndex = findColumn("producto", "nombre producto", "name");
  const finalNameIndex = findColumn("columna 1", "columna1");

  if (sellerSkuIndex < 0 || falabellaSkuIndex < 0 || (productIndex < 0 && finalNameIndex < 0)) {
    throw new Error("El maestro no contiene todas las columnas necesarias para el cruce.");
  }

  const flavorColumns = originalHeaders
    .map((header, index) => ({ header, index }))
    .filter(({ header }) => isFlavorHeader(header));

  const products = matrix
    .slice(headerIndex + 1)
    .filter((row) => row.some((cell) => cleanCell(cell)))
    .map((row) => {
      const currentName = productIndex >= 0 ? cleanCell(row[productIndex]) : "";
      const finalName = finalNameIndex >= 0 ? cleanCell(row[finalNameIndex]) : "";
      const product: ExcelRow = {
        "SKU seller": cleanCell(row[sellerSkuIndex]),
        "ShopSku Falabella": cleanCell(row[falabellaSkuIndex]),
        Producto: isValidFinalName(finalName) ? finalName : currentName,
      };
      flavorColumns.forEach(({ header, index }) => {
        product[header] = cleanCell(row[index]);
      });
      return product;
    })
    .filter((row) => row["SKU seller"] || row["ShopSku Falabella"] || row.Producto);

  const flavorCatalogMap = new Map<string, string>();
  products.forEach((product) => {
    flavorColumns.forEach(({ header }) => {
      const value = product[header];
      if (!isSpecificFlavor(value) || normalizeHeader(header) === "productdata model") return;
      const canonical = canonicalFlavor(value);
      if (!flavorCatalogMap.has(canonical)) flavorCatalogMap.set(canonical, value);
    });
  });
  const flavorCatalog = [...flavorCatalogMap.values()].sort(
    (left, right) => normalizeHeader(right).length - normalizeHeader(left).length,
  );

  return { products, flavorColumns: flavorColumns.map(({ header }) => header), flavorCatalog };
}

export function mergeFlavorCatalog(master: ReturnType<typeof parseMasterWorkbook>, workbook: XLSX.WorkBook) {
  const sheet = workbook.Sheets.Sabores;
  if (!sheet) throw new Error("El catálogo no contiene la hoja Sabores.");

  const [headers = [], ...rows] = XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });
  const required = ["SellerSku", "ShopSku", "Nombre", "SABOR", "Origen", "Revisar", "Motivo"];
  const indices = required.map((header) =>
    headers.findIndex((cell) => normalizeHeader(cell) === normalizeHeader(header)),
  );
  if (!rows.length || indices.some((index) => index < 0)) {
    throw new Error("Al catálogo de sabores le faltan datos o columnas obligatorias.");
  }
  const start = XLSX.utils.decode_range(sheet["!ref"] ?? "A1").s;
  const photoIndex = headers.findIndex((header) => normalizeHeader(header) === "foto");
  const photos = readCatalogPhotos(workbook, photoIndex < 0 ? -1 : start.c + photoIndex);

  const products = [...master.products];
  const catalogFlavors = new Map<ExcelRow, CatalogFlavor>();
  const sellerIndex = new Map<string, ExcelRow>();
  const shopIndex = new Map<string, ExcelRow>();
  for (const product of products) {
    const sellerKey = normalizeKey(product["SKU seller"]);
    const shopKey = normalizeKey(product["ShopSku Falabella"]);
    if ((sellerKey && sellerIndex.has(sellerKey)) || (shopKey && shopIndex.has(shopKey))) {
      throw new Error("El maestro histórico tiene SKU duplicados.");
    }
    if (sellerKey) sellerIndex.set(sellerKey, product);
    if (shopKey) shopIndex.set(shopKey, product);
  }

  const seenSeller = new Set<string>();
  const seenShop = new Set<string>();
  for (const [index, row] of rows.entries()) {
    const [seller, shop, name, flavor, source, review, reason] = indices.map((index) =>
      cleanCell(row[index]),
    );
    const sellerKey = normalizeKey(seller);
    const shopKey = normalizeKey(shop);
    if (
      !sellerKey ||
      !shopKey ||
      !isValidFinalName(name) ||
      seenSeller.has(sellerKey) ||
      seenShop.has(shopKey)
    ) {
      throw new Error("El catálogo contiene filas incompletas o SKU duplicados.");
    }
    seenSeller.add(sellerKey);
    seenShop.add(shopKey);

    let product = sellerIndex.get(sellerKey);
    const shopProduct = shopIndex.get(shopKey);
    if (product !== shopProduct) {
      throw new Error("Hay SKU que no coinciden entre el maestro histórico y el catálogo de sabores.");
    }
    if (!product) {
      product = { "SKU seller": seller, "ShopSku Falabella": shop, Producto: name };
      products.push(product);
    }
    catalogFlavors.set(product, { flavor, source, review, reason, photo: photos.get(start.r + index + 2) });
  }

  return { ...master, products, catalogFlavors };
}
