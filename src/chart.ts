import { call } from "./engine";
import { headline } from "./headline";
import { decadeReading, homeReading, softLevel } from "./text";
import { localDate, state, type Profile } from "./store";

export type Area = { key: string; label: string; shipsin: string; summary: string; advice: string; caution: string };
export type Factor = { label: string; impact: number };
export type Insight = {
  tone: "good" | "neutral" | "caution";
  tone_label: string;
  tone_text: string;
  branch_relation: "chung" | "hap" | null;
  branch_text: string | null;
};
export type Period = {
  areas: Area[];
  insight: Insight;
  advanced: { score: number; level: string; factors: Factor[]; areas: { key: string; score: number }[] };
};
type Rating = { grade: string; tone_label: string; score: number };
export type DayRow = Rating & { date: string; weekday: string; summary: string; shipsin: string; purposes: Record<string, Rating> };
export type Chart = {
  disclaimer: string;
  turns: Record<string, number>;
  /** 내 사주에 필요한 기운(오행) */
  yong: string;
  hours: { name: string; start: string; end: string; score: number }[];
  life_graph: { age: number; score: number; shipsin: string }[];
  input: { solar: string; lunar: string; term_notice: string | null };
  pillars: Record<"year" | "month" | "day" | "hour", { hangul: string; hanja: string } | null>;
  today_un: Period & { date: string };
  week_un: { days: DayRow[] };
  month_un: Period;
  year_un: Period & { year: number; months: { month: number; score: number; level: string; stem_shipsin: { hangul: string } }[]; highlights: { best_months: number[]; caution_months: number[] } };
  life_un: { intro: string; areas: Area[]; daewoon_story: { age_label: string; shipsin: string; summary: string; advice: string }[] };
  month_calendar: { days: DayRow[] };
  readings: { ilgan: string; pillar_notes: { title: string; meaning: string; items: { label: string; term: string; text: string }[] }[] };
  sinsal: SinsalRow[];
  sinsal_unchecked: string[];
  sinsal_now: Record<"year" | "month", { label: string; items: SinsalNow[] }>;
  relations: RelationRow[];
  sinsal_dict: { hangul: string; hanja: string; tone: "help" | "both" | "care"; nick: string; desc: string }[];
  hapchung: Record<"hap" | "chung_hyung", { kind: { hangul: string }; members: string }[]>;
  ohaeng_balance: { items: { element: string; count: number }[]; tips: string[] };
};

/** 엔진 결과의 직장 말투와 센 표현을 생활 말투로 바꾼다. 점수 계산은 그대로다. */
function homely(chart: Chart): Chart {
  // 날짜가 하루 지날 때마다 1씩 늘어 문장이 돌아간다.
  const seed = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  for (const period of [chart.today_un, chart.month_un, chart.year_un]) {
    period.advanced.level = softLevel(period.advanced.score);
    for (const area of period.areas) {
      const score = period.advanced.areas.find((a) => a.key === area.key)?.score ?? period.advanced.score;
      Object.assign(area, homeReading(area.key, area.shipsin, score, seed, period === chart.today_un ? chart.turns[area.key] : seed));
      if (area.key === "work") area.label = "일";
    }
  }
  for (const area of chart.life_un.areas) Object.assign(area, homeReading(area.key, area.shipsin, null, seed), area.key === "work" ? { label: "일" } : {});
  // 「10년마다 바뀌는 흐름」은 인생 그래프와 같은 시기·같은 기운으로 풀이한다.
  chart.life_un.daewoon_story = chart.life_graph.map((d) => ({ age_label: `${d.age}~${d.age + 9}세`, shipsin: d.shipsin, ...decadeReading(d.shipsin) }));
  for (const day of [...chart.week_un.days, ...chart.month_calendar.days]) {
    // 어느 화면에서든 같은 날은 오늘 화면의 제목과 같은 한 줄을 쓴다.
    day.summary = headline(day.shipsin, day.score, day.date).title;
    for (const rating of [day, ...Object.values(day.purposes ?? {})]) {
      rating.tone_label = softLevel(rating.score);
    }
  }
  // 엔진 문장 앞의 이모지는 앱의 선 아이콘과 어울리지 않아 뺀다.
  chart.ohaeng_balance.tips = chart.ohaeng_balance.tips.map((t) => t.replace(/^[^가-힣A-Za-z0-9]+/, "").replace("원국에", "타고난 사주에"));
  for (const month of chart.year_un.months) month.level = softLevel(month.score);
  return chart;
}

export const birthOf = (p: Profile) => ({
  year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute,
  gender: p.gender, city: p.city, calendar: p.calendar, lunar_leap: p.leap,
  // 예전 기록은 입력 화면과 같은 기준(짝수 시 0분)으로 옛 시각인지 가린다.
  traditional_hour: p.hour !== null && (p.sijin ?? (p.minute === 0 && p.hour % 2 === 0)),
});

const cache = new Map<string, Promise<Chart>>();

export function chartFor(p: Profile, targetYear?: number, targetMonth?: number): Promise<Chart> {
  const request = {
    ...birthOf(p),
    target_year: targetYear ?? null, target_month: targetMonth ?? null,
  };
  const key = localDate() + JSON.stringify(request);
  let hit = cache.get(key);
  if (!hit) {
    hit = call<Chart>("chart", request).then(homely);
    hit.catch(() => cache.delete(key));
    cache.set(key, hit);
  }
  return hit;
}

/** 「일」은 직장뿐 아니라 장사·집안일·배움까지 뜻한다. 동료 영역은 보여주지 않는다. */
const HOME_AREAS = ["health", "money", "family", "love", "friend", "work"];
export const homeAreas = (areas: Area[]) =>
  // 관심 분야를 골랐으면 맨 앞에 둔다.
  [...HOME_AREAS].sort((a, b) => Number(b === state.focus) - Number(a === state.focus))
    .map((key) => areas.find((a) => a.key === key)).filter((a): a is Area => !!a);

/** 신살 한 줄: tone은 help(도움 쪽) / both(힘과 주의가 함께) / care(살펴 두면 좋은 쪽) */
export type SinsalRow = {
  hangul: string; hanja: string; tone: "help" | "both" | "care"; nick: string; desc: string; tip: string;
  why: string[]; locations: string[]; spots: { pillar: "year" | "month" | "day" | "hour"; part: "stem" | "branch" }[];
};

/** 그해·그달에 들어오는 신살 */
export type SinsalNow = { hangul: string; tone: SinsalRow["tone"]; nick: string; tip: string; natal: boolean; line: string };

/** 합·충·형·파·해 한 줄 */
export type RelationRow = { kind: string; tone: "help" | "both" | "care"; nick: string; meaning: string; tip: string; why: string[]; where: string };
