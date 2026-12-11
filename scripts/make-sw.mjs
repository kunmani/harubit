// 빌드 결과 전체를 미리 저장하는 서비스워커 생성 → 한 번 열면 인터넷 없이도 동작.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const walk = (d) => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = walk("dist").filter((p) => !p.endsWith("sw.js"));
const hash = createHash("sha256");
for (const f of files) hash.update(readFileSync(f));
const urls = ["./", ...files.map((p) => "./" + relative("dist", p).replaceAll("\\", "/"))];

writeFileSync("dist/sw.js", `const CACHE = "harubit2-${hash.digest("hex").slice(0, 12)}";
const URLS = ${JSON.stringify(urls)};
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(URLS.map((u) => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k.startsWith("harubit2-") && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(e.request)));
});
`);
console.log(`sw.js: ${urls.length} files`);
