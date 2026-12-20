import { NEUTRAL_MIN } from "../grade";
import { chartFor, type Chart, type DayRow, type Period } from "../chart";
import { activeProfile, localDate, save, state, type Profile } from "../store";
import { band, fact, monthDay } from "../facts";
import { icon, type IconName } from "../icons";
import { arrowButton, button, card, h, segmented, stopSpeaking, talkButtons } from "../ui";
import { chartNote } from "../graphics";
import { BAND_COLOR, COLOR_KEY, swatch } from "../paint";
import { periodWord, softLevel } from "../text";
import { lifeGraphCard } from "./life-graph";
import { reportYear, yearView } from "./newyear";
import { sajuView } from "./saju";
import { compareView } from "./year-compare";
import { monthPeriod, monthStart, spanBoard, spanName, weekDays, type Span, type SpanView } from "./period-compare";
import { areaCards, readingText, whyScore, periodHero } from "./today";
import { advice, skyIcon } from "./today-detail";

export type ReadingTab = "week" | "month" | "year" | "life" | "saju";
type Tab = ReadingTab;
let tab: Tab = "week";
/** 「이번 주」·「이번 달」을 열 때 먼저 보일 칸. 한 번 쓰면 「이번」으로 돌아간다. */
let openAt: Span = 0;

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
  const { score } = period.advanced;
  const word = periodWord(score, "달");
  const text = () => readingText(title, `${word}이에요.`, period.areas);
  return [
    periodHero(`${title} 전체`, score, word),
    card("쉽게 풀면",
      h("p", { class: "lead" }, period.insight.tone_text),
      period.insight.branch_text ? h("p", {}, period.insight.branch_text) : null),
    talkButtons(text),
    ...extra,
    whyScore(period.advanced.factors, score, word),
    ...areaCards(period.areas, period.advanced.areas, true, true),
  ];
}

/** 날짜 흐름을 보다가 바로 고르러 간다. 「주간」과 「이번 달」의 그래프 아래에 둔다. */
function goodDayButton(): HTMLElement {
  const b = button("", () => (location.hash = "#calendar"), "btn big day-link");
  b.append(h("b", {}, "좋은 날 고르기"), h("small", {}, "이사·약속·큰 결정 날짜 찾기"));
  return b;
}

/** 지난주·이번 주·다음 주: 한 줄 요약과 막대, 날마다 다른 설명 */
function weekView(days: DayRow[], who: string, at: Span): SpanView {
  const name = spanName("week", at);
  if (!days.length) throw new Error(`${name} 흐름을 계산하지 못했어요. 앱을 다시 열어 주세요.`);
  // 지난 날은 추천하지 않는다.
  const ahead = days.filter((d) => d.date >= localDate());
  const sorted = [...(ahead.length ? ahead : days)].sort((a, b) => b.score - a.score);
  const [best, low] = [sorted[0], sorted[sorted.length - 1]];
  const day = (d: (typeof days)[number]) => (d.date === localDate() ? "오늘" : `${Number(d.date.slice(8))}일(${d.weekday})`);
  const other = (d: DayRow) => `${Number(d.date.slice(8))}일(${d.weekday})`;
  const summary = at === -1
    ? `지난주에는 ${other(best)}이 가장 밝았고, ${other(low)}은 천천히 가는 날이었어요.`
    : at === 1
    ? `다음 주에는 ${other(best)}이 ${best.score >= NEUTRAL_MIN ? "가장 밝고" : "그나마 낫고"}, ${other(low)}은 천천히 가면 좋아요.`
    : sorted.length > 1
    ? `남은 날 중에는 ${day(best)}이 ${best.score >= NEUTRAL_MIN ? "가장 밝고" : "그나마 낫고"}, ${day(low)}은 천천히 가면 좋아요.`
    : `이번 주의 마지막 날이에요. ${best.summary}.`;
  const columns = h("div", { class: "cols" }, ...days.map((d) => {
    const bar = h("u", { class: band(d.score) });
    if (d.date === best.date) bar.classList.add("best");
    bar.style.height = `${(d.score * 0.06).toFixed(2)}rem`;
    bar.append(swatch(BAND_COLOR[band(d.score)]));
    const today = d.date === localDate();
    return h("span", { class: today ? "now" : "" }, h("em", {}, String(d.score)), bar, h("i", {}, today ? "오늘" : d.weekday));
  }));
  columns.setAttribute("aria-hidden", "true");
  const rows = days.map((d) => h("li", { class: `${band(d.score)}${d.date === localDate() ? " today" : ""}` },
    h("div", {}, h("b", {}, `${Number(d.date.slice(8))}일`), h("small", {}, d.date === localDate() ? "오늘" : d.weekday)),
    skyIcon(d.score),
    h("p", {}, d.summary, h("small", {}, softLevel(d.score))),
    h("span", { class: "points" }, String(d.score))));
  const text = () => [`${who}의 ${name} 운세`, summary,
    ...days.map((d) => `${Number(d.date.slice(8))}일(${d.weekday}) ${d.score}점, ${softLevel(d.score)}. ${d.summary}.`)].join("\n");
  // 다음 주의 좋은 요일은 비교 문장이 이미 말하고, 하루만 남은 날의 말은 오늘 화면과 같다.
  const guide = at === -1 || (at === 0 && sorted.length > 1);
  return {
    inCard: [columns, ...(guide ? [h("p", { class: "week-line" }, summary)] : [])],
    below: [
      ...(at === -1 ? [] : [goodDayButton()]),
      talkButtons(text),
      h("details", { class: "week-detail" },
        h("summary", { class: "btn big secondary" }, "7일 모두 보기"),
        h("section", { class: "card" }, h("ul", { class: "weeklist" }, ...rows))),
    ],
  };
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
    // 신년운세 시기에 그 해를 열어 보면 아래 메뉴의 점이 사라진다.
    if (picked === reportYear() && state.newYearSeen !== picked) {
      state.newYearSeen = picked;
      save();
    }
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
  const prev = arrowButton("prev", "이전 해", step(-1));
  const next = arrowButton("next", "다음 해", step(1));
  void show();
  return [h("div", { class: "month-nav arrows" }, prev, label, next), box];
}

function body(profile: Profile, c: Chart): HTMLElement[] {
  const who = `${profile.name}님`;
  const start = openAt;
  openAt = 0;
  if (tab === "week") {
    return spanBoard(profile, c, "week", async (at) => weekView(await weekDays(profile, c, at), who, at), start);
  }
  if (tab === "month") {
    return spanBoard(profile, c, "month", async (at) => {
      const nodes = periodView(`${who}의 ${spanName("month", at)}`,
        await monthPeriod(profile, c, at),
        [await monthFlow(profile, at), ...(at === -1 ? [] : [goodDayButton()])]);
      // 풀이 문장은 지금 말투라서, 지난달은 돌아보는 내용임을 먼저 알린다.
      if (at === -1) nodes.unshift(h("p", { class: "note" }, "지난달을 돌아보는 풀이예요. 그때의 흐름으로 읽어 주세요."));
      return { below: nodes };
    }, start);
  }
  if (tab === "year") return yearsView();
  if (tab === "life") {
    const text = () => readingText(`${who}의 평생 운세`, c.life_un.intro, c.life_un.areas);
    return [
      pageHead("평생 운세", "나이에 따라 오르내리는 운의 흐름"),
      lifeGraphCard(profile, c),
      card("타고난 성향", h("p", {}, c.life_un.intro)),
      talkButtons(text),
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
      neighborLink("타고난 바탕이 궁금하다면", "태어난 날로 보는 나", "내 사주", "saju"),
    ];
  }
  return [
    pageHead("내 사주 (만세력)", "태어난 날로 정해진 나의 바탕"),
    ...sajuView(c),
    neighborLink("나이에 따른 흐름이 궁금하다면", "10년마다 바뀌는 운", "평생 운세", "life"),
  ];
}

/** 화면 맨 위의 제목 한 줄과 짧은 부제 */
function pageHead(title: string, sub: string): HTMLElement {
  return h("div", { class: "page-head" }, h("h2", {}, title), h("p", {}, sub));
}

/** 화면 맨 끝에서 이웃 화면으로 바로 가는 줄 */
function neighborLink(lead: string, small: string, label: string, to: Tab): HTMLElement {
  const link = h("button", { type: "button", class: "neighbor-link", onclick: () => goTo?.(to) },
    h("span", {}, h("b", {}, lead), h("small", {}, small)),
    h("em", {}, `${label} ›`));
  return link;
}
let goTo: ((next: Tab) => void) | null = null;

/** 한 달을 달력 모양으로 한눈에. 칸마다 날짜·점수·색이 함께 보인다. */
async function monthFlow(profile: Profile, span: Span): Promise<HTMLElement> {
  const now = monthStart(span);
  const month = now.getMonth() + 1;
  const ended = span === -1;
  const days = (await chartFor(profile, now.getFullYear(), month)).month_calendar.days;
  const today = localDate();
  // 지난달은 돌아보기라 모든 날을, 그 밖에는 남은 날만 견준다.
  const counted = (d: DayRow) => ended || d.date >= today;
  const sorted = days.filter(counted).sort((a, b) => b.score - a.score);
  if (!sorted.length) throw new Error(`${spanName("month", span)} 날짜를 계산하지 못했어요. 앱을 다시 열어 주세요.`);
  const [best, rest] = [sorted[0], sorted[sorted.length - 1]];
  const lead = new Date(now.getFullYear(), now.getMonth(), 1).getDay();

  // 남은 날이 있는 주끼리 평균을 견줘 가장 밝은 주를 고른다.
  const weeks = new Map<number, typeof days>();
  days.forEach((d, i) => {
    if (!counted(d)) return;
    const key = Math.floor((lead + i) / 7);
    weeks.set(key, [...(weeks.get(key) ?? []), d]);
  });
  const rangeOf = (list: typeof days) => {
    const [first, last] = [Number(list[0].date.slice(8)), Number(list[list.length - 1].date.slice(8))];
    return first === last ? `${first}일` : `${first}~${last}일`;
  };
  const meanOf = (list: typeof days) => list.reduce((sum, d) => sum + d.score, 0) / list.length;
  const bestWeek = weeks.size > 1 ? [...weeks.values()].sort((a, b) => meanOf(b) - meanOf(a))[0] : null;
  const top = `${monthDay(best.date)}(${best.score}점)`;
  const summary = ended
    ? `지난달에는 ${top}이 가장 좋았` + (bestWeek ? `고, 가장 밝은 한 주는 ${rangeOf(bestWeek)}이었어요.` : "어요.")
    : `${span === 0 ? "남은 날 중에는" : "다음 달에는"} ${top}이 가장 좋`
      + (bestWeek ? `고, 가장 밝은 한 주는 ${rangeOf(bestWeek)}이에요.` : "아요.");
  const bestLabel = span === 0 ? "앞으로 가장 좋은 날" : ended ? "가장 좋았던 날" : "가장 좋은 날";

  const note = chartNote("날짜를 누르면 그날 설명이 나와요.");
  let at = Math.max(0, days.findIndex((d) => d.date === today));
  const cells: HTMLButtonElement[] = [];
  const pick = (i: number) => {
    at = Math.min(days.length - 1, Math.max(0, i));
    const d = days[at];
    cells.forEach((cell, k) => cell.setAttribute("aria-pressed", String(k === at)));
    note.show(`${monthDay(d.date)} (${d.weekday}) ${d.score}점 ${softLevel(d.score)}`, d.summary);
  };
  const grid = h("div", { class: "mgrid" }, ...["일", "월", "화", "수", "목", "금", "토"].map((w) => h("span", { class: "mweek" }, w)));
  for (let i = 0; i < lead; i++) grid.append(h("span", {}));
  days.forEach((d, i) => {
    const level = band(d.score);
    const past = span === 0 && d.date < today;
    const mark = h("i", { class: level }, swatch(BAND_COLOR[level]));
    const cell: HTMLButtonElement = h("button", {
      type: "button",
      class: `mcell ${level}${d.date === today ? " today" : ""}${d.date === best.date ? " best" : ""}${past ? " past" : ""}`,
      onclick: () => pick(i),
    }, h("small", {}, String(i + 1)), h("b", {}, String(d.score)), mark);
    cell.setAttribute("aria-label", `${monthDay(d.date)} ${d.score}점 ${softLevel(d.score)}${d.date === today ? ", 오늘" : ""}${d.date === best.date ? `, ${bestLabel}` : ""}`);
    cell.setAttribute("aria-pressed", String(i === at));
    cells.push(cell);
    grid.append(cell);
  });
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", `${month}월 날마다의 점수`);

  const legend = h("ul", { class: "map-legend" }, ...COLOR_KEY.map(([from, text]) => {
    const dot = h("i", {}, swatch(BAND_COLOR[band(from)]));
    dot.setAttribute("aria-hidden", "true");
    return h("li", {}, dot, text);
  }));
  const steps = h("div", { class: "month-nav" }, arrowButton("prev", "전날", () => pick(at - 1), true), arrowButton("next", "다음 날", () => pick(at + 1), true));
  const key = h("p", { class: "spark-key" }, `★은 ${bestLabel}${span === 0 ? ", 굵은 테두리는 오늘이에요. 지난 날은 바탕이 없어요." : "이에요."}`);
  pick(at);
  return card(`${month}월 점수 흐름`, h("p", { class: "week-line" }, summary), grid, legend, key, note.box, steps, h("div", { class: "facts" },
    fact(span === 0 ? "앞으로 좋은 날" : ended ? "좋았던 날" : "좋은 날", monthDay(best.date), `${best.score}점`),
    fact(ended ? "힘이 덜했던 날" : "쉬어 갈 날", monthDay(rest.date), `${rest.score}점`)));
}

/** 「지금 가장 좋은 때」 칩 세 개 — 이번 주(토·일에는 다음 주) 요일, 이번 달 날짜, 올해 달. 남은 날이 없으면 그 칩은 숨긴다. 누르면 그 칸으로 간다. */
function bestNow(c: Chart, profile: Profile, go: (next: Tab, at?: Span) => void): HTMLElement | null {
  const wrap = h("div", { class: "best-now" }, h("small", {}, "지금 가장 좋은 때"));
  const row = h("div", { class: "best-row" });
  wrap.append(row);
  const chip = (label: string, value: string, onGo: () => void) => {
    const b = button("", onGo, "best-chip");
    b.append(h("small", {}, label), h("b", {}, value));
    b.setAttribute("aria-label", `${label} 가장 좋은 때 ${value}`);
    return b;
  };
  // 토·일에는 이번 주가 거의 끝나 다음 주의 좋은 요일을 알려 준다.
  const weekend = [0, 6].includes(new Date().getDay());
  const day = weekend ? undefined : c.week_un.days.filter((d) => d.date >= localDate()).sort((a, b) => b.score - a.score)[0];
  let weekChip = day ? chip("이번 주", day.date === localDate() ? "오늘" : `${day.weekday}요일`, () => go("week")) : null;
  const thisYear = new Date().getFullYear();
  const month = new Date().getMonth() + 1;
  const nextMonth = c.year_un.highlights.best_months.filter((m) => m >= month).sort((a, b) => a - b)[0];
  const yearChip = nextMonth ? chip("올해", `${nextMonth}월`, () => {
    [year, comparing] = [thisYear, false];
    go("year");
  }) : null;
  let monthChip: HTMLElement | null = null;
  const draw = () => {
    const chips = [weekChip, monthChip, yearChip].filter((x): x is HTMLElement => !!x);
    row.replaceChildren(...chips);
    row.style.setProperty("--n", String(Math.max(1, chips.length)));
    wrap.toggleAttribute("data-empty", !chips.length);
  };
  draw();
  if (weekend) void weekDays(profile, c, 1).then((days) => {
    const top = [...days].sort((a, b) => b.score - a.score)[0];
    if (!top) return;
    weekChip = chip("다음 주", `${top.weekday}요일`, () => go("week", 1));
    draw();
  }).catch(() => {});
  void chartFor(profile, thisYear, month).then((mc) => {
    const left = mc.month_calendar.days.filter((d) => d.date >= localDate()).sort((a, b) => b.score - a.score)[0];
    if (!left) return;
    monthChip = chip("이번 달", left.date === localDate() ? "오늘" : `${Number(left.date.slice(8))}일`, () => go("month"));
    draw();
  }).catch(() => {});
  return wrap;
}

export async function renderReading(): Promise<HTMLElement[]> {
  const profile = activeProfile()!;
  const chart = await chartFor(profile);
  const content = h("div", { class: "reading-content" });
  // 연도별 화면은 안내 문구를 스스로 붙인다.
  let best: HTMLElement | null = null;
  const draw = () => {
    best?.toggleAttribute("hidden", tab === "life" || tab === "saju");
    content.replaceChildren(...body(profile, chart), ...(tab === "year" ? [] : [h("p", { class: "note" }, chart.disclaimer)]));
  };
  const buttons = new Map<Tab, HTMLButtonElement>();
  const go = (next: Tab, at: Span = 0) => {
    const changed = next !== tab;
    openAt = at;
    tab = next;
    for (const [id, b] of buttons) b.setAttribute("aria-pressed", String(id === tab));
    stopSpeaking();
    draw();
    if (changed) scrollTo({ top: 0 });
  };
  goTo = go;
  best = bestNow(chart, profile, go);
  draw();
  const entry = (id: Tab, mark: IconName, label: string) => {
    const b = button(label, () => go(id), "choice period-choice");
    b.prepend(icon(mark));
    b.setAttribute("aria-pressed", String(id === tab));
    buttons.set(id, b);
    return b;
  };
  const group = (caption: string, ...items: HTMLElement[]) => h("div", { class: "period-group" }, h("small", {}, caption), h("div", {}, ...items));
  const picker = h("nav", { class: "period-nav", ariaLabel: "운세 보는 방법" },
    group("기간별 내 운세", entry("week", "week", "이번 주"), entry("month", "month", "이번 달"), entry("year", "newyear", "연도별")),
    group("평생 풀이", entry("life", "graph", "평생"), entry("saju", "saju", "내 사주")));
  // 화면 맨 위에 붙었는지 지켜본다.
  new IntersectionObserver(([e]) => picker.classList.toggle("stuck", e.intersectionRatio < 1 && e.boundingClientRect.top <= 0),
    { rootMargin: "-1px 0px 0px 0px", threshold: 1 }).observe(picker);
  return [
    picker,
    ...(best ? [best] : []),
    content,
  ];
}
