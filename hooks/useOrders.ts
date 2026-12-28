import { useState } from "react";
import { suggestOrderKey } from "@/lib/matching/headers";
import type { BookSummary } from "@/types";

export function useOrders(resetResults: () => void) {
  const [ordersBook, setOrdersBook] = useState<BookSummary | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [masterKey, setMasterKey] = useState("ShopSku Falabella");
  const [ordersKey, setOrdersKey] = useState("");
  const ordersSheet = ordersBook?.sheets[sheetIndex];

  function selectSheet(book: BookSummary | null, index: number) {
    const suggested = suggestOrderKey(book?.sheets[index]?.headers ?? [], masterKey);
    setSheetIndex(index);
    setMasterKey(suggested.masterKey);
    setOrdersKey(suggested.ordersKey);
  }
  function setBook(book: BookSummary | null) {
    setOrdersBook(book);
    selectSheet(book, 0);
  }
  function selectOrdersSheet(index: number) {
    resetResults();
    selectSheet(ordersBook, index);
  }
  function changeMasterKey(value: string) {
    resetResults();
    setMasterKey(value);
  }
  function changeOrdersKey(value: string) {
    resetResults();
    setOrdersKey(value);
  }
  return {
    ordersBook,
    ordersSheet,
    sheetIndex,
    masterKey,
    ordersKey,
    setBook,
    selectOrdersSheet,
    changeMasterKey,
    changeOrdersKey,
  };
}
