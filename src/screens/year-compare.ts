/** 두 해 나란히 비교 — 총점, 총운, 분야별 풀이, 열두 달. */
import { chartFor, homeAreas, type Area, type Factor } from "../chart";
import { yearFlow } from "../compare-text";
import { band } from "../facts";
import { scoreRing } from "../graphics";
import { icon, type IconName } from "../icons";
import { activeProfile, type Profile } from "../store";
import { FACTOR_NAMES, periodWord, softLevel } from "../text";
import { card, field, h, select, stopSpeaking, talkButtons } from "../ui";
import { yearBanner } from "../zodiac";
import { advice } from "./today-detail";

let picked: [number, number] | null = null;

async function load(profile: Profile, year: number) {
  const { year_un } = await chartFor(profile, year, 1);
  return {
    year,
    score: year_un.advanced.score,
    overall: year_un.areas.find((x) => x.key === "overall")!,
    areas: homeAreas(year_un.areas).map((x) => ({
      ...x,
      score: year_un.advanced.areas.find((y) => y.key === x.key)?.score ?? year_un.advanced.score,
    })),
    months: year_un.months.map((m) => m.score),
    bestMonths: year_un.highlights.best_months,
    slowMonths: year_un.highlights.caution_months,
    factors: year_un.advanced.factors,
    best: year_un.highlights.best_months.map((m) => `${m}월`).join(", ") || "없음",
  };
}
type Year = Awaited<ReturnType<typeof load>>;

/** 「건강 / 1월」처럼 줄 이름 옆에 두 해의 점수를 나란히 놓는다. */
function table(a: Year, b: Year, rows: [string, number, number][]): HTMLElement {
  const box = h("div", { class: "map" }, h("span", {}), h("b", { class: "map-name" }, `${a.year}년`), h("b", { class: "map-name" }, `${b.year}년`));
  box.style.setProperty("--people", "2");
  for (const [label, ...scores] of rows)
    box.append(h("span", { class: "map-month" }, label), ...scores.map((s) => h("span", { class: `map-cell ${band(s)}` }, String(s))));
  return box;
}

type Scored = Area & { score: number };

/** 「편안함 → 좋음」. 말이 같으면 한 번만 적는다. */
const shift = (from: number, to: number): string =>
  softLevel(from) === softLevel(to) ? softLevel(to) : `${softLevel(from)} → ${softLevel(to)}`;

/** 「66점 → 80점」 */
const points = (from: number, to: number): string => `${from}점 → ${to}점`;

/** 「14점 높음」처럼 뒤 해가 앞 해보다 얼마나 다른지 */
const gap = (diff: number): string => (diff === 0 ? "점수 같음" : `${Math.abs(diff)}점 ${diff > 0 ? "높음" : "낮음"}`);

/** 이보다 적은 점수 차이는 비슷한 것으로 본다. */
const SAME = 3;

const changeOf = (diff: number): [string, string] =>
  diff >= SAME ? ["good", "좋아져요"] : diff <= -SAME ? ["care", "주의가 필요해요"] : ["mid", "비슷해요"];

/** 첫 번째 해에서 두 번째 해로 갈 때의 결론 한 줄 */
function verdictOf(a: Year, b: Year): string {
  const diff = b.score - a.score;
  const head = `${b.year}년은 ${a.year}년`;
  if (Math.abs(diff) < SAME) return `${head}과 비슷한 흐름이에요.`;
  if (diff > 0) return `${head}보다 ${diff >= 10 ? "한결" : "조금 더"} 힘이 실리는 해예요.`;
  return `${head}보다 ${diff <= -10 ? "" : "조금 더 "}차분히 가야 하는 해예요.`;
}

/** 가장 좋아지는 분야, 가장 조심할 분야. 모두 낮아지면 덜 낮아지는 분야를 알려 준다. */
function highlights(a: Year, b: Year): [string, string][] {
  const rows = b.areas.map((y, i) => ({ label: y.label, from: a.areas[i].score, to: y.score, diff: y.score - a.areas[i].score }))
    .sort((x, y) => y.diff - x.diff);
  const up = rows.filter((r) => r.diff >= SAME);
  const down = rows.filter((r) => r.diff <= -SAME);
  const line = (r: (typeof rows)[number]) => `${r.label} ${points(r.from, r.to)} (${shift(r.from, r.to)})`;
  if (!up.length && !down.length) return [["분야별 흐름", "모든 분야가 비슷해요."]];
  const out: [string, string][] = [];
  if (up.length) out.push(["가장 좋아지는 분야", line(up[0])]);
  if (down.length) out.push(["가장 조심할 분야", line(down[down.length - 1])]);
  if (down.length === rows.length && down[0].diff > down[down.length - 1].diff)
    out.push(["비교적 덜 낮아지는 분야", line(down[0])]);
  return out;
}

/** 해마다 더하고 빼는 항목 가운데 크게 달라지는 것 */
function reasons(a: Year, b: Year): [string, string][] {
  const sum = (list: Factor[], label: string) => list.filter((f) => f.label === label).reduce((total, f) => total + f.impact, 0);
  const moved = [...new Set([...a.factors, ...b.factors].map((f) => f.label))]
    .filter((label) => !["기본 점수", "점수 범위", "충 상한"].includes(label))
    .map((label) => ({ name: FACTOR_NAMES[label] ?? label, diff: sum(b.factors, label) - sum(a.factors, label) }))
    .filter((f) => f.diff !== 0)
    .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
  const list = (items: typeof moved) => items.slice(0, 2).map((f) => f.name).join(", ");
  const up = list(moved.filter((f) => f.diff > 0));
  const down = list(moved.filter((f) => f.diff < 0));
  const out: [string, string][] = [];
  if (down) out.push(["힘이 덜 실리는 곳", down]);
  if (up) out.push(["힘이 보태지는 곳", up]);
  if (b.score < a.score) return out;
  return out.reverse();
}

/** 상반기와 하반기 가운데 언제 달라지는지 */
function halves(a: Year, b: Year): string {
  const mean = (months: number[], from: number) => months.slice(from, from + 6).reduce((total, s) => total + s, 0) / 6;
  const [first, second] = [0, 6].map((from) => mean(b.months, from) - mean(a.months, from));
  const word = (diff: number) => (diff >= 5 ? "더 좋아지" : diff <= -5 ? "더 차분해지" : "비슷하");
  return word(first) === word(second)
    ? `${b.year}년은 ${a.year}년과 견주어 상반기와 하반기 모두 ${word(first)}게 흘러가요.`
    : `${b.year}년은 ${a.year}년과 견주어 상반기(1~6월)는 ${word(first)}고, 하반기(7~12월)는 ${word(second)}게 흘러가요.`;
}

/** 지나간 달은 권하지 않는다. 남은 좋은 달이 없으면 있었던 흐름으로 적는다. */
function timing(b: Year): string {
  const today = new Date();
  const ahead = (months: number[]) => months
    .filter((m) => b.year > today.getFullYear() || (b.year === today.getFullYear() && m >= today.getMonth() + 1))
    .map((m) => `${m}월`).join(", ");
  const best = ahead(b.bestMonths);
  const slow = ahead(b.slowMonths);
  const calm = slow ? ` ${slow}에는 천천히 가는 것이 좋아요.` : "";
  return best ? `${b.year}년에 큰일은 ${best}에 잡아 보세요.${calm}` : `${b.year}년에는 ${b.best}에 힘이 실려요.${calm}`;
}

function reasonCard(a: Year, b: Year): HTMLElement {
  return card("무엇이 달라지나요",
    ...reasons(a, b).map(([title, value]) => h("p", {}, h("b", {}, `${title}: `), value)),
    h("p", {}, halves(a, b)),
    h("p", { class: "lead" }, timing(b)));
}

/** 두 해의 문장을 차례로. 같은 문장이면 「두 해 모두」로 한 번만 보여 준다. */
function pair(a: Year, b: Year, first: string, second: string): HTMLElement[] {
  if (first === second) return [h("p", {}, h("b", {}, "두 해 모두 "), first)];
  return [h("p", {}, h("b", {}, `${a.year}년 `), first), h("p", {}, h("b", {}, `${b.year}년 `), second)];
}

/** 조심할 말은 해와 상관없이 분야마다 고르는 문장이라 연도를 붙이지 않는다. */
const careful = (text: string): HTMLElement => h("p", { class: "careful" }, h("b", {}, "조심 "), text);

function advices(a: Year, b: Year, first: string, second: string): HTMLElement[] {
  const dated = (when: string, text: string) => [h("p", { class: "vs-year" }, when), advice(text)];
  return first === second ? dated("두 해 모두", first) : [...dated(`${a.year}년`, first), ...dated(`${b.year}년`, second)];
}

function overallCard(a: Year, b: Year): HTMLElement {
  const flow = yearFlow({ year: a.year, shipsin: a.overall.shipsin }, { year: b.year, shipsin: b.overall.shipsin });
  return card("총운 비교",
    flow ? h("p", { class: "lead" }, flow) : null,
    ...pair(a, b, a.overall.summary, b.overall.summary),
    careful(b.overall.caution),
    h("details", { class: "vs-more" },
      h("summary", {}, "해 볼 일 보기"),
      ...advices(a, b, a.overall.advice, b.overall.advice)));
}

function areaCard(a: Year, b: Year, from: Scored, to: Scored): HTMLElement {
  const [kind, label] = changeOf(to.score - from.score);
  return h("details", { class: `card area fold vs-area area-${to.key}` },
    h("summary", {},
      h("h2", {}, h("span", { class: "badge" }, icon(to.key as IconName)), to.label,
        h("span", { class: `area-score ${band(to.score)}` }, shift(from.score, to.score))),
      h("p", {}, h("span", { class: `tag ${kind}` }, label)),
      h("p", { class: "vs-points" }, h("b", {}, points(from.score, to.score)), ` · ${gap(to.score - from.score)}`),
      ...pair(a, b, from.summary, to.summary),
      ...(to.caution ? [careful(to.caution)] : [])),
    ...advices(a, b, from.advice, to.advice));
}

function result(name: string, a: Year, b: Year): HTMLElement[] {
  const verdict = verdictOf(a, b);
  const notable = highlights(a, b);
  const total = `${points(a.score, b.score)} · ${gap(b.score - a.score)}`;
  const text = () => [
    `${name}님의 ${a.year}년과 ${b.year}년.`,
    verdict,
    `총점: ${a.year}년 ${a.score}점, ${b.year}년 ${b.score}점, ${gap(b.score - a.score)}.`,
    ...notable.map(([title, value]) => `${title}: ${value}.`),
    yearFlow({ year: a.year, shipsin: a.overall.shipsin }, { year: b.year, shipsin: b.overall.shipsin }) ?? "",
    ...reasons(a, b).map(([title, value]) => `${title}: ${value}.`),
    halves(a, b),
    timing(b),
    ...[a, b].map((y) => `${y.year}년 총운: ${y.score}점, ${periodWord(y.score, "해")}. ${y.overall.summary} ${y.overall.advice} 힘이 실리는 달: ${y.best}.`),
    ...a.areas.map((from, i) => {
      const to = b.areas[i];
      return `${to.label}, ${changeOf(to.score - from.score)[1]}. ${[[a.year, from] as const, [b.year, to] as const]
        .map(([year, x]) => `${year}년 ${x.score}점, ${softLevel(x.score)}. ${x.summary} ${x.advice}`).join(" ")}`;
    }),
    `조심할 것은 ${b.overall.caution}.`,
  ].join("\n");
  return [
    h("div", { class: "vs" }, ...[a, b].map((y) => h("section", { class: `card ${band(y.score)}` },
      yearBanner(y.year), h("h2", {}, `${y.year}년`), scoreRing(y.score), h("p", { class: "vs-level" }, periodWord(y.score, "해"))))),
    card("한눈에 보면", h("p", { class: "lead" }, verdict),
      h("p", {}, h("b", {}, "총점: "), total),
      ...notable.map(([title, value]) => h("p", {}, h("b", {}, `${title}: `), value))),
    talkButtons(text),
    reasonCard(a, b),
    overallCard(a, b),
    ...a.areas.map((from, i) => areaCard(a, b, from, b.areas[i])),
    h("details", { class: "card" },
      h("summary", {}, "달마다 점수"),
      table(a, b, a.months.map((s, i) => [`${i + 1}월`, s, b.months[i]])),
      (a.year - b.year) % 5 === 0 ? h("p", { class: "note" }, "5년 차이 나는 해는 열두 달 점수가 같아요. 해 전체와 분야의 기운으로 견줘 보세요.") : null),
    h("p", { class: "note" }, "점수는 전통 규칙을 단순하게 옮긴 참고값입니다. 해는 입춘, 달은 절기를 기준으로 봅니다."),
  ];
}

/** from~to 사이에서 두 해를 고른다. 처음에는 올해와 내년. */
export function compareView(from: number, to: number): HTMLElement[] {
  const now = new Date().getFullYear();
  picked ??= [now, now + 1];
  const profile = activeProfile()!;
  const years = Array.from({ length: to - from + 1 }, (_, i): [string, string] => [String(from + i), `${from + i}년`]);
  const box = h("div", {});
  let turn = 0;
  const show = async () => {
    const mine = ++turn;
    const [a, b] = picked!;
    if (a === b) return box.replaceChildren(h("p", { class: "loading" }, "서로 다른 두 해를 골라 주세요."));
    box.replaceChildren(h("p", { class: "loading" }, "잠시만 기다려 주세요…"));
    try {
      const [left, right] = await Promise.all([load(profile, a), load(profile, b)]);
      if (mine === turn) box.replaceChildren(...result(profile.name, left, right));
    } catch (error) {
      if (mine === turn) box.replaceChildren(h("p", { class: "error" }, (error as Error).message));
    }
  };
  const chooser = (label: string, at: 0 | 1) => field(label, select(years, String(picked![at]), (v) => {
    picked![at] = Number(v);
    stopSpeaking();
    void show();
  }));
  void show();
  return [h("div", { class: "vs-pick" }, chooser("첫 번째 해", 0), chooser("두 번째 해", 1)), box];
}
