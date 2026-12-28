export const MASTER_KEYS = ["SKU seller", "ShopSku Falabella"];

export function createUniqueHeader(header: string, usedHeaders: Set<string>) {
  if (!usedHeaders.has(header)) {
    usedHeaders.add(header);
    return header;
  }

  const prefixed = `Maestro - ${header}`;
  let candidate = prefixed;
  let suffix = 2;
  while (usedHeaders.has(candidate)) {
    candidate = `${prefixed} (${suffix})`;
    suffix += 1;
  }
  usedHeaders.add(candidate);
  return candidate;
}

export function findOrderSkuHeaders(headers: string[]) {
  const likelyShopSku = headers.find((header) => /shop.?sku|sku.*falabella|falabella.*sku/i.test(header));
  const likelySellerSku = headers.find((header) => /seller.?sku|sku.*seller|sku.*vendedor/i.test(header));
  return { likelyShopSku, likelySellerSku };
}

export function suggestOrderKey(headers: string[], currentMasterKey: string) {
  const { likelyShopSku, likelySellerSku } = findOrderSkuHeaders(headers);
  const genericSku = headers.find((header) => /(^|\s|_)sku($|\s|_)/i.test(header));
  if (likelyShopSku) return { masterKey: "ShopSku Falabella", ordersKey: likelyShopSku };
  if (likelySellerSku) return { masterKey: "SKU seller", ordersKey: likelySellerSku };
  return { masterKey: currentMasterKey, ordersKey: genericSku ?? "" };
}
