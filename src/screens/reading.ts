import { chartFor, type Chart, type Period } from "../chart";
import { activeProfile, localDate, type Profile } from "../store";
import { band, fact, monthDay } from "../facts";
import { button, card, h, segmented, shareButton, speakButton, stopSpeaking } from "../ui";
import { chartNote } from "../graphics";
import { BAND_COLOR, swatch } from "../paint";
import { softLevel } from "../text";
import { lifeGraphCard } from "./life-graph";
import { reportYear, yearView } from "./newyear";
import { sajuView } from "./saju";
import { compareView } from "./year-compare";
import { areaCards, readingText, scoreHero, whyScore } from "./today";
import { advice, skyIcon } from "./today-detail";

export type ReadingTab = "week" | "month" | "year" | "life" | "saju";
type Tab = ReadingTab;
let tab: Tab = "week";

/** 「연도별」에서 보고 있는 해. 고르기 전에는 가을부터 다음 해를 보여준다. */
let year: number | null = null;
const YEARS_BACK = 3;
const YEARS_AHEAD = 5;
let comparing = false;

/** 다른 화면에서 원하는 기간으로 바로 간다. */
export function openReading(next: ReadingTab, at?: number): void {
  tab = next;
  if (at !== undefined) [year, comparing] = [at, false];
  // 이미 운세 화면에 있으면 주소가 같아서 화면이 안 바뀌므로 다시 그린다.
  if (location.hash === "#reading") dispatchEvent(new Event("redraw"));
  else location.hash = "#reading";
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

/** 날짜 흐름을 보다가 바로 고르러 간다. 「주간」과 「이번 달」의 그래프 아래에 둔다. */
function goodDayButton(): HTMLElement {
  const b = button("", () => (location.hash = "#calendar"), "btn big secondary day-link");
  b.append(h("b", {}, "좋은 날 고르기"), h("small", {}, "이사·약속·큰 결정 날짜 찾기"));
  return b;
}

/** 이번 주: 한 줄 요약과 막대, 날마다 다른 설명 */
function weekView(c: Chart, who: string): HTMLElement[] {
  const days = c.week_un.days;
  if (!days.length) throw new Error("이번 주 흐름을 계산하지 못했어요. 앱을 다시 열어 주세요.");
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
    if (d.date === best.date) bar.classList.add("best");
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
  const text = () => [`${who}의 이번 주 운세`, summary,
    ...days.map((d) => `${Number(d.date.slice(8))}일(${d.weekday}) ${d.score}점, ${softLevel(d.score)}. ${d.summary}.`)].join("\n");
  return [
    card("이번 주 흐름", h("p", { class: "lead" }, summary), columns),
    goodDayButton(),
    h("div", { class: "actions" }, speakButton(text), shareButton(text)),
    h("section", { class: "card week-detail" }, h("ul", { class: "weeklist" }, ...rows)),
  ];
}

/** 연도별: 한 해씩 보거나 두 해를 나란히 견준다. */
function yearsView(): HTMLElement[] {
  const now = new Date().getFullYear();
  const body = h("div", {});
  const draw = () => body.replaceChildren(...(comparing ? compareView(now - YEARS_BACK, now + YEARS_AHEAD) : oneYear(now)));
  draw();
  return [segmented("보는 방법", [["one", "한 해씩"], ["two", "두 해 비교"]], comparing ? "two" : "one", (v) => {
    comparing = v === "two";
    stopSpeaking();
    draw();
  }), body];
}

/** ◀▶로 해를 넘긴다. */
function oneYear(now: number): HTMLElement[] {
  const box = h("div", {});
  const label = h("strong", {});
  label.setAttribute("aria-live", "polite");
  let turn = 0;
  const show = async () => {
    const mine = ++turn;
    const picked = (year ??= reportYear());
    label.textContent = `${picked}년${picked === now ? " (올해)" : ""}`;
    prev.disabled = picked <= now - YEARS_BACK;
    next.disabled = picked >= now + YEARS_AHEAD;
    box.replaceChildren(h("p", { class: "loading" }, "잠시만 기다려 주세요…"));
    try {
      const nodes = await yearView(picked);
      if (mine === turn) box.replaceChildren(...nodes);
    } catch (error) {
      if (mine === turn) box.replaceChildren(h("p", { class: "error" }, (error as Error).message));
    }
  };
  const step = (by: number) => () => {
    year = year! + by;
    stopSpeaking();
    void show();
  };
  const prev = button("◀ 이전 해", step(-1), "btn secondary");
  const next = button("다음 해 ▶", step(1), "btn secondary");
  void show();
  return [h("div", { class: "month-nav" }, prev, label, next), box];
}

function body(profile: Profile, c: Chart): HTMLElement[] {
  const who = `${profile.name}님`;
  if (tab === "week") {
    return weekView(c, who);
  }
  if (tab === "month") {
    const flow = h("div", {});
    void monthFlow(profile).then(
      (card) => flow.replaceChildren(card),
      (error: Error) => flow.replaceChildren(h("p", { class: "error" }, error.message)));
    return periodView(`${who}의 이번 달`, c.month_un, [flow, goodDayButton()]);
  }
  if (tab === "year") return yearsView();
  if (tab === "life") {
    const text = () => readingText(`${who}의 평생 운세`, c.life_un.intro, c.life_un.areas);
    return [
      lifeGraphCard(profile, c),
      card("타고난 성향", h("p", {}, c.life_un.intro)),
      h("div", { class: "actions" }, speakButton(text), shareButton(text)),
      ...areaCards(c.life_un.areas),
      card("10년마다 바뀌는 흐름", ...c.life_un.daewoon_story.map((s, i) => {
        const { age, score } = c.life_graph[i];
        const myAge = new Date().getFullYear() - Number(c.input.solar.slice(0, 4));
        const now = myAge >= age && myAge < age + 10;
        // 지금 지나는 시기는 펼쳐 둔다.
        return h("details", { open: now },
          h("summary", {}, `${s.age_label} · ${softLevel(score)}${now ? " (지금)" : ""}`),
          h("p", {}, s.summary),
          advice(s.advice));
      })),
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
  if (!sorted.length) throw new Error("이번 달 남은 날을 계산하지 못했어요. 앱을 다시 열어 주세요.");
  const pick = (i: number) => {
    at = Math.min(days.length - 1, Math.max(0, i));
    const d = days[at];
    [...spark.children].forEach((bar, k) => {
      bar.classList.toggle("picked", k === at);
      bar.setAttribute("aria-pressed", String(k === at));
    });
    note.show(`${monthDay(d.date)} (${d.weekday}) ${d.score}점 ${softLevel(d.score)}`, d.summary);
  };
  const spark = h("div", { class: "spark" }, ...days.map((d, index) => {
    const bar = h("i", { class: `${band(d.score)}${d.date === localDate() ? " today" : ""}`, title: `${monthDay(d.date)} ${d.score}점` });
    if (d.date === sorted[0].date) bar.classList.add("best");
    // 비율(%) 높이를 못 잡는 휴대폰이 있어 길이를 직접 준다.
    bar.style.height = `${(d.score * 0.06).toFixed(2)}rem`;
    bar.append(swatch(BAND_COLOR[band(d.score)]));
    bar.tabIndex = 0;
    bar.setAttribute("role", "button");
    bar.setAttribute("aria-label", `${monthDay(d.date)} ${d.score}점 ${softLevel(d.score)}${d.date === localDate() ? ", 오늘" : ""}`);
    bar.setAttribute("aria-pressed", "false");
    bar.onclick = () => pick(index);
    bar.onkeydown = (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      pick(index);
    };
    return bar;
  }));
  spark.setAttribute("role", "group");
  spark.setAttribute("aria-label", `${month}월 날마다의 점수 흐름`);
  // 막대가 가늘어, 누른 자리에서 가장 가까운 날을 고르고 ◀▶로 하루씩 옮긴다.
  const note = chartNote("그래프를 누르면 그날 설명이 나와요.");
  let at = Math.max(0, days.findIndex((d) => d.date === localDate()));
  const steps = h("div", { class: "month-nav" }, button("◀ 전날", () => pick(at - 1), "btn secondary"), button("다음 날 ▶", () => pick(at + 1), "btn secondary"));
  const [best, rest] = [sorted[0], sorted[sorted.length - 1]];
  const axis = h("div", { class: "spark-axis" }, h("span", {}, "1일"), h("span", {}, "15일"), h("span", {}, `${days.length}일`));
  const key = h("p", { class: "spark-key" }, "막대를 눌러 자세히 볼 수 있어요. 별표는 가장 좋은 날, 두 줄 테두리는 오늘이에요.");
  return card(`${month}월 점수 흐름`, spark, axis, key, note.box, steps, h("div", { class: "facts" },
    fact("앞으로 좋은 날", monthDay(best.date), `${best.score}점`),
    fact("쉬어 갈 날", monthDay(rest.date), `${rest.score}점`)));
}

export async function renderReading(): Promise<HTMLElement[]> {
  const profile = activeProfile()!;
  const chart = await chartFor(profile);
  const content = h("div", { class: "reading-content" });
  // 연도별 화면은 안내 문구를 스스로 붙인다.
  const draw = () => content.replaceChildren(...body(profile, chart), ...(tab === "year" ? [] : [h("p", { class: "note" }, chart.disclaimer)]));
  draw();
  const picker = segmented<Tab>("기간", [["week", "주간"], ["month", "이번 달"], ["year", "연도별"], ["life", "평생"], ["saju", "내 사주"]], tab, (v) => {
    tab = v;
    stopSpeaking();
    draw();
  });
  return [
    picker,
    content,
  ];
}
