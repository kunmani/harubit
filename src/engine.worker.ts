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
  try {
    ready ??= boot(base);
    const call = await ready;
    self.postMessage({ id, ...JSON.parse(call(name, JSON.stringify(payload))) });
  } catch (error) {
    console.error(error);
    ready = null;
    self.postMessage({ id, ok: false, error: "계산 준비에 실패했습니다. 잠시 뒤 다시 해 주세요." });
  }
};
