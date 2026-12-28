import { useEffect, useRef, useState } from "react";
import { useOrders } from "@/hooks/useOrders";
import { downloadOrders } from "@/lib/excel/exporter";
import type { Job, Progress, WorkerReply } from "@/lib/orders/processor";
import type { MasterFile, MatchSummary } from "@/types";

export function useMatching(master: MasterFile | null) {
  const [results, setResults] = useState<MatchSummary | null>(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const worker = useRef<Worker | null>(null);
  const file = useRef<File | null>(null);
  const active = useRef(false);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  // Terminar el hilo también interrumpe las operaciones síncronas de SheetJS.
  function cancel() {
    worker.current?.terminate();
    worker.current = null;
    active.current = false;
    setProgress(null);
  }
  const orders = useOrders(() => {
    if (active.current) cancel();
    setError("");
    setResults(null);
  });
  const { ordersBook, ordersSheet, sheetIndex, masterKey, ordersKey } = orders;
  const canMatch = Boolean(
    !progress && master?.products.length && ordersSheet?.rowCount && masterKey && ordersKey,
  );

  function run(job: Job) {
    if (active.current) return;
    active.current = true;
    setError("");
    setProgress({ stage: job.type === "export" ? "photos" : job.type });
    function fail(message: string) {
      cancel();
      setError(message);
    }
    try {
      const thread =
        worker.current ??
        new Worker(new URL("../workers/orders.worker.ts", import.meta.url), { type: "module" });
      worker.current = thread;
      const listeners = new AbortController();
      const { signal } = listeners;
      const onError = () => {
        listeners.abort();
        if (worker.current === thread) fail("Se interrumpió el procesamiento. Inténtalo de nuevo.");
      };
      thread.addEventListener("error", onError, { signal });
      thread.addEventListener("messageerror", onError, { signal });
      thread.addEventListener(
        "message",
        ({ data }: MessageEvent<WorkerReply>) => {
          if (worker.current !== thread || !active.current) return;
          if (data.type === "progress") {
            setProgress(data.progress);
            return;
          }
          listeners.abort();
          active.current = false;
          setProgress(null);
          switch (data.type) {
            case "error":
              fail(data.message);
              break;
            case "loaded":
              orders.setBook(data.book);
              break;
            case "matched":
              setResults(data.summary);
              requestAnimationFrame(() =>
                document.getElementById("resultado")?.scrollIntoView({ behavior: "smooth", block: "start" }),
              );
              break;
            case "download":
              try {
                if (ordersBook) downloadOrders(data.bytes, ordersBook.fileName);
              } catch {
                setError("No se pudo descargar el Excel. Inténtalo de nuevo.");
              }
              break;
          }
        },
        { signal },
      );
      thread.postMessage(job);
    } catch {
      fail("No se pudo iniciar el procesamiento local. Inténtalo de nuevo.");
    }
  }
  function loadOrders(input: File) {
    cancel();
    file.current = input;
    setResults(null);
    orders.setBook(null);
    run({ type: "read", file: input });
  }
  function match(exportAfterMatch: boolean) {
    if (!canMatch || !file.current || !master) return;
    run({ type: "match", file: file.current, master, sheetIndex, masterKey, ordersKey, exportAfterMatch });
  }
  function crossFiles() {
    if (!canMatch) return;
    setResults(null);
    match(false);
  }
  function download() {
    if (!results || !ordersBook || active.current) return;
    if (worker.current) run({ type: "export" });
    else match(true);
  }
  return {
    orders,
    loadOrders,
    results,
    canMatch,
    crossFiles,
    download,
    downloading: Boolean(results && progress),
    error,
    progress,
    cancel,
  };
}
