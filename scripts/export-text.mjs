// 전문가 감수용으로 풀이 문장을 표(엑셀에서 열 수 있는 CSV)로 뽑는다. node scripts/export-text.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const files = [
  "src/headline.ts", "src/text.ts", "src/text-more.ts", "src/detail-text.ts", "src/work-text.ts", "src/compare-text.ts", "src/mytype.ts",
  "src/discovery-text.ts", "src/dream-data.ts", "py/fortune_core/saju_fortune_text.py",
];
const cell = (v) => `"${String(v).replaceAll('"', '""')}"`;
const seen = new Set();
const rows = [["파일", "줄", "문장", "감수 의견"]];
for (const file of files) {
  readFileSync(file, "utf8").split(/\r?\n/).forEach((line, i) => {
    if (/^\s*(\/\/|\/\*|\*|#)/.test(line)) return;
    for (const [, , text] of line.matchAll(/(["'`])((?:(?!\1).){8,})\1/g)) {
      if (!/[가-힣]/.test(text) || seen.has(text)) continue;
      seen.add(text);
      rows.push([file, i + 1, text, ""]);
    }
  });
}
mkdirSync("docs", { recursive: true });
// 맨 앞 표시(BOM)가 있어야 엑셀에서 한글이 깨지지 않는다.
writeFileSync("docs/풀이문구_감수용.csv", "\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n"), "utf8");
console.log(`감수용 문장 ${rows.length - 1}개 → docs/풀이문구_감수용.csv`);
