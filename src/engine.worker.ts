/** 파이썬 계산을 화면과 분리해 실행한다. */
import { loadPyodide } from "pyodide";

let ready: Promise<(name: string, payload: string) => string> | null = null;

async function boot(base: string) {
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
