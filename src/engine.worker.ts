/** 파이썬 계산을 화면과 분리해 실행한다. */
import { loadPyodide } from "pyodide";

let ready: Promise<(name: string, payload: string) => string> | null = null;

/** 계산 파일을 받는 만큼 화면에 알린다. 받는 방식은 그대로이고 지나가는 양만 센다. */
let watching = false;
function watchDownloads(): void {
  if (typeof TransformStream === "undefined") return; // 아주 오래된 휴대폰은 막대 없이 받는다.
  if (watching) return; // 준비에 실패해 다시 해도 한 번만 건다.
  watching = true;
  const total = Object.values(__ENGINE_SIZES__).reduce((a, b) => a + b, 0);
  const got: Record<string, number> = {};
  let last = 0;
  const report = () => {
    // 받기가 끝나도 펼치는 시간이 남아 있어 90%까지만 채운다.
    const value = Math.min(90, Math.floor(Object.values(got).reduce((a, b) => a + b, 0) / total * 90));
    if (value > last) self.postMessage({ progress: (last = value) });
  };
  const original = self.fetch.bind(self);
  self.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await original(input, init);
    const name = String(input instanceof Request ? input.url : input).split("/").pop() ?? "";
    if (!(name in __ENGINE_SIZES__) || !response.ok || !response.body) return response;
    got[name] = 0;
    const counted = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        got[name] = Math.min(__ENGINE_SIZES__[name], got[name] + chunk.byteLength);
        report();
        controller.enqueue(chunk);
      },
    }));
    return new Response(counted, { status: response.status, headers: response.headers });
  };
}

async function boot(base: string) {
  watchDownloads();
  const py = await loadPyodide({ indexURL: base + "pyodide/" });
  const get = async (path: string) => {
    const res = await fetch(base + path);
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res;
  };
  const [bundle, wheel] = await Promise.all([
    get("py.json").then((r) => r.json()),
    get("korean_saju.whl").then((r) => r.arrayBuffer()),
  ]);
  py.FS.mkdirTree("/app/fortune_core");
  py.unpackArchive(wheel, "wheel", { extractDir: "/app" });
  for (const [path, text] of Object.entries(bundle.files as Record<string, string>)) py.FS.writeFile(`/app/${path}`, text);
  py.runPython("import sys; sys.path.insert(0, '/app')");
  const bridge = py.pyimport("bridge");
  self.postMessage({ progress: 100 });
  return (name: string, payload: string) => bridge.call(name, payload) as string;
}

self.onmessage = async (e: MessageEvent) => {
  const { id, base, name, payload } = e.data;
  let call: Awaited<ReturnType<typeof boot>>;
  try {
    ready ??= boot(base);
    call = await ready;
  } catch (error) {
    console.error(error);
    ready = null;
    self.postMessage({ id, ok: false, error: "계산 준비에 실패했습니다. 잠시 뒤 다시 해 주세요." });
    return;
  }
  try {
    self.postMessage({ id, ...JSON.parse(call(name, JSON.stringify(payload))) });
  } catch (error) {
    // 계산 하나가 실패해도 준비해 둔 것은 그대로 쓴다.
    console.error(error);
    self.postMessage({ id, ok: false, error: "계산하지 못했습니다. 입력한 정보를 확인해 주세요." });
  }
};
