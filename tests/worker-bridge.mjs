// Adaptador de pruebas para ejecutar el mismo módulo en un hilo de Node sin navegador.
import { parentPort, workerData } from "node:worker_threads";

globalThis.self = globalThis;
globalThis.postMessage = (message, options) => parentPort.postMessage(message, options.transfer);
globalThis.fetch = async (path) => {
  if (workerData.pausePhotos) return new Promise(() => {});
  if (!/^\/catalog\/images\/[a-f0-9]{64}\.(png|jpeg)$/.test(path)) throw new Error("Ruta inesperada");
  return new Response(new Uint8Array([255, 216, 255, 217]));
};
await import("../workers/orders.worker.ts");
parentPort.on("message", (data) => self.onmessage({ data }));
