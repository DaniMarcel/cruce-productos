export type CatalogPhoto = { bytes: Uint8Array<ArrayBuffer>; extension: "jpeg" | "png" };
export type PhotoRef = CatalogPhoto | string;
export type ExcelRow = Record<string, string>;
export type ParsedSheet = { name: string; headers: string[]; rows: ExcelRow[] };
export type ParsedBook = { fileName: string; sheets: ParsedSheet[] };
export type SheetSummary = Pick<ParsedSheet, "name" | "headers"> & { rowCount: number };
export type BookSummary = { fileName: string; sheets: SheetSummary[] };
export type MatchSummary = Omit<Results, "exportRows" | "rowPhotos">;
export type CatalogFlavor = {
  flavor: string;
  source: string;
  review: string;
  reason: string;
  photo?: PhotoRef;
};
export type MasterFile = {
  fileName: string;
  products: ExcelRow[];
  flavorColumns: string[];
  flavorCatalog: string[];
  catalogFlavors: Map<ExcelRow, CatalogFlavor>;
};
export type FlavorColumn = { source: string; output: string };
export type MatchRow = {
  key: string;
  updatedName: string;
  flavors: ExcelRow;
  matched: boolean;
  photoSrc?: string;
};
export type DerivedColumns = { flavor: string; source: string; review: string };
export type Results = {
  exportRows: string[][];
  rowPhotos: (PhotoRef | undefined)[];
  preview: MatchRow[];
  flavorColumns: FlavorColumn[];
  derivedColumns: DerivedColumns;
  matched: number;
  unmatched: number;
  duplicates: number;
};
