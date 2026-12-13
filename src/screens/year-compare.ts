/** 두 해 나란히 비교 — 총점, 분야별 점수, 열두 달. */
import { chartFor, homeAreas } from "../chart";
import { band } from "../facts";
import { scoreRing } from "../graphics";
import { activeProfile, type Profile } from "../store";
import { softLevel } from "../text";
import { card, field, h, select, shareButton, speakButton, stopSpeaking } from "../ui";
import { yearBanner } from "../zodiac";

let picked: [number, number] | null = null;

async function load(profile: Profile, year: number) {
  const { year_un } = await chartFor(profile, year, 1);
  return {
    year,
    score: year_un.advanced.score,
    areas: homeAreas(year_un.areas).map((a) => ({
      label: a.label,
      score: year_un.advanced.areas.find((x) => x.key === a.key)?.score ?? year_un.advanced.score,
    })),
    months: year_un.months.map((m) => m.score),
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

function result(name: string, a: Year, b: Year): HTMLElement[] {
  const gap = Math.abs(a.score - b.score);
  const verdict = gap < 3 ? "두 해의 총점은 비슷해요." : `${a.score > b.score ? a.year : b.year}년이 ${gap}점 더 높아요.`;
  const better = (y: Year, other: Year) => y.areas.filter((x, i) => x.score - other.areas[i].score >= 3).map((x) => x.label).join(", ");
  const lines = [a, b].map((y, i) => [y.year, better(y, i ? a : b)] as const)
    .filter(([, list]) => list).map(([year, list]) => `${year}년이 나은 분야: ${list}`);
  const text = () => [
    `${name}님의 ${a.year}년과 ${b.year}년.`,
    verdict,
    ...[a, b].map((y) => `${y.year}년: ${y.score}점, ${softLevel(y.score)}. 힘이 실리는 달: ${y.best}.`),
    ...lines,
  ].join("\n");
  return [
    h("div", { class: "vs" }, ...[a, b].map((y) => h("section", { class: `card ${band(y.score)}` },
      yearBanner(y.year), h("h2", {}, `${y.year}년`), scoreRing(y.score), h("p", { class: "vs-level" }, softLevel(y.score))))),
    card("한눈에 보면", h("p", { class: "lead" }, verdict), ...lines.map((l) => h("p", {}, l)),
      ...[a, b].map((y) => h("p", {}, h("b", {}, `${y.year}년 힘이 실리는 달: `), y.best))),
    h("div", { class: "actions" }, speakButton(text), shareButton(text)),
    card("분야별 점수", table(a, b, a.areas.map((x, i) => [x.label, x.score, b.areas[i].score]))),
    card("달마다 점수", table(a, b, a.months.map((s, i) => [`${i + 1}월`, s, b.months[i]])),
      (a.year - b.year) % 5 === 0 ? h("p", { class: "note" }, "5년 차이 나는 해는 열두 달 점수가 같아요. 총점과 분야 점수로 견줘 보세요.") : null),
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
