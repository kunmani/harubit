// 카카오톡이 가져갈 미리보기 그림과 주소 표시 정보를 배포 전에 확인한다.
import { readFileSync } from "node:fs";

const image = readFileSync("public/share-v2.png");
if (image.toString("hex", 0, 8) !== "89504e470d0a1a0a") throw new Error("공유 그림은 PNG여야 합니다.");
const width = image.readUInt32BE(16);
const height = image.readUInt32BE(20);
if (width !== 800 || height !== 400) throw new Error(`공유 그림은 800×400이어야 합니다. 현재 ${width}×${height}`);

const html = readFileSync("index.html", "utf8");
for (const expected of [
  'property="og:image" content="https://kunmani.github.io/harubit/share-v2.png"',
  'property="og:image:width" content="800"',
  'property="og:image:height" content="400"',
  'property="og:title"',
  'property="og:description"',
]) {
  if (!html.includes(expected)) throw new Error(`카카오 미리보기 표시 정보가 없습니다: ${expected}`);
}
console.log(`공유 미리보기: ${width}×${height}, 표시 정보 정상`);
