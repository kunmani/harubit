// 카카오톡 카드 그림 public/share.png (800×400). 로고나 배경을 바꿨을 때만 실행. 설치된 Edge를 사용.
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const data = (file, type) => `data:${type};base64,${readFileSync(file).toString("base64")}`;
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 800, height: 400 } });
await page.setContent(`<style>
  body { margin: 0; width: 800px; height: 400px; display: flex; align-items: center; justify-content: center; gap: 44px; color: #fff;
    font-family: "Pretendard", "Malgun Gothic", sans-serif; text-shadow: 0 2px 14px #000c;
    background: linear-gradient(#050a1e99, #050a1ecc), url(${data("public/sky/evening-clear.webp", "image/webp")}) center 62% / cover; }
  img { width: 260px; height: 260px; border-radius: 50%; clip-path: circle(40%); transform: scale(1.22); }
  h1 { margin: 0; font-size: 74px; font-weight: 300; letter-spacing: .2em; }
  p { margin: 14px 0 0; font-size: 28px; }
</style><img src="${data("public/icon.svg", "image/svg+xml")}"><div><h1>하루빛</h1><p>당신의 하루를 밝혀 드려요</p></div>`);
await page.screenshot({ path: "public/share.png" });
await browser.close();
