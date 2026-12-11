// 링크를 보낼 때 보이는 미리보기 그림 public/share-v2.png (800×400). 로고나 색을 바꿨을 때만 실행. 설치된 Edge를 사용.
// 카카오톡은 주소가 같은 그림을 오래 기억하므로, 모양을 크게 바꾸면 파일 이름의 번호도 올린다.
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const icon = `data:image/svg+xml;base64,${readFileSync("public/icon.svg").toString("base64")}`;
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 800, height: 400 } });
await page.setContent(`<style>
  body { margin: 0; width: 800px; height: 400px; display: flex; align-items: center; justify-content: center; gap: 52px; color: #1d1b26;
    font-family: "Pretendard", "Malgun Gothic", sans-serif; word-break: keep-all;
    background: radial-gradient(circle at 90% 0%, #ffd9c7 0, transparent 55%), radial-gradient(circle at 0% 80%, #ddd3ff 0, transparent 55%), #f7f5fc; }
  img { width: 220px; height: 220px; border-radius: 30%; box-shadow: 0 22px 50px #6a4cf055; }
  small { display: block; font-size: 30px; font-weight: 800; color: #5b3fe0; }
  h1 { margin: 8px 0 0; font-size: 58px; line-height: 1.28; letter-spacing: -.04em; }
  p { margin: 18px 0 0; font-size: 27px; color: #5f5d6e; font-weight: 600; }
</style><img src="${icon}"><div><small>하루빛</small><h1>오늘 하루,<br>미리 밝혀 드려요</h1><p>사주 · 가족 운세 · 타로 · 꿈해몽</p></div>`);
await page.screenshot({ path: "public/share-v2.png" });
await browser.close();
