import type { WorkerRequest, WorkerResponse, XRayParams } from "@/lib/types";

let worker: Worker | null = null;

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("../workers/xrayWorker.ts", import.meta.url), { type: "module" });
  return worker;
}

export async function processXRay(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  params: XRayParams
): Promise<Uint8ClampedArray> {
  const w = getWorker();
  const id = crypto.randomUUID();

  const req: WorkerRequest = {
    id,
    width,
    height,
    rgba: rgba.buffer,
    params,
  };

  return await new Promise((resolve, reject) => {
    const onMessage = (ev: MessageEvent<WorkerResponse>) => {
      if (!ev.data || ev.data.id !== id) return;
      w.removeEventListener("message", onMessage);
      const out = new Uint8ClampedArray(ev.data.rgba);
      resolve(out);
    };
    const onError = (err: ErrorEvent) => {
      w.removeEventListener("message", onMessage);
      reject(err);
    };

    w.addEventListener("message", onMessage);
    w.addEventListener("error", onError, { once: true });

    // Transfer the buffer for performance
    w.postMessage(req, [req.rgba]);
  });
}
