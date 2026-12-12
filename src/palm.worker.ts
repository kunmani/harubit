/** 손금 모델 계산을 화면과 분리해 실행한다. 모델 파일이 없는 배포에서는 늘 null을 돌려준다. */

/** 모델이 받는 사진의 가로·세로 (scripts/shrink-palm-model.py) */
const SIZE = 384;
let ready: ReturnType<typeof load> | null = null;

async function load(base: string) {
  const asset = (path: string) => new URL(`vision/${path}`, base).href;
  const res = await fetch(asset("palm_lines.onnx"));
  if (!res.ok || res.headers.get("content-type")?.includes("text/html")) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  const ort = await import("onnxruntime-web/wasm");
  ort.env.wasm.wasmPaths = asset("ort/");
  ort.env.wasm.numThreads = 1;
  return { ort, session: await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] }) };
}

/** pixels는 SIZE×SIZE RGBA. 점마다 0 바탕 · 1 감정선 · 2 두뇌선 · 3 생명선 */
async function segment(model: NonNullable<Awaited<ReturnType<typeof load>>>, pixels: Uint8ClampedArray): Promise<Uint8Array> {
  const n = SIZE * SIZE;
  const input = new Float32Array(3 * n);
  const [mean, std] = [[0.485, 0.456, 0.406], [0.229, 0.224, 0.225]];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) input[c * n + i] = (pixels[i * 4 + c] / 255 - mean[c]) / std[c];
  const out = await model.session.run({ input: new model.ort.Tensor("float32", input, [1, 3, SIZE, SIZE]) });
  const logits = out.logits.data as Float32Array;
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let best = 0;
    for (let c = 1; c < 4; c++) if (logits[c * n + i] > logits[best * n + i]) best = c;
    mask[i] = best;
  }
  return mask;
}

/** pixels 없이 부르면 미리 받아 두기만 한다. */
self.onmessage = async (e: MessageEvent<{ id: number; base: string; pixels?: Uint8ClampedArray }>) => {
  const { id, base, pixels } = e.data;
  try {
    ready ??= load(base);
    const model = await ready;
    self.postMessage({ id, mask: model && pixels ? await segment(model, pixels) : null });
  } catch (error) {
    console.warn("손금 모델을 쓰지 못합니다", error);
    ready = null;
    self.postMessage({ id, mask: null });
  }
};
