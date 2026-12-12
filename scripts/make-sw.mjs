// 빌드 결과 전체를 미리 저장하는 서비스워커 생성 → 한 번 열면 인터넷 없이도 동작.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const walk = (d) => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const all = walk("dist").filter((p) => !p.endsWith("sw.js"));
// 사진 인식 파일은 크기가 커서 처음 쓸 때만 받고, 내용이 바뀌기 전에는 앱을 새로 올려도 그대로 둔다.
const isVision = (p) => relative("dist", p).startsWith(`vision${sep}`);
const files = all.filter((p) => !isVision(p));
const digest = (list) => {
  const hash = createHash("sha256");
  for (const f of list) hash.update(readFileSync(f));
  return hash.digest("hex").slice(0, 12);
};
const urls = ["./", ...files.map((p) => "./" + relative("dist", p).replaceAll("\\", "/"))];

writeFileSync("dist/sw.js", `const CACHE = "harubit2-${digest(files)}";
const VISION = "harubit2-vision-${digest(all.filter(isVision))}";
const URLS = ${JSON.stringify(urls)};
const networkFirst = (e) => e.respondWith((async () => {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(e.request, { cache: "no-cache" });
    if (response.ok) {
      await cache.put(e.request, response.clone());
      return response;
    }
    return (await cache.match(e.request)) || (await cache.match("./")) || response;
  } catch {
    return (await cache.match(e.request)) || (await cache.match("./")) || Response.error();
  }
})());
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(URLS.map((u) => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k.startsWith("harubit2-") && k !== CACHE && k !== VISION).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (e.request.mode === "navigate") {
    networkFirst(e);
    return;
  }
  if (url.origin === location.origin && url.pathname.includes("/vision/")) {
    e.respondWith(caches.open(VISION).then(async (cache) => {
      const hit = await cache.match(e.request);
      if (hit) return hit;
      const response = await fetch(e.request);
      // 화면에 넘기기 전에 복사해야 저장할 수 있다.
      if (response.status === 200) e.waitUntil(cache.put(e.request, response.clone()).catch(() => {}));
      return response;
    }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(e.request)));
});
`);
console.log(`sw.js: ${urls.length} files`);
