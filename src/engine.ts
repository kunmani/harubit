type Job = { resolve: (v: any) => void; reject: (e: Error) => void };

let worker: Worker | null = null;
let seq = 0;
const waiting = new Map<number, Job>();

let progress = 0;
const watchers = new Set<(value: number) => void>();

/** 계산 도구 준비가 얼마나 됐는지 (0~100) */
export const engineProgress = {
  get value() { return progress; },
  watch(fn: (value: number) => void): () => void {
    watchers.add(fn);
    return () => watchers.delete(fn);
  },
};

function start(): Worker {
  const w = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module" });
  w.onmessage = (e) => {
    if (typeof e.data.progress === "number") {
      progress = e.data.progress;
      watchers.forEach((fn) => fn(progress));
      return;
    }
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
    progress = 0;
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
