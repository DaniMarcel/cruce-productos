import test from "node:test";
import assert from "node:assert/strict";
import { Worker } from "node:worker_threads";
import * as XLSX from "xlsx";
import { catalog, seller } from "./fixtures.mjs";

function session(t, pausePhotos = false) {
  const thread = new Worker(new URL("./worker-bridge.mjs", import.meta.url), { workerData: { pausePhotos } });
  t.after(() => thread.terminate());
  const progress = [];
  function run(job, stopAt) {
    return new Promise((resolve, reject) => {
      function receive(data) {
        if (data.type === "progress") {
          progress.push(data.progress);
          if (data.progress.stage !== stopAt) return;
        }
        thread.off("message", receive);
        thread.off("error", reject);
        resolve(data);
      }
      thread.once("error", reject);
      thread.on("message", receive);
      thread.postMessage(job);
    });
  }
  return { run, progress, thread };
}

function orderJob(count) {
  const file = new File([seller + "\n" + "AB 01\n".repeat(count)], "prueba.csv");
  const master = catalog();
  return {
    type: "match",
    file,
    master,
    masterKey: seller,
    ordersKey: seller,
    sheetIndex: 0,
    exportAfterMatch: false,
  };
}

test(
  "El worker procesa 5.000 filas y devuelve solo resúmenes y el Excel transferible",
  { timeout: 30000 },
  async (t) => {
    const { run, progress } = session(t);
    const job = orderJob(5000);
    const loaded = await run({ type: "read", file: job.file });
    assert.equal(loaded.type, "loaded");
    assert.equal(loaded.book.sheets[0].rowCount, 5000);
    assert.ok(!("rows" in loaded.book.sheets[0]));
    const result = await run(job);
    assert.equal(result.type, "matched");
    assert.equal(result.summary.matched, 5000);
    assert.equal(result.summary.preview.length, 8);
    assert.ok(!("exportRows" in result.summary));
    assert.ok(!("rowPhotos" in result.summary));
    assert.deepEqual(progress.at(-1), { stage: "match", done: 5000, total: 5000 });
    const exported = await run({ type: "export" });
    assert.equal(exported.type, "download");
    assert.ok(exported.bytes instanceof ArrayBuffer);
    const sheet = XLSX.read(exported.bytes, { type: "array" }).Sheets["Pedidos cruzados"];
    assert.equal(sheet["!ref"], "A1:H5001");
    assert.equal(sheet.G5001.v, "Frutilla");
    assert.equal(progress.at(-1).stage, "write");
  },
);

test(
  "Cancelar durante las fotos permite reintentar con el mismo archivo en un hilo nuevo",
  { timeout: 15000 },
  async (t) => {
    const job = orderJob(3);
    const entry = job.master.catalogFlavors.get(job.master.products[0]);
    entry.photo = "a".repeat(64) + ".jpeg";
    const first = session(t, true);
    await first.run(job);
    const pending = await first.run({ type: "export" }, "photos");
    assert.deepEqual(pending.progress, { stage: "photos", done: 0, total: 1 });
    await first.thread.terminate();
    const retry = session(t);
    const result = await retry.run({ ...job, exportAfterMatch: true });
    assert.equal(result.type, "download");
    assert.ok(retry.progress.some((p) => p.stage === "photos" && p.done === 1 && p.total === 1));
    const book = XLSX.read(result.bytes, { type: "array", bookFiles: true });
    assert.deepEqual(
      Object.keys(book.files).filter((name) => name.startsWith("xl/media/")),
      ["xl/media/image1.jpeg"],
    );
  },
);

test("El worker informa errores de lectura y evita exportar sin cruce", { timeout: 15000 }, async (t) => {
  const { run } = session(t);
  const result = await run({ type: "read", file: new File([], "vacio.csv") });
  assert.equal(result.type, "error");
  assert.match(result.message, /datos/);
  assert.equal((await run({ type: "export" })).type, "error");
});
