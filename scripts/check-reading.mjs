// 풀이 문장을 앱에 묶기 전에 완전히 같은 문장과 어려운 말이 새로 들어왔는지 본다.
import { readFileSync } from "node:fs";

const files = [
  "src/text.ts",
  "src/text-more.ts",
  "src/detail-text.ts",
  "src/work-text.ts",
  "src/compare-text.ts",
  "src/headline.ts",
  "src/greeting.ts",
  "src/mytype.ts",
  "src/screens/me.ts",
  "src/discovery-text.ts",
  "py/fortune_core/saju_fortune_text.py",
];
const seen = new Map();
const hard = ["루틴", "리스크", "기복", "컨디션", "유동성", "프로세스", "피드백", "변수"];
const hardFound = [];

for (const file of files) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(/["']([^"'\n]{12,})["']/g)) {
    const text = match[1].trim();
    if (!/[가-힣]/.test(text)) continue;
    const key = text.replace(/\s+/g, " ");
    const old = seen.get(key);
    if (old && old !== file) seen.set(key, "여러 곳");
    else if (!old) seen.set(key, file);
    for (const word of hard) if (text.includes(word) && !text.includes("쉬운 말")) hardFound.push(`${file}: ${word} → ${text}`);
  }
}

const duplicates = [...seen].filter(([text, where]) => where === "여러 곳" && text.length >= 24);
if (duplicates.length || hardFound.length) {
  if (duplicates.length) console.error("같은 풀이 문장이 여러 곳에 있습니다:\n" + duplicates.map(([text]) => `- ${text}`).join("\n"));
  if (hardFound.length) console.error("쉬운 말로 바꿀 표현이 있습니다:\n" + hardFound.map((text) => `- ${text}`).join("\n"));
  process.exit(1);
}
console.log(`풀이 문장 검사: ${seen.size}문장, 중복과 어려운 표현 없음`);
