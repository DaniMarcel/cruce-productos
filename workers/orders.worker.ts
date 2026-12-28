import { createProcessor, type Job, type WorkerReply } from "@/lib/orders/processor";

function send(reply: WorkerReply) {
  self.postMessage(reply, { transfer: reply.type === "download" ? [reply.bytes] : [] });
}

let lastStage = "";
let lastUpdate = 0;
const processJob = createProcessor((progress) => {
  const now = performance.now();
  if (progress.stage === lastStage && progress.done !== progress.total && now - lastUpdate < 70) return;
  lastUpdate = now;
  lastStage = progress.stage;
  send({ type: "progress", progress });
});

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  try {
    send(await processJob(data));
  } catch (error) {
    send({
      type: "error",
      message: error instanceof Error ? error.message : "No se pudieron procesar los pedidos.",
    });
  }
};
