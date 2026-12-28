import type { CatalogFlavor, CatalogPhoto, ExcelRow, MasterFile } from "@/types";

// Las columnas se guardan una sola vez. Cada fila conserva la distinción entre
// un sabor curado vacío y un producto sin entrada en la hoja Sabores.
type FlavorData = [flavor: string, source: string, review: string, reason: string, image: string | null];
type CatalogIndex = {
  version: 1;
  flavorColumns: string[];
  flavorCatalog: string[];
  rows: [values: string[], flavor: FlavorData | null][];
};

export function encodeCatalog(
  master: Omit<MasterFile, "fileName">,
  savePhoto: (photo: CatalogPhoto) => string,
): CatalogIndex {
  const { flavorColumns, flavorCatalog } = master;
  const fields = ["SKU seller", "ShopSku Falabella", "Producto", ...flavorColumns];
  return {
    version: 1,
    flavorColumns,
    flavorCatalog,
    rows: master.products.map((product) => {
      const entry = master.catalogFlavors.get(product);
      const photo = entry?.photo;
      if (typeof photo === "string") throw new Error("Se esperaba una foto incrustada en el maestro.");
      return [
        fields.map((key) => product[key] ?? ""),
        entry
          ? [entry.flavor, entry.source, entry.review, entry.reason, photo ? savePhoto(photo) : null]
          : null,
      ];
    }),
  };
}

export function decodeCatalog(index: CatalogIndex): MasterFile {
  if (index.version !== 1 || !index.rows?.length)
    throw new Error("El índice de productos está vacío o desactualizado.");
  const { flavorColumns, flavorCatalog } = index;
  const fields = ["SKU seller", "ShopSku Falabella", "Producto", ...flavorColumns];
  const catalogFlavors = new Map<ExcelRow, CatalogFlavor>();
  const products = index.rows.map(([values, entry]) => {
    const product = Object.fromEntries(fields.map((key, i) => [key, values[i]]));
    if (entry) {
      const [flavor, source, review, reason, image] = entry;
      if (image !== null && !/^[a-f0-9]{64}\.(jpeg|png)$/.test(image))
        throw new Error("Referencia de foto inválida.");
      catalogFlavors.set(product, { flavor, source, review, reason, photo: image ?? undefined });
    }
    return product;
  });
  return { fileName: "catalogo_sabores.xlsx", products, flavorColumns, flavorCatalog, catalogFlavors };
}

export async function loadCatalog(): Promise<MasterFile> {
  const response = await fetch("/catalog/products.json", { cache: "no-cache" });
  if (!response.ok) throw new Error("No se pudo cargar el índice de productos.");
  return decodeCatalog(await response.json());
}
