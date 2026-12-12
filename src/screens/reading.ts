import { chartFor, type Chart, type Period } from "../chart";
import { activeProfile, localDate, type Profile } from "../store";
import { band, fact, monthDay } from "../facts";
import { button, card, h, segmented, shareButton, speakButton, stopSpeaking } from "../ui";
import { barChart, chartNote } from "../graphics";
import { BAND_COLOR, swatch } from "../paint";
import { homeReading, softLevel } from "../text";
import { lifeGraphCard } from "./life-graph";
import { sajuView } from "./saju";
import { advice, areaCards, readingText, scoreHero, skyIcon, whyScore } from "./today";

export type ReadingTab = "week" | "month" | "year" | "life" | "saju";
type Tab = ReadingTab;
let tab: Tab = "week";

/** 다른 화면에서 원하는 기간으로 바로 간다. */
export function openReading(next: ReadingTab): void {
  tab = next;
  location.hash = "#reading";
}

function periodView(title: string, period: Period, extra: HTMLElement[] = []): HTMLElement[] {
  const { score, level } = period.advanced;
  const text = () => readingText(title, `${score}점, ${level}.`, period.areas);
  return [
    scoreHero(title, score, level),
    card("쉽게 풀면",
      h("p", { class: "lead" }, period.insight.tone_text),
      period.insight.branch_text ? h("p", {}, period.insight.branch_text) : null),
    h("div", { class: "actions" }, speakButton(text), shareButton(text)),
    ...extra,
    whyScore(period.advanced.factors, score),
    ...areaCards(period.areas, period.advanced.areas),
  ];
}

/** 이번 주: 한 줄 요약과 막대, 날마다 다른 설명 */
function weekView(c: Chart): HTMLElement[] {
  const days = c.week_un.days;
  // 지난 날은 추천하지 않는다.
  const ahead = days.filter((d) => d.date >= localDate());
  const sorted = [...(ahead.length ? ahead : days)].sort((a, b) => b.score - a.score);
  const [best, low] = [sorted[0], sorted[sorted.length - 1]];
  const day = (d: (typeof days)[number]) => (d.date === localDate() ? "오늘" : `${Number(d.date.slice(8))}일(${d.weekday})`);
  const summary = sorted.length > 1
    ? `남은 날 중에는 ${day(best)}이 ${best.score >= 54 ? "가장 밝고" : "그나마 낫고"}, ${day(low)}은 천천히 가면 좋아요.`
    : `이번 주의 마지막 날이에요. ${best.summary}.`;
  const columns = h("div", { class: "cols" }, ...days.map((d) => {
    const bar = h("u", { class: band(d.score) });
    bar.style.height = `${(d.score * 0.06).toFixed(2)}rem`;
    bar.append(swatch(BAND_COLOR[band(d.score)]));
    return h("span", {}, h("em", {}, String(d.score)), bar, h("i", {}, d.weekday));
  }));
  columns.setAttribute("aria-hidden", "true");
  const rows = days.map((d) => h("li", { class: `${band(d.score)}${d.date === localDate() ? " today" : ""}` },
    h("div", {}, h("b", {}, `${Number(d.date.slice(8))}일`), h("small", {}, d.weekday)),
    skyIcon(d.score),
    h("p", {}, d.summary, h("small", {}, softLevel(d.score))),
    h("span", { class: "points" }, String(d.score))));
  return [
    card("이번 주 흐름", h("p", { class: "lead" }, summary), columns),
    h("section", { class: "card" }, h("ul", { class: "weeklist" }, ...rows)),
  ];
}

function body(profile: Profile, c: Chart): HTMLElement[] {
  const who = `${profile.name}님`;
  if (tab === "week") {
    return weekView(c);
  }
  if (tab === "month") {
    const flow = h("div", {});
    void monthFlow(profile).then(
      (card) => flow.replaceChildren(card),
      (error: Error) => flow.replaceChildren(h("p", { class: "error" }, error.message)));
    return periodView(`${who}의 이번 달`, c.month_un, [flow]);
  }
  if (tab === "year") {
    const months = (list: number[]) => list.map((m) => `${m}월`).join(", ") || "없음";
    const { year, highlights } = c.year_un;
    return periodView(`${who}의 ${year}년`, c.year_un, [
      card("올해 열두 달",
        barChart(c.year_un.months.map((m) => ({
          label: String(m.month), value: m.score, current: m.month === new Date().getMonth() + 1 && year === new Date().getFullYear(),
          text: `${m.month}월 ${m.score}점 ${m.level}`,
          detail: ((r) => [r.summary, r.advice])(homeReading("overall", m.stem_shipsin.hangul, m.score, year + m.month)),
        }))),
        h("p", {}, `힘이 실리는 달: ${months(highlights.best_months)}`),
        h("p", {}, `조심할 달: ${months(highlights.caution_months)}`)),
    ]);
  }
  if (tab === "life") {
    const text = () => readingText(`${who}의 평생 운세`, c.life_un.intro, c.life_un.areas);
    return [
      lifeGraphCard(profile, c),
      card("타고난 성향", h("p", {}, c.life_un.intro)),
      h("div", { class: "actions" }, speakButton(text), shareButton(text)),
      ...areaCards(c.life_un.areas),
      card("10년마다 바뀌는 흐름", ...c.life_un.daewoon_story.map((s) =>
        h("details", {},
          h("summary", {}, `${s.age_label}부터`),
          h("p", {}, s.summary),
          advice(s.advice)))),
    ];
  }
  return sajuView(c);
}

/** 이번 달: 날마다의 점수와 가장 좋은 날·쉬어 갈 날 */
async function monthFlow(profile: Profile): Promise<HTMLElement> {
  const now = new Date();
  const month = now.getMonth() + 1;
  const days = (await chartFor(profile, now.getFullYear(), month)).month_calendar.days;
  const sorted = days.filter((d) => d.date >= localDate()).sort((a, b) => b.score - a.score);
  const spark = h("div", { class: "spark" }, ...days.map((d) => {
    const bar = h("i", { class: `${band(d.score)}${d.date === localDate() ? " today" : ""}`, title: `${monthDay(d.date)} ${d.score}점` });
    // 비율(%) 높이를 못 잡는 휴대폰이 있어 길이를 직접 준다.
    bar.style.height = `${(d.score * 0.06).toFixed(2)}rem`;
    bar.append(swatch(BAND_COLOR[band(d.score)]));
    return bar;
  }));
  spark.setAttribute("role", "img");
  spark.setAttribute("aria-label", `${month}월 날마다의 점수 흐름`);
  // 막대가 가늘어, 누른 자리에서 가장 가까운 날을 고르고 ◀▶로 하루씩 옮긴다.
  const note = chartNote("그래프를 누르면 그날 설명이 나와요.");
  let at = Math.max(0, days.findIndex((d) => d.date === localDate()));
  const pick = (i: number) => {
    at = Math.min(days.length - 1, Math.max(0, i));
    const d = days[at];
    [...spark.children].forEach((bar, k) => bar.classList.toggle("picked", k === at));
    note.show(`${monthDay(d.date)} (${d.weekday}) ${d.score}점 ${softLevel(d.score)}`, d.summary);
  };
  spark.onclick = (e) => {
    const box = spark.getBoundingClientRect();
    pick(Math.floor(((e.clientX - box.left) / box.width) * days.length));
  };
  const steps = h("div", { class: "month-nav" }, button("◀ 전날", () => pick(at - 1), "btn secondary"), button("다음 날 ▶", () => pick(at + 1), "btn secondary"));
  const [best, rest] = [sorted[0], sorted[sorted.length - 1]];
  const axis = h("div", { class: "spark-axis" }, h("span", {}, "1일"), h("span", {}, "15일"), h("span", {}, `${days.length}일`));
  const key = h("p", { class: "spark-key" }, "막대 색은 점수, 흰 테두리는 오늘이에요.");
  return card(`${month}월 점수 흐름`, spark, axis, key, note.box, steps, h("div", { class: "facts" },
    fact("앞으로 좋은 날", monthDay(best.date), `${best.score}점`),
    fact("쉬어 갈 날", monthDay(rest.date), `${rest.score}점`)));
}

export async function renderReading(): Promise<HTMLElement[]> {
  const profile = activeProfile()!;
  const chart = await chartFor(profile);
  const content = h("div", {});
  const draw = () => content.replaceChildren(...body(profile, chart), h("p", { class: "note" }, chart.disclaimer));
  draw();
  const picker = segmented<Tab>("기간", [["week", "주간"], ["month", "이번 달"], ["year", "올해"], ["life", "평생"], ["saju", "내 사주"]], tab, (v) => {
    tab = v;
    stopSpeaking();
    draw();
  });
  return [
    picker,
    h("div", { class: "reading-shortcuts" },
      button("좋은 날 보기", () => (location.hash = "#calendar"), "btn secondary")),
    content,
  ];
}
