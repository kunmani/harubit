/** 「빛 카드」에 담는 내용 — 평소 카드, 특별한 날 카드, 태어난 밤 카드. */
import { chartFor, type Chart } from "./chart";
import { elementOf, type ElementKey } from "./character";
import { call } from "./engine";
import { dayElement, type Season } from "./greeting";
import { headline } from "./headline";
import { luckyOf } from "./lucky";
import { localDate, state, type Profile } from "./store";
import { softLevel } from "./text";
import { around } from "./screens/today";
import type { Lunar } from "./screens/today-detail";
import { EVENING } from "./screens/tomorrow";

export type Fall = "snow" | "moon" | "confetti" | null;

export type LightCard = {
  kind: "day" | "birth";
  ribbon: string;
  date: string;
  /** 두 줄 */
  lines: [string, string];
  pills: { label: string; value: string; swatch?: string }[];
  todo: string;
  /** 카드 테두리 색 */
  tone: string;
  /** 하늘 색: 위 · 가운데 · 아래 */
  sky: [string, string, string];
  motif: string;
  fall: Fall;
  /** 태어난 밤의 달: 초승(0)부터 센 날수 */
  moonAge?: number;
  /** 새해 첫 빛의 「올해의 한 글자」 */
  word?: string;
  /** 일주의 오행 — 캐릭터를 고른다 */
  element: ElementKey;
};

/** 그날의 기운(오행)마다 카드 색이 바뀐다. */
const TONES: Record<ElementKey, { tone: string; sky: [string, string, string]; motif: string }> = {
  목: { tone: "#4fbd8c", sky: ["#c4e9d8", "#fff0c2", "#fffbe8"], motif: "🌿" },
  화: { tone: "#f07b63", sky: ["#f7c6c0", "#ffe0b8", "#fff6e6"], motif: "🔥" },
  토: { tone: "#dda02a", sky: ["#f3dca2", "#ffeec2", "#fffaea"], motif: "🌾" },
  금: { tone: "#8f9bc4", sky: ["#d3d9f0", "#f1eefa", "#fffdf6"], motif: "✨" },
  수: { tone: "#5d86d6", sky: ["#bcd2f4", "#e4ecfd", "#fff6ee"], motif: "💧" },
};

const SYNODIC = 29.530589;

/** 태어난 날 0시(한국)의 달 나이. 평균으로 셈해 하루 안쪽의 차이가 날 수 있다. */
export function moonAgeOf(solar: string): number {
  const days = (Date.parse(`${solar}T00:00:00+09:00`) - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000;
  return ((days % SYNODIC) + SYNODIC) % SYNODIC;
}

export function moonName(age: number): [string, string] {
  if (age < 1.5 || age >= 28) return ["달이 숨은 밤에", "태어나셨네요"];
  const name = age < 6 ? "초승달" : age < 9 ? "상현달" : age < 13.5 ? "차오르는 달" : age < 16.5 ? "보름달"
    : age < 20.5 ? "기우는 달" : age < 23 ? "하현달" : "그믐달";
  return [`${name} 아래에서`, "태어나셨네요"];
}

/** 가장 점수가 높은 시간(지금부터). 남은 시간이 없으면 null. */
function bestHour(hours: Chart["hours"], now: Date): string | null {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const at = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const left = hours.filter((h) => at(h.start) >= minutes);
  if (!left.length) return null;
  const best = left.reduce((a, b) => (b.score > a.score ? b : a));
  const hour = Number(best.start.slice(0, 2));
  return `${hour < 12 ? "오전" : hour === 12 ? "낮" : hour < 18 ? "오후" : "저녁"} ${hour > 12 ? hour - 12 : hour}시 반`;
}

type Special = Pick<LightCard, "ribbon" | "motif" | "fall"> & Partial<Pick<LightCard, "lines" | "todo" | "tone" | "sky">>;

function special(profile: Profile, today: string, moon: Lunar | undefined, seasons: Season[]): Special | null {
  const [year, month, day] = today.split("-").map(Number);
  // 전날 저녁의 「내일의 빛」이 새해를 알린다.
  if (month === 1 && day === 1) return { ribbon: "새해 카드", motif: "🌅", fall: "confetti", lines: ["내일 아침이면", "새해가 떠올라요"] };
  const birthday = profile.calendar === "lunar"
    ? moon?.lunar_month === profile.month && moon.lunar_day === profile.day
    : month === profile.month && day === profile.day;
  if (birthday) {
    const word = year - profile.year >= 50 ? "생신" : "생일";
    return { ribbon: `${word} 축하 카드`, motif: "🎂", fall: "confetti", lines: ["태어나 주셔서", "고마운 날이에요"],
      todo: "좋아하는 사람과 따뜻한 한 끼 드세요.", tone: "#ee6fa0", sky: ["#f6c0dc", "#ffe3c4", "#fff7ea"] };
  }
  const name = seasons.find((s) => s.dday === 0)?.name;
  if (name === "동지") {
    return { ribbon: "동지 특별 카드", motif: "❄️", fall: "snow", lines: ["긴 밤이 지나면", "해가 길어져요"],
      todo: "따뜻한 음식 한 그릇 챙겨 드세요.", tone: "#d2584f", sky: ["#aebbee", "#dfe4fb", "#fff1ee"] };
  }
  if (name) return { ribbon: `오늘은 ${name}`, motif: "🎐", fall: "confetti" };
  if (moon?.lunar_day === 15) {
    return { ribbon: "보름달 카드", motif: "🌕", fall: "moon", lines: ["둥근 달처럼", "넉넉한 날이에요"],
      todo: "저녁에 달을 보며 소원 하나 빌어 보세요.", tone: "#e0a21a", sky: ["#b7aeea", "#e6d8f8", "#fff0c4"] };
  }
  return null;
}

/** 「올해의 한 글자」 — 그해 총운에 들어오는 기운(십신)마다 하나. */
const YEAR_WORDS: Record<string, [string, string]> = {
  비견: ["벗", "곁에 있는 사람과 함께 걸으면 좋은 해예요."],
  겁재: ["담", "든든한 담을 두르듯 내 것을 잘 지키는 해예요."],
  식신: ["복", "맛있게 먹고 즐겁게 지내며 복을 짓는 해예요."],
  상관: ["꽃", "숨은 재주가 꽃처럼 피어나는 해예요."],
  편재: ["길", "새로 난 길에서 좋은 기회를 만나는 해예요."],
  정재: ["알", "꾸준히 들인 수고가 알차게 여무는 해예요."],
  편관: ["힘", "차근차근 견디며 더 단단해지는 해예요."],
  정관: ["빛", "애써 온 일을 알아주는 사람이 생기는 해예요."],
  편인: ["샘", "새로운 생각이 샘처럼 솟는 해예요."],
  정인: ["품", "따뜻한 도움과 배움이 찾아오는 해예요."],
};

/** 1월 1일부터 7일 사이, 올해 아직 새해 첫 빛을 받지 않았으면(받은 그날은 다시 열어도) 참. */
export function newYearDue(id: string, today = localDate()): boolean {
  const [year, month, day] = today.split("-").map(Number);
  const got = state.newLight[id];
  return month === 1 && day <= 7 && (got === today || !got?.startsWith(`${year}-`));
}

async function newYearCard(profile: Profile): Promise<LightCard> {
  const year = Number(localDate().slice(0, 4));
  const chart = await chartFor(profile, year, 1);
  const y = chart.year_un;
  const overall = y.areas.find((a) => a.key === "overall")!;
  const [word, meaning] = YEAR_WORDS[overall.shipsin] ?? YEAR_WORDS.식신;
  const lucky = luckyOf(chart.yong);
  const months = y.highlights.best_months.slice(0, 3);
  return {
    kind: "day",
    ribbon: "새해 첫 빛",
    date: `${year}년을 여는 빛`,
    lines: [`${year}년의 해가`, "떠올랐어요"],
    pills: [
      { label: "올해 점수", value: `${Math.round(y.advanced.score)}점` },
      ...(months.length ? [{ label: "좋은 달", value: `${months.join("·")}월` }] : []),
      ...(lucky ? [{ label: "힘이 되는 색", value: lucky.color.split("·")[0], swatch: lucky.swatch }] : []),
    ],
    todo: meaning,
    word,
    tone: "#f08a3c", sky: ["#f4b7a8", "#ffd9a0", "#fff6dc"], motif: "🌅", fall: "confetti",
    element: elementOf(chart.pillars.day!.hangul[0]),
  };
}

/** 저녁 6시부터는 내일의 빛을 보낸다. */
export const isEvening = (now = new Date()): boolean => now.getHours() >= EVENING;
/** 받은 날을 적는 칸. 낮의 빛과 저녁의 내일 빛은 따로 받는다. */
export const lightSlot = (id: string): string => (isEvening() ? `${id} 저녁` : id);

/** 내일 카드: 내일의 점수·한 줄·해 볼 일. 생신·절기·보름도 내일 기준으로 본다. */
async function tomorrowCard(profile: Profile): Promise<LightCard> {
  const today = localDate();
  const [near, chart, seasons] = await Promise.all([
    around(profile, today),
    chartFor(profile),
    call<Season[]>("seasons", { today }),
  ]);
  const day = near.days[near.i + 1];
  const moon = near.moons.find((r) => r.date === day.date);
  const say = headline(day.shipsin, day.score, day.date);
  const lucky = luckyOf(chart.yong);
  const extra = special(profile, day.date, moon, seasons.filter((s) => s.date === day.date).map((s) => ({ ...s, dday: 0 })));
  const look = TONES[dayElement(day.date)];
  const date = new Date(`${day.date}T12:00:00`).toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" });
  return {
    kind: "day",
    ribbon: extra ? `내일은 ${extra.ribbon.replace(/^오늘은 /, "").replace(/( 특별| 축하)? 카드$/, "")}` : "",
    date: `${date} · 내일의 빛`,
    lines: extra?.lines ?? twoLines(say.title),
    pills: [
      { label: "내일 점수", value: `${day.score}점 ${softLevel(day.score)}` },
      ...(lucky ? [{ label: "챙길 색", value: lucky.color.split("·")[0], swatch: lucky.swatch }] : []),
    ],
    todo: extra?.todo ?? say.todo,
    tone: extra?.tone ?? look.tone,
    sky: extra?.sky ?? look.sky,
    motif: extra?.motif ?? "🌙",
    fall: extra?.fall ?? null,
    element: elementOf(chart.pillars.day!.hangul[0]),
  };
}

/** 제목 한 문장을 가운데쯤에서 두 줄로 나눈다. */
export function twoLines(text: string): [string, string] {
  const words = text.split(" ");
  let cut = 1;
  for (let i = 1; i < words.length; i++) {
    const longer = (at: number) => Math.max(words.slice(0, at).join(" ").length, words.slice(at).join(" ").length);
    if (longer(i) < longer(cut)) cut = i;
  }
  return [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
}

export async function loadCard(profile: Profile, birth: boolean): Promise<LightCard> {
  // 새해 첫 빛은 저녁에 열어도 놓치지 않는다.
  if (!birth && newYearDue(profile.id)) return newYearCard(profile);
  if (!birth && isEvening()) return tomorrowCard(profile);
  const today = localDate();
  const [y, m] = today.split("-").map(Number);
  const [chart, seasons, moons] = await Promise.all([
    chartFor(profile),
    call<Season[]>("seasons", { today }),
    // 음력을 못 가져와도 카드는 보여 준다.
    call<Lunar[]>("month", { year: y, month: m }).catch(() => [] as Lunar[]),
  ]);
  const element = elementOf(chart.pillars.day!.hangul[0]);
  const date = new Date(`${today}T12:00:00`).toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" });
  const look = TONES[dayElement(today)];

  if (birth) {
    const solar = chart.input.solar.slice(0, 10);
    const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${solar}T00:00:00Z`)) / 86_400_000) + 1;
    const age = moonAgeOf(solar);
    const [by, bm, bd] = solar.split("-").map(Number);
    return {
      kind: "birth", ribbon: "", date: `${profile.name}님이 태어난 밤`, lines: moonName(age), pills: [],
      todo: `${by}년 ${bm}월 ${bd}일부터 ${days.toLocaleString("ko-KR")}일째 빛나는 중이에요.`,
      tone: "#8f78f0", sky: ["#b7aeea", "#e6d8f8", "#fff0d8"], motif: "🌙", fall: null, moonAge: age, element,
    };
  }

  const score = Math.round(chart.today_un.advanced.score);
  const overall = chart.today_un.areas.find((a) => a.key === "overall")!;
  const say = headline(overall.shipsin, score, today);
  const lucky = luckyOf(chart.yong);
  const hour = bestHour(chart.hours, new Date());
  const extra = special(profile, today, moons.find((r) => r.date === today), seasons);
  return {
    kind: "day",
    ribbon: extra?.ribbon ?? "",
    date: `${date} · 오늘의 빛`,
    lines: extra?.lines ?? twoLines(say.title),
    pills: [
      { label: "오늘 점수", value: `${score}점 ${softLevel(score)}` },
      ...(lucky ? [{ label: "힘이 되는 색", value: lucky.color.split("·")[0], swatch: lucky.swatch }] : []),
      ...(hour ? [{ label: "좋은 시간", value: hour }] : []),
    ],
    todo: extra?.todo ?? `${say.todo}`,
    tone: extra?.tone ?? look.tone,
    sky: extra?.sky ?? look.sky,
    motif: extra?.motif ?? look.motif,
    fall: extra?.fall ?? null,
    element,
  };
}

/** 달 그림(140×140)의 밝은 부분. 차는 달은 오른쪽, 기우는 달은 왼쪽이 밝다. */
export function moonPath(age: number): string {
  const lit = (1 - Math.cos((2 * Math.PI * age) / SYNODIC)) / 2;
  const waxing = age < SYNODIC / 2;
  const rx = Math.abs(1 - 2 * lit) * 66;
  const outer = waxing ? 1 : 0;
  const inner = lit < 0.5 ? 1 - outer : outer;
  return `M70 4 A66 66 0 0 ${outer} 70 136 A${rx.toFixed(1)} 66 0 0 ${inner} 70 4Z`;
}
