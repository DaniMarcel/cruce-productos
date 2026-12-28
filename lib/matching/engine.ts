import type { MasterFile, ParsedSheet, Results, ExcelRow, DerivedColumns, MatchRow } from "@/types";

import { normalizeKey, normalizeHeader } from "@/lib/catalog/normalization";
import { resolveFlavor } from "@/lib/catalog/flavors";
import { photoPreviewSrc } from "@/lib/catalog/images";
import { createUniqueHeader, findOrderSkuHeaders } from "@/lib/matching/headers";

export function matchOrders(
  master: MasterFile,
  ordersSheet: ParsedSheet,
  masterKey: string,
  ordersKey: string,
  onProgress?: (done: number, total: number) => void,
): Results {
  const lookup = new Map<string, ExcelRow>();
  let duplicates = 0;
  master.products.forEach((product) => {
    const key = normalizeKey(product[masterKey]);
    if (!key) return;
    if (lookup.has(key)) duplicates += 1;
    else lookup.set(key, product);
  });

  const usedHeaders = new Set(ordersSheet.headers);
  usedHeaders.add("Nombre actualizado");
  const flavorColumns = master.flavorColumns.map((source) => ({
    source,
    output: createUniqueHeader(source, usedHeaders),
  }));
  const derivedColumns: DerivedColumns = {
    flavor: createUniqueHeader("Sabor consolidado", usedHeaders),
    source: createUniqueHeader("Fuente del sabor", usedHeaders),
    review: createUniqueHeader("Revisar sabor", usedHeaders),
  };

  let matched = 0;
  let unmatched = 0;
  const preview: MatchRow[] = [];
  const { likelySellerSku, likelyShopSku } = findOrderSkuHeaders(ordersSheet.headers);
  const sellerHeader = masterKey === "SKU seller" ? ordersKey : likelySellerSku;
  const shopHeader = masterKey === "ShopSku Falabella" ? ordersKey : likelyShopSku;
  const orderNumberHeader = ordersSheet.headers.find((header) =>
    [
      "n orden",
      "n de orden",
      "numero de orden",
      "numero orden",
      "n pedido",
      "n de pedido",
      "numero de pedido",
      "numero del pedido",
    ].includes(normalizeHeader(header)),
  );
  const customerNameHeader = ordersSheet.headers.find((header) =>
    ["nombre del cliente", "nombre de cliente", "nombre cliente"].includes(normalizeHeader(header)),
  );
  const customerDocumentHeader = ordersSheet.headers.find((header) =>
    [
      "n documento del cliente",
      "n de documento del cliente",
      "numero documento del cliente",
      "numero de documento del cliente",
    ].includes(normalizeHeader(header)),
  );
  const exportRows = [
    [
      "N° orden",
      "Nombre del cliente",
      "N° Documento del cliente",
      "SKU del vendedor",
      "SKU de Falabella",
      "Nombre actualizado",
      "Sabor consolidado",
    ],
  ];
  const rowPhotos: Results["rowPhotos"] = [];
  for (const row of ordersSheet.rows) {
    const displayedKey = row[ordersKey] ?? "";
    const key = normalizeKey(displayedKey);
    const found = Boolean(key) && lookup.has(key);
    const product = found ? lookup.get(key) : undefined;
    const updatedName = product?.Producto ?? "";
    const flavors = Object.fromEntries(
      flavorColumns.map(({ source, output }) => [output, product?.[source] ?? ""]),
    );
    // A blank in the curated catalog is intentional; only SKUs absent from it use the old rules.
    const curated = product ? master.catalogFlavors.get(product) : undefined;
    const resolved =
      curated ??
      (product
        ? resolveFlavor(product, master.flavorCatalog)
        : { flavor: "", source: "", review: "Sí: sin coincidencia" });
    flavors[derivedColumns.flavor] = resolved.flavor;
    flavors[derivedColumns.source] = resolved.source;
    flavors[derivedColumns.review] = resolved.review;
    if (found) matched += 1;
    else unmatched += 1;
    if (preview.length < 8)
      preview.push({
        key: displayedKey,
        updatedName,
        flavors,
        matched: found,
        photoSrc: photoPreviewSrc(curated?.photo),
      });
    const sellerSku = (sellerHeader ? row[sellerHeader] : "") || product?.["SKU seller"] || "";
    const shopSku = (shopHeader ? row[shopHeader] : "") || product?.["ShopSku Falabella"] || "";
    const orderNumber = orderNumberHeader ? (row[orderNumberHeader] ?? "") : "";
    const customerName = customerNameHeader ? (row[customerNameHeader] ?? "") : "";
    const customerDocument = customerDocumentHeader ? (row[customerDocumentHeader] ?? "") : "";
    exportRows.push([
      orderNumber,
      customerName,
      customerDocument,
      sellerSku,
      shopSku,
      updatedName,
      resolved.flavor,
    ]);
    rowPhotos.push(curated?.photo);
    if (rowPhotos.length % 250 === 0 || rowPhotos.length === ordersSheet.rows.length)
      onProgress?.(rowPhotos.length, ordersSheet.rows.length);
  }
  return { exportRows, rowPhotos, preview, flavorColumns, derivedColumns, matched, unmatched, duplicates };
}
