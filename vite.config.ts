import { statSync } from "node:fs";
import { defaultClientConditions, defineConfig } from "vite";

const HOME = "https://kunmani.github.io/harubit/";
/** 주소를 옮길 때는 SITE_URL을 주고 빌드하면 미리보기 표시의 주소가 함께 바뀐다. */
const site = (process.env.SITE_URL || HOME).replace(/\/?$/, "/");

const built = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
/** 처음에 받는 계산 파일들. prepare-assets가 public에 만든 뒤라 크기를 읽을 수 있다. */
const sizes = Object.fromEntries(["pyodide/pyodide.asm.wasm", "pyodide/python_stdlib.zip", "korean_saju.whl", "py.json"]
  .map((path) => [path.split("/").pop(), statSync(new URL(`public/${path}`, import.meta.url)).size]));

export default defineConfig({
  define: { __BUILT__: JSON.stringify(built), __ENGINE_SIZES__: JSON.stringify(sizes) },
  // 손금 모델 도구의 큰 파일은 묶음에 넣지 않고 vision/ort에서 쓸 때만 받는다.
  resolve: { conditions: ["onnxruntime-web-use-extern-wasm", ...defaultClientConditions] },
  base: "./",
  worker: { format: "es" },
  optimizeDeps: { exclude: ["pyodide"] },
  plugins: [{ name: "site-url", transformIndexHtml: (html) => html.replaceAll(HOME, site) }],
});
