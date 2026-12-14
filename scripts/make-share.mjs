// 링크를 보낼 때 보이는 미리보기 그림 public/share-v3.png (800×400). 로고나 색을 바꿨을 때만 실행. 설치된 Edge를 사용.
// 카카오톡은 주소가 같은 그림을 오래 기억하므로, 모양을 크게 바꾸면 파일 이름의 번호도 올린다.
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 800, height: 400 } });
const D = "M0-50C4-14 10-6 38 0C10 6 4 14 0 50C-4 14-10 6-38 0C-10-6-4-14 0-50Z";
const star = (x, y, size) => `<svg style="left:${x - size / 2}px;top:${y - size / 2}px" width="${size}" height="${size}" viewBox="-50 -50 100 100"><path d="${D}" fill="#ffc35a"/><path d="M0 0V-50C4-14 10-6 38 0Z" fill="#ffb14e"/><path d="M0 0H-38C-10-6-4-14 0-50Z" fill="#ffeaa6"/><path d="M0 0V50C-4 14-10 6-38 0Z" fill="#ffc968"/><path d="M0 0H38C10 6 4 14 0 50Z" fill="#f98f4a"/><circle r="1.6" fill="#fff"/></svg>`;
await page.setContent(`<style>
  body { margin: 0; width: 800px; height: 400px; overflow: hidden; position: relative; color: #211d3a;
    font-family: "Pretendard", "Malgun Gothic", sans-serif; word-break: keep-all;
    background: linear-gradient(#a99bf5, #cdc0f8 30%, #ffdcd0 68%, #fff0e2); }
  div, svg { position: absolute; }
  .rays { left: -150px; top: -170px; width: 640px; height: 640px; border-radius: 50%; background: repeating-conic-gradient(#fff3 0 4deg, transparent 4deg 20deg);
    -webkit-mask: radial-gradient(closest-side, #000 10%, #0007 45%, transparent); }
  .halo { left: 0; top: 10px; width: 340px; height: 340px; background: radial-gradient(closest-side, #fff 8%, #fff0bec0 35%, transparent); }
  .ring { left: 22px; top: 130px; width: 296px; height: 92px; border: 2px solid #fffa; border-radius: 50%; rotate: -12deg; }
  .ground { left: -520px; top: 322px; width: 1400px; height: 1400px; border-radius: 50%; border-top: 3px solid #fff; background: linear-gradient(#ffd9a8, #e3d8ff 6%, #f4f1fd 14%); box-shadow: 0 -16px 44px #ffb44d88; }
  .text { left: 362px; top: 60px; }
  small { display: block; font-size: 27px; font-weight: 800; color: #5b3fe0; }
  h1 { margin: 10px 0 0; font-size: 60px; line-height: 1.28; letter-spacing: -.04em; }
  em { font-style: normal; color: #5b3fe0; }
  p { margin: 16px 0 0; font-size: 24px; color: #5f5d6e; font-weight: 600; }
</style><div class="rays"></div><div class="halo"></div><div class="ring"></div>${star(170, 180, 190)}${star(62, 232, 56)}${star(286, 100, 48)}<div class="ground"></div>
<div class="text"><small>내일빛</small><h1>미래의 <em>내</em>가<br>보낸 <em>빛</em></h1><p>사주 · 가족 운세 · 타로 · 꿈해몽</p></div>`);
await page.screenshot({ path: "public/share-v3.png" });
await browser.close();
