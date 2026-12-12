type Job = { resolve: (v: any) => void; reject: (e: Error) => void };

let worker: Worker | null = null;
let seq = 0;
const waiting = new Map<number, Job>();

function start(): Worker {
  const w = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module" });
  w.onmessage = (e) => {
    const { id, ok, data, error } = e.data;
    const job = waiting.get(id);
    waiting.delete(id);
    if (ok) job?.resolve(data);
    else job?.reject(new Error(error));
  };
  w.onerror = () => {
    for (const job of waiting.values()) job.reject(new Error("계산을 시작하지 못했습니다. 앱을 다시 열어 주세요."));
    waiting.clear();
    worker = null;
  };
  return w;
}

export function call<T>(name: "chart" | "tarot" | "month" | "anniversaries" | "match" | "zodiac" | "seasons" | "validate_backup", payload: unknown): Promise<T> {
  worker ??= start();
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    worker!.postMessage({ id, name, payload, base: new URL("./", document.baseURI).href });
  });
}
