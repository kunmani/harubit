import { GOOD_MIN, NEUTRAL_MIN } from "../grade";
import { chartFor, type Chart, type DayRow } from "../chart";
import { band, fact, monthDay } from "../facts";
import { icon } from "../icons";
import { luckyOf } from "../lucky";
import { BAND_COLOR, swatch } from "../paint";
import { state, type Profile } from "../store";
import { softLevel } from "../text";
import { button, card, h } from "../ui";

export type Lunar = { date: string; lunar_month: number; lunar_day: number; sonless: boolean; term: string | null; lunar_name: string | null };

export const advice = (text: string): HTMLElement => h("p", { class: "advice" }, icon("tip"), h("span", {}, text));
export const skyIcon = (score: number): SVGElement => icon(score >= GOOD_MIN ? "clear" : score >= NEUTRAL_MIN ? "cloud" : "rain");

/** 시간대별 운세(자세히) — 아홉 시진을 모두 보여준다. */
export function hoursCard(hours: Chart["hours"]): HTMLElement {
  const sorted = hours.filter((x) => x.start >= "07:30" && x.start < "19:00").sort((a, b) => b.score - a.score);
  const best = sorted[0] ?? hours[0];
  const low = sorted[sorted.length - 1] ?? hours[hours.length - 1];
  const range = (x: Chart["hours"][number]) => `${x.start}~${x.end}`;
  return card("시간대별 운세",
    h("p", { class: "best-time" }, best && low
      ? `낮에 가장 좋은 때는 ${range(best)}, 천천히 갈 때는 ${range(low)}예요.`
      : "시간대별 점수를 아직 계산하지 못했어요."),
    h("ul", { class: "hours" }, ...hours.map((x) => {
      const meter = h("span", { class: `meter ${band(x.score)}` }, h("i", {}));
      (meter.firstChild as HTMLElement).style.width = `${x.score}%`;
      return h("li", { class: x === best ? "top-hour" : "" },
        h("time", {}, range(x)), meter, h("span", { class: `points ${band(x.score)}` }, String(x.score)));
    })),
    h("p", { class: "note" }, "중요한 연락이나 약속은 낮 시간 중 점수가 높을 때 잡아 보세요."));
}

export function luckyCard(element: string): HTMLElement | null {
  const l = luckyOf(element);
  if (!l) return null;
  const dot = h("span", { class: "color-dot" }, swatch(l.swatch));
  const color = fact("행운의 색", l.color);
  color.prepend(dot);
  return card("나에게 힘이 되는 것",
    h("div", { class: "lucky" }, color, fact("행운의 숫자", l.numbers), fact("좋은 방향", l.direction), fact("좋은 음식", l.food)),
    advice(`${l.habit}도 좋아요.`));
}

/** 이번 주(월~일) — 날짜를 누르면 그날 한 줄이 바뀐다. 운세 탭의 「이번 주」와 같은 날들이다. */
export function weekCard(days: DayRow[], today: string): HTMLElement {
  const i = Math.max(0, days.findIndex((d) => d.date === today));
  const line = h("p", { class: "week-line" });
  line.setAttribute("aria-live", "polite");
  const picks: HTMLButtonElement[] = [];
  const select = (k: number) => {
    picks.forEach((b, n) => b.setAttribute("aria-pressed", String(n === k)));
    line.replaceChildren(h("b", {}, `${monthDay(days[k].date)} ${softLevel(days[k].score)} · `), days[k].summary);
  };
  days.forEach((d, k) => {
    const label = k === i - 1 ? "어제" : k === i ? "오늘" : k === i + 1 ? "내일" : d.weekday;
    const b = button("", () => select(k), `day ${band(d.score)}${k === i ? " today" : ""}`);
    const mark = h("span", { class: "points" }, String(d.score));
    mark.style.setProperty("--c", BAND_COLOR[band(d.score)]);
    b.append(h("small", {}, label), skyIcon(d.score), mark);
    picks.push(b);
  });
  select(i);
  return card("월요일부터 일요일까지", h("div", { class: "strip" }, ...picks), line);
}

/** 더 자세히 보기에서만: 오늘의 달력, 앞으로의 좋은 날, 가족 */
export async function extraCards(days: DayRow[], moons: Lunar[], i: number, me: Profile): Promise<HTMLElement[]> {
  const sonless = moons.slice(i + 1).find((m) => m.sonless);
  const nextGood = days.slice(i + 1).find((d) => d.score >= GOOD_MIN);
  const calendar = card("오늘의 달력", h("div", { class: "facts three" },
    fact("음력", `${moons[i].lunar_month}월 ${moons[i].lunar_day}일`),
    fact("손 없는 날", sonless ? monthDay(sonless.date) : "-"),
    fact("다음 좋은 날", nextGood ? monthDay(nextGood.date) : "-")));
  const best = days.slice(i, i + 31).sort((a, b) => b.score - a.score).slice(0, 3).sort((a, b) => a.date.localeCompare(b.date));
  const picks = card("앞으로 30일 좋은 날 3일", h("div", { class: "facts three" },
    ...best.map((d) => fact(`${d.weekday}요일`, monthDay(d.date), `${d.score}점`))));
  if (state.profiles.length < 2) return [calendar, picks];
  const family = (await Promise.all(state.profiles.map(async (p) => {
    try {
      return { p, score: (await chartFor(p)).today_un.advanced.score };
    } catch {
      return null;
    }
  }))).filter((x): x is { p: Profile; score: number } => !!x);
  if (family.length < 2) return [calendar, picks];
  const together = card("가족 한눈에", h("div", { class: "facts three" }, ...family.map(({ p, score }) => {
    const box = fact(p.name, `${score}점`, "", p.id === me.id);
    box.prepend(skyIcon(score));
    box.classList.add(band(score));
    box.append(h("em", {}, softLevel(score)));
    return box;
  })));
  return [calendar, picks, together];
}
