import type { ExcelRow } from "@/types";
import { cleanCell, normalizeHeader } from "@/lib/catalog/normalization";
const FLAVOR_SOURCE_HEADERS = new Set([
  "variation",
  "productdata model",
  "productdata sabor",
  "productdata saborvariant",
  "saborvariant",
]);
const NON_SPECIFIC_FLAVORS = new Set([
  "otro sabor",
  "mix de sabores",
  "endulzado con stevia",
  "mix de verduras",
]);

export function isFlavorHeader(value: unknown) {
  const header = normalizeHeader(value);
  return FLAVOR_SOURCE_HEADERS.has(header) || /(sabor|flavou?r|taste)/i.test(header);
}

export function isSpecificFlavor(value: unknown) {
  const flavor = normalizeHeader(value);
  return Boolean(flavor) && !NON_SPECIFIC_FLAVORS.has(flavor);
}

export function canonicalFlavor(value: unknown) {
  const flavor = normalizeHeader(value);
  const aliases: Record<string, string> = {
    fresa: "frutilla",
    strawberry: "frutilla",
    "neutro sin sabor": "sin sabor",
    "cookies cream": "cookies and cream",
    "cookie and cream": "cookies and cream",
    "cookies n cream": "cookies and cream",
  };
  return aliases[flavor] ?? flavor;
}

function getProductValue(product: ExcelRow, normalizedHeader: string) {
  const entry = Object.entries(product).find(([header]) => normalizeHeader(header) === normalizedHeader);
  return cleanCell(entry?.[1]);
}

function extractKnownFlavor(value: unknown, flavorCatalog: string[]) {
  const text = ` ${normalizeHeader(value)} `;
  if (!text.trim()) return "";
  return flavorCatalog.find((flavor) => text.includes(` ${normalizeHeader(flavor)} `)) ?? "";
}

export function resolveFlavor(product: ExcelRow, flavorCatalog: string[]) {
  const candidates = [
    { source: "SaborVariant", value: getProductValue(product, "saborvariant") },
    { source: "Variation", value: getProductValue(product, "variation") },
    { source: "ProductData.Sabor", value: getProductValue(product, "productdata sabor") },
    { source: "ProductData.SaborVariant", value: getProductValue(product, "productdata saborvariant") },
  ];
  const modelFlavor = extractKnownFlavor(getProductValue(product, "productdata model"), flavorCatalog);
  const nameFlavor = extractKnownFlavor(product.Producto, flavorCatalog);
  const lowConfidenceFlavor = candidates[2]?.value;
  const isLowConfidence = canonicalFlavor(lowConfidenceFlavor) === "sin sabor";
  const priority = [
    candidates[0],
    candidates[1],
    !isLowConfidence ? candidates[2] : null,
    candidates[3],
    modelFlavor ? { source: "ProductData.Model", value: modelFlavor } : null,
    nameFlavor ? { source: "Nombre final", value: nameFlavor } : null,
    isLowConfidence ? candidates[2] : null,
  ].filter((candidate): candidate is { source: string; value: string } =>
    Boolean(candidate && isSpecificFlavor(candidate.value)),
  );

  const selected = priority[0] ?? { source: "", value: "" };
  const comparisonValues = [
    ...candidates
      .filter((candidate) => isSpecificFlavor(candidate.value))
      .map((candidate) => candidate.value),
    modelFlavor,
    nameFlavor,
  ].filter(isSpecificFlavor);
  const distinctValues = new Set(comparisonValues.map(canonicalFlavor));
  const review = !selected.value
    ? "Sí: sin sabor identificado"
    : distinctValues.size > 1
      ? "Sí: valores distintos"
      : "No";

  return { flavor: selected.value, source: selected.source, review };
}
