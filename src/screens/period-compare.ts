/** 「이번 주」·「이번 달」의 앞뒤 한 칸 — 셋을 나란히 견주는 카드이면서 고르는 버튼이기도 하다. */
import { chartFor, homeAreas, type Chart, type DayRow, type Period } from "../chart";
import { band } from "../facts";
import { BAND_COLOR, swatch } from "../paint";
import type { Profile } from "../store";
import { softLevel } from "../text";
import { h, stopSpeaking } from "../ui";

export type Unit = "week" | "month";
/** -1은 지난, 0은 이번, 1은 다음 */
export type Span = -1 | 0 | 1;
const SPANS: Span[] = [-1, 0, 1];

export const spanName = (unit: Unit, at: Span): string =>
  unit === "week" ? ["지난주", "이번 주", "다음 주"][at + 1] : ["지난달", "이번 달", "다음 달"][at + 1];

/** 보려는 달의 1일 */
export function monthStart(at: Span): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + at, 1);
}

const monthChart = (profile: Profile, c: Chart, d: Date, at: number): Promise<Chart> =>
  at === 0 ? Promise.resolve(c) : chartFor(profile, d.getFullYear(), d.getMonth() + 1);

const dateKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** 보려는 주의 월~일. 지난주·다음 주는 달력에서 잘라 오며, 달이 걸치면 두 달을 함께 본다. */
export async function weekDays(profile: Profile, c: Chart, at: Span): Promise<DayRow[]> {
  if (at === 0) return c.week_un.days;
  const [y, m, d] = c.week_un.days[0].date.split("-").map(Number);
  const dates = Array.from({ length: 7 }, (_, i) => new Date(y, m - 1, d + 7 * at + i));
  const thisMonth = dateKey(new Date()).slice(0, 7);
  const months = await Promise.all([dates[0], dates[6]].map((day) =>
    monthChart(profile, c, day, dateKey(day).startsWith(thisMonth) ? 0 : at)));
  const all = new Map(months.flatMap((x) => x.month_calendar.days).map((day) => [day.date, day]));
  return dates.map((day) => all.get(dateKey(day))).filter((day): day is DayRow => !!day);
}

export const monthPeriod = async (profile: Profile, c: Chart, at: Span): Promise<Period> =>
  (await monthChart(profile, c, monthStart(at), at)).month_un;

type Summary = { when: string; score: number; days?: DayRow[]; period?: Period };

async function summarize(profile: Profile, c: Chart, unit: Unit, at: Span): Promise<Summary> {
  if (unit === "month") {
    const period = await monthPeriod(profile, c, at);
    return { when: `${monthStart(at).getMonth() + 1}월`, score: period.advanced.score, period };
  }
  const days = await weekDays(profile, c, at);
  if (!days.length) throw new Error(`${spanName(unit, at)} 흐름을 계산하지 못했어요. 앱을 다시 열어 주세요.`);
  const [first, last] = [days[0].date, days[days.length - 1].date].map((x) => x.split("-").slice(1).map(Number));
  const when = `${first[0]}/${first[1]}~${first[0] === last[0] ? "" : `${last[0]}/`}${last[1]}`;
  return { when, score: Math.round(days.reduce((sum, day) => sum + day.score, 0) / days.length), days };
}

/** 이보다 적은 점수 차이는 비슷한 것으로 본다. */
const SAME = 3;

/** 지난 것을 고르면 지난 ↔ 이번, 그 밖에는 이번 ↔ 다음을 견준다. */
function verdict(unit: Unit, at: Span, all: Summary[]): HTMLElement[] {
  const other: Span = at === -1 ? -1 : 1;
  const [name, now] = [spanName(unit, other), spanName(unit, 0)];
  const diff = all[other + 1].score - all[1].score;
  const head = `${name}${unit === "week" ? "는" : "은"} ${now}`;
  const same = Math.abs(diff) < SAME;
  let line = other === -1
    ? (same ? `${head}과 비슷한 흐름이었어요.` : diff > 0 ? `${head}보다 힘이 더 실렸어요.` : `${head}보다 차분했어요.`)
    : (same ? `${head}과 비슷한 흐름이에요.` : diff > 0 ? `${head}보다 힘이 더 실려요.` : `${head}보다 차분하게 가면 좋아요.`);
  // 「이번 주」는 모음으로 끝나 「와」를 쓴다.
  if (unit === "week") line = line.replace(`${now}과`, `${now}와`);
  const days = all[other + 1].days;
  if (days && other === 1) line += ` 그중 ${[...days].sort((a, b) => b.score - a.score)[0].weekday}요일이 가장 밝아요.`;
  const out = [h("p", { class: "lead" }, line)];
  if (unit === "week") return out;

  const [from, to] = other === -1 ? [all[0], all[1]] : [all[1], all[2]];
  const scoreOf = (s: Summary, key: string) => s.period!.advanced.areas.find((a) => a.key === key)?.score ?? s.period!.advanced.score;
  const moved = homeAreas(to.period!.areas)
    .map((a) => ({ label: a.label, from: scoreOf(from, a.key), to: scoreOf(to, a.key) }))
    .filter((a) => Math.abs(a.to - a.from) >= SAME);
  const title = `${spanName(unit, other === -1 ? -1 : 0)} → ${spanName(unit, other === -1 ? 0 : 1)} 분야별`;
  if (!moved.length) return [...out, h("p", {}, h("b", {}, `${title}: `), "모든 분야가 비슷해요.")];
  return [...out, h("p", { class: "span-title" }, title), h("ul", { class: "span-areas" }, ...moved.map((a) => {
    const up = a.to > a.from;
    const words = softLevel(a.from) === softLevel(a.to) ? softLevel(a.to) : `${softLevel(a.from)} → ${softLevel(a.to)}`;
    return h("li", { class: up ? "up" : "down" }, h("b", {}, a.label), h("span", {}, `${up ? "▲ 오름" : "▼ 내림"} · ${words}`));
  }))];
}

/** 비교 카드와 그 아래 내용. 칸을 누르면 아래가 그 주·달로 바뀐다. 따로 정하지 않으면 「이번」부터. */
export function spanBoard(profile: Profile, c: Chart, unit: Unit, view: (at: Span) => Promise<HTMLElement[]>, start: Span = 0): HTMLElement[] {
  let picked: Span = start;
  let all: Summary[] | null = null;
  const note = h("div", {});
  note.setAttribute("aria-live", "polite");
  const below = h("div", {});
  let turn = 0;
  const failed = (error: unknown) => h("p", { class: "error" }, (error as Error).message);

  const show = async () => {
    const mine = ++turn;
    below.replaceChildren(h("p", { class: "loading" }, "잠시만 기다려 주세요…"));
    try {
      const nodes = await view(picked);
      if (mine === turn) below.replaceChildren(...nodes);
    } catch (error) {
      if (mine === turn) below.replaceChildren(failed(error));
    }
  };

  const cells = SPANS.map((at) => h("button", {
    type: "button",
    class: "span-cell",
    onclick: () => {
      if (at === picked) return;
      picked = at;
      cells.forEach((cell, i) => cell.setAttribute("aria-pressed", String(SPANS[i] === picked)));
      if (all) note.replaceChildren(...verdict(unit, picked, all));
      stopSpeaking();
      void show();
    },
  }, h("b", {}, spanName(unit, at))));
  cells.forEach((cell, i) => cell.setAttribute("aria-pressed", String(SPANS[i] === picked)));
  const row = h("div", { class: "span-row" }, ...cells);
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", unit === "week" ? "볼 주 고르기" : "볼 달 고르기");

  void Promise.all(SPANS.map((at) => summarize(profile, c, unit, at))).then((list) => {
    all = list;
    list.forEach((s, i) => {
      const bar = h("u", {}, swatch(BAND_COLOR[band(s.score)]));
      bar.style.height = `${(s.score * 0.02).toFixed(2)}rem`;
      bar.setAttribute("aria-hidden", "true");
      cells[i].classList.add(band(s.score));
      cells[i].append(h("small", {}, s.when), h("i", {}, bar), h("span", { class: "span-score" }, h("strong", {}, String(s.score)), h("em", {}, softLevel(s.score))));
    });
    note.replaceChildren(...verdict(unit, picked, list));
  }).catch((error) => note.replaceChildren(failed(error)));

  void show();
  const box = h("section", { class: "card span-card" }, row, note,
      h("p", { class: "spark-key" }, unit === "week" ? "점수는 7일 평균이에요. 칸을 누르면 그 주를 볼 수 있어요." : "칸을 누르면 그 달을 볼 수 있어요."));
  return [box, below];
}
