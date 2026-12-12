// 앱에 실을 파일 준비: Pyodide 런타임 복사 + 파이썬 소스를 py.json 하나로 묶기.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

mkdirSync("public/pyodide", { recursive: true });
mkdirSync("public/vision/wasm", { recursive: true });
for (const f of readdirSync("node_modules/@mediapipe/tasks-vision/wasm")) {
  copyFileSync(join("node_modules/@mediapipe/tasks-vision/wasm", f), join("public/vision/wasm", f));
}
// 손금 모델을 돌리는 도구. 모델 파일(public/vision/palm_lines.onnx)이 있을 때만 앱이 받는다.
mkdirSync("public/vision/ort", { recursive: true });
for (const f of ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
  copyFileSync(join("node_modules/onnxruntime-web/dist", f), join("public/vision/ort", f));
}
for (const f of ["pyodide.asm.mjs", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]) {
  const src = join("node_modules/pyodide", f);
  if (existsSync(src)) copyFileSync(src, join("public/pyodide", f));
}

const files = Object.fromEntries(["bridge.py", "extras.py"].map((f) => [f, readFileSync(join("py", f), "utf8")]));
for (const f of readdirSync("py/fortune_core")) {
  if (f.endsWith(".py")) files[`fortune_core/${f}`] = readFileSync(join("py/fortune_core", f), "utf8");
}
writeFileSync("public/py.json", JSON.stringify({ files }));
const wheel = readdirSync("vendor").find((f) => f.endsWith(".whl"));
copyFileSync(join("vendor", wheel), "public/korean_saju.whl");
