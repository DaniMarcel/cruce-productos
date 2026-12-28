import * as XLSX from "xlsx";
import { mergeFlavorCatalog, parseMasterWorkbook } from "@/lib/catalog/loader";
import { matchOrders } from "@/lib/matching/engine";

export function workbook(name, rows) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), name);
  return book;
}

export const seller = "SKU seller";
export const shop = "ShopSku Falabella";

export function historical(extra = []) {
  return parseMasterWorkbook(
    workbook("Productos", [
      ["Inventario de prueba"],
      ["SellerSku", "ShopSku", "Name", "Columna1", "Variation"],
      ["AB 01", "001", "Nombre antiguo", "Proteína", "Vainilla"],
      ["B", "002", "Creatina", "#N/A", "Limón"],
      ["C", "003", "Barra", "", "Chocolate"],
      ...extra,
    ]),
  );
}

export function flavors(rows) {
  return workbook("Sabores", [
    ["SellerSku", "ShopSku", "Nombre", "SABOR", "Origen", "Revisar", "Motivo"],
    ...rows,
  ]);
}

export function catalog() {
  return mergeFlavorCatalog(
    historical(),
    flavors([
      ["AB 01", "001", "Proteína", "Frutilla", "Manual", "No", ""],
      ["B", "002", "Creatina", "", "Manual", "No", ""],
      ["D", "004", "Batido", "Mango", "Manual", "No", ""],
    ]),
  );
}

export function match(rows, key = seller, master = catalog()) {
  const headers = [...new Set(rows.flatMap(Object.keys))];
  return matchOrders(master, { name: "Pedidos", headers, rows }, key, key);
}
