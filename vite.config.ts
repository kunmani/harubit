import { defineConfig } from "vite";

const HOME = "https://kunmani.github.io/harubit/";
/** 주소를 옮길 때는 SITE_URL을 주고 빌드하면 미리보기 표시의 주소가 함께 바뀐다. */
const site = (process.env.SITE_URL || HOME).replace(/\/?$/, "/");

export default defineConfig({
  base: "./",
  worker: { format: "es" },
  optimizeDeps: { exclude: ["pyodide"] },
  plugins: [{ name: "site-url", transformIndexHtml: (html) => html.replaceAll(HOME, site) }],
});
