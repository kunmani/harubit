import { chartFor, homeAreas, type Area, type Chart, type DayRow, type Factor } from "../chart";
import { backupDue, exportBackup } from "../backup";
import { mascotFor } from "../character";
import { longReading } from "../detail-text";
import { cookieCard } from "../cookie";
import { diaryCard } from "../diary";
import { band, fact, monthDay, niceDate, purposeFacts } from "../facts";
import { scoreRing } from "../graphics";
import { greeting, type Season } from "../greeting";
import { headline } from "../headline";
import { icon, withIcon, type IconName } from "../icons";
import { sendCard, sendTypeCard } from "../card-image";
import { call } from "../engine";
import { kakaoShare } from "../kakao";
import { luckyOf } from "../lucky";
import { myType, type TypeEntry } from "../mytype";
import { BAND_COLOR, swatch } from "../paint";
import { share } from "../share";
import { bumpStreak, streakLine } from "../streak";
import { activeProfile, localDate, save, state, type Profile } from "../store";
import { bandOf, FACTOR_NAMES, factorText, softLevel } from "../text";
import { reportYear } from "./newyear";
import { openReading } from "./reading";
import { button, card, choices, FOCUS, h, settingsLink, sheet, speakButton, toast, whoPicker } from "../ui";

/** 이름 뒤에 받침에 맞는 조사: 영순이가 / 순자가 */
const subject = (name: string): string => {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return `${name}님이`;
  return code % 28 ? `${name}이가` : `${name}가`;
};

export function scoreHero(title: string, score: number, level: string): HTMLElement {
  return h("section", { class: `hero ${band(score)}` },
    scoreRing(score),
    h("div", {}, h("p", { class: "hero-title" }, title), h("p", { class: "hero-level" }, level)));
}

export const advice = (text: string): HTMLElement => h("p", { class: "advice" }, icon("tip"), h("span", {}, text));

const careful = (text: string): HTMLElement => h("p", { class: "careful" }, h("b", {}, "조심 "), text);

/** 한 줄 요약 → 자세한 풀이 → 하면 좋은 것 → 조심할 것. 점수가 없으면(평생) 맺음말을 뺀다. */
export const readingParts = (a: Area, score: number | null = null): HTMLElement[] => [
  h("p", { class: "lead" }, a.summary),
  h("div", { class: "long" }, ...longReading(a.key, a.shipsin, score === null ? null : bandOf(score)).map((t) => h("p", {}, t))),
  advice(a.advice),
  ...(a.caution ? [careful(a.caution)] : []),
];

/** 「왜 이 점수일까」 — 더하고 뺀 항목을 그대로 보여준다. */
export function whyScore(factors: Factor[], score: number): HTMLElement {
  return h("details", { class: "card why" },
    h("summary", {}, `왜 ${score}점일까요?`),
    h("ul", { class: "days" }, ...factors.filter((f) => f.impact !== 0).map((f) =>
      h("li", {},
        h("strong", {}, FACTOR_NAMES[f.label] ?? f.label),
        h("span", { class: "dday" }, f.label === "기본 점수" ? `${f.impact}` : `${f.impact > 0 ? "+" : ""}${f.impact}`),
        h("p", {}, factorText(f.label, f.impact))))),
    h("p", { class: "note" }, "점수는 전통 규칙을 단순하게 옮긴 참고값입니다."));
}

type Scores = { key: string; score: number }[];
const scoreOf = (scores: Scores, key: string) => scores.find((s) => s.key === key)?.score ?? 0;

const areaTitle = (a: Area, score: number | null): HTMLElement =>
  h("h2", {}, h("span", { class: "badge" }, icon(a.key as IconName)), a.label,
    score === null ? null : h("span", { class: `area-score ${band(score)}` }, `${score}점 ${softLevel(score)}`));

export const areaCards = (areas: Area[], scores?: Scores): HTMLElement[] =>
  homeAreas(areas).map((a) => {
    const score = scores ? scoreOf(scores, a.key) : null;
    return h("section", { class: `card area area-${a.key}` }, areaTitle(a, score), ...readingParts(a, score));
  });

export const readingText = (title: string, head: string, areas: Area[]): string =>
  [title, head, ...homeAreas(areas).map((a) => `${a.label}. ${a.summary} ${a.advice}${a.caution ? ` 조심할 것은 ${a.caution}.` : ""}`)].join("\n");


type Lunar = { date: string; lunar_month: number; lunar_day: number; sonless: boolean };
export const skyIcon = (score: number): SVGElement => icon(score >= 70 ? "clear" : score >= 54 ? "cloud" : "rain");

/** 오늘 앞뒤의 날들: 이번 달과 다음 달 (1일에는 어제를 위해 지난달도). */
async function around(profile: Profile, today: string): Promise<{ days: DayRow[]; moons: Lunar[]; i: number }> {
  const [year, month, day] = today.split("-").map(Number);
  const months = await Promise.all((day === 1 ? [-1, 0, 1] : [0, 1]).map(async (step) => {
    const d = new Date(year, month - 1 + step, 1);
    const [y, m] = [d.getFullYear(), d.getMonth() + 1];
    const [chart, moons] = await Promise.all([chartFor(profile, y, m), call<Lunar[]>("month", { year: y, month: m })]);
    return { days: chart.month_calendar.days, moons };
  }));
  const days = months.flatMap((x) => x.days);
  const i = days.findIndex((d) => d.date === today);
  if (i < 0) throw new Error("오늘 날짜를 계산하지 못했어요. 앱을 다시 열어 주세요.");
  return { days, moons: months.flatMap((x) => x.moons), i };
}

/** 다섯 영역을 한 줄씩. 누르면 그 영역의 풀이가 시트로 열린다. */
function openAreas(areas: Area[], scores: Scores): void {
  const rows = homeAreas(areas)
    .map((a) => ({ a, score: scoreOf(scores, a.key) }))
    .sort((x, y) => Number(y.a.key === state.focus) - Number(x.a.key === state.focus) || y.score - x.score);
  const pickFocus = () => {
    const close = sheet("어떤 운이 가장 궁금하세요?",
      h("p", {}, "고른 분야를 맨 위에 보여 드려요."),
      choices("관심 분야", FOCUS, state.focus, (v) => {
        state.focus = v;
        save();
        close();
        dispatchEvent(new Event("redraw"));
      }));
  };
  const list = rows.map(({ a, score }) => {
    const row = button("", () => sheet(`${a.label} · ${score}점 ${softLevel(score)}`, ...readingParts(a, score)),
      `area-row area-${a.key} ${band(score)}`);
    const meter = h("span", { class: "meter" }, h("i", {}));
    (meter.firstChild as HTMLElement).style.width = `${score}%`;
    row.append(h("span", { class: "badge" }, icon(a.key as IconName)), h("strong", {}, a.label), meter,
      h("span", { class: "area-row-score" }, h("b", {}, String(score)), h("small", {}, softLevel(score))));
    return row;
  });
  sheet("다섯 가지 운",
    button(state.focus ? `관심: ${FOCUS.find(([k]) => k === state.focus)![1]}` : "관심 분야 고르기", pickFocus, "btn secondary small"),
    h("div", { class: "area-list" }, ...list));
}

/** 시간대별 운세(자세히) — 아홉 시진을 모두 보여준다. */
function hoursCard(hours: Chart["hours"]): HTMLElement {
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

function luckyCard(element: string): HTMLElement | null {
  const l = luckyOf(element);
  if (!l) return null;
  const dot = h("span", { class: "color-dot" }, swatch(l.swatch));
  const color = fact("행운의 색", l.color);
  color.prepend(dot);
  return card("나에게 힘이 되는 것",
    h("div", { class: "lucky" }, color, fact("행운의 숫자", l.numbers), fact("좋은 방향", l.direction), fact("좋은 음식", l.food)),
    advice(`${l.habit}도 좋아요.`));
}

/** 어제부터 일주일 — 날짜를 누르면 그날 한 줄이 바뀐다. */
function weekCard(days: DayRow[], i: number): HTMLElement {
  const first = Math.max(0, i - 1);
  const line = h("p", { class: "week-line" });
  line.setAttribute("aria-live", "polite");
  const picks: HTMLButtonElement[] = [];
  const select = (k: number) => {
    picks.forEach((b, n) => b.setAttribute("aria-pressed", String(first + n === k)));
    line.replaceChildren(h("b", {}, `${monthDay(days[k].date)} ${softLevel(days[k].score)} · `), days[k].summary);
  };
  days.slice(first, first + 7).forEach((d, n) => {
    const k = first + n;
    const label = k === i - 1 ? "어제" : k === i ? "오늘" : k === i + 1 ? "내일" : d.weekday;
    const b = button("", () => select(k), `day ${band(d.score)}${k === i ? " today" : ""}`);
    const mark = h("span", { class: "points" }, String(d.score));
    mark.style.setProperty("--c", BAND_COLOR[band(d.score)]);
    b.append(h("small", {}, label), skyIcon(d.score), mark);
    picks.push(b);
  });
  select(i);
  return card("어제부터 일주일", h("div", { class: "strip" }, ...picks), line);
}

/** 더 자세히 보기에서만: 오늘의 달력, 앞으로의 좋은 날, 가족 */
async function extraCards(days: DayRow[], moons: Lunar[], i: number, me: Profile): Promise<HTMLElement[]> {
  const sonless = moons.slice(i + 1).find((m) => m.sonless);
  const nextGood = days.slice(i + 1).find((d) => d.score >= 70);
  const calendar = card("오늘의 달력", h("div", { class: "facts three" },
    fact("음력", `${moons[i].lunar_month}월 ${moons[i].lunar_day}일`),
    fact("손 없는 날", sonless ? monthDay(sonless.date) : "-"),
    fact("다음 좋은 날", nextGood ? monthDay(nextGood.date) : "-")));
  const best = days.slice(i, i + 31).sort((a, b) => b.score - a.score).slice(0, 3).sort((a, b) => a.date.localeCompare(b.date));
  const picks = card("앞으로 30일 좋은 날 3일", h("div", { class: "facts three" },
    ...best.map((d) => fact(`${d.weekday}요일`, monthDay(d.date), `${d.score}점`))));
  if (state.profiles.length < 2) return [calendar, picks];
  // 한 분의 정보가 계산되지 않아도 나머지 화면은 보이게 한다.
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

const guideRow = (kind: "go" | "stop" | "talk", mark: IconName, label: string, text: string): HTMLElement =>
  h("li", { class: kind }, h("span", { class: "mark" }, icon(mark)), h("div", {}, h("small", {}, label), h("p", {}, text)));

/** 「오늘의 나는 OO 상」 */
function openType(image: string, profileName: string, type: TypeEntry, why: string, name: string, streak: number): void {
  const img = h("img", { src: image, alt: "", class: "mytype-img" });
  img.setAttribute("aria-hidden", "true");
  sheet(`오늘의 ${profileName}님은`,
    h("div", { class: "mytype" }, img, h("p", { class: "mytype-title" }, type.title), h("p", {}, type.text)),
    h("p", { class: "note" }, h("b", {}, `${name} `), why),
    withIcon(button("이 결과 그림으로 보내기", () => void sendTypeCard({
      profileName, title: type.title, text: type.text, mascotImage: image,
    }), "btn big secondary"), "spark"),
    h("p", { class: "note" }, "오늘의 오행과 기운을 재미있게 풀어 본 별명이에요."),
    h("p", { class: "note" }, `${streakLine(streak)} 매일 한 번 오늘 화면을 열면 늘어나요.`));
}

/** 눌러서 보는 칸: 제목 한 줄과 궁금하게 하는 말 한 줄 */
function tileButton(label: string, hint: string, mark: IconName | string, go: () => void): HTMLButtonElement {
  const b = button("", go, "nav-chip");
  const picture = mark === "🥠" ? h("span", { class: "nav-emoji" }, mark) : icon(mark as IconName);
  picture.setAttribute("aria-hidden", "true");
  b.append(picture, h("span", {}, h("b", {}, label), h("small", {}, hint)));
  return b;
}

export async function renderToday(): Promise<HTMLElement[]> {
  const profile = activeProfile()!;
  const [chart, seasons, near] = await Promise.all([
    chartFor(profile),
    call<Season[]>("seasons", { today: localDate() }),
    around(profile, localDate()),
  ]);
  const { days, moons, i } = near;
  const full = state.depth === "full";
  const t = chart.today_un;
  const score = Math.round(t.advanced.score);
  const dateText = new Date(`${t.date}T12:00:00`).toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" });
  const shortDate = `${monthDay(t.date)} (${"일월화수목금토"[new Date(`${t.date}T12:00:00`).getDay()]})`;
  const overall = t.areas.find((a) => a.key === "overall")!;
  const say = headline(overall.shipsin, score, t.date);
  const long = longReading("overall", overall.shipsin, bandOf(score));
  // 화면의 총운 두세 문장. 읽어 주기와 글 보내기에도 같은 말이 들어간다.
  const gist = overall.summary.replace("쉬운 말로 보면 ", "");
  const mascot = mascotFor(chart.pillars.day!.hangul);
  const selfType = myType(mascot.element, overall.shipsin);
  // 다음에 시작 화면을 열 때 바로 보여줄 수 있도록 캐릭터를 저장해 둔다.
  if (state.mascotCache[profile.id] !== mascot.element) {
    state.mascotCache[profile.id] = mascot.element;
    save();
  }
  const streakCount = bumpStreak();

  const text = () => readingText(
    `${profile.name}님의 ${dateText} 운세`,
    `${say.title}. ${score}점, ${t.advanced.level}. 총운. ${gist} ${long.join(" ")} 해 보세요. ${say.todo}. 조심하세요. ${say.avoid}.`,
    t.areas);
  const picture = () => void sendCard({
    title: `${profile.name}님의 오늘`, date: dateText, score, level: t.advanced.level,
    line: say.title, advice: say.todo,
  });
  const hello = () => void share(`${subject(profile.name)} 오늘도 잘 지내고 있어요. 😊\n${dateText} 오늘의 운세: ${t.advanced.level}`);

  // 보내는 방법은 「보내기」를 눌렀을 때만 아래에서 올라온다.
  const send = () => {
    const close = sheet("어떻게 보낼까요?",
      kakaoShare(() => ({
        title: `${profile.name}님의 오늘: ${say.title}`,
        description: `${dateText} · ${score}점. ${say.todo}`,
      })),
      withIcon(button(`${say.talk} 보내기`, () => { close(); void share(say.talk.replace(/^[“"]|[”"]$/g, "")); }, "btn big secondary"), "chat"),
      withIcon(button("글로 보내기", () => { close(); void share(text()); }, "btn big secondary"), "share"),
      withIcon(button("그림으로 보내기", () => { close(); picture(); }, "btn big secondary"), "spark"));
  };

  const totalBody = (): HTMLElement[] => [
    h("p", { class: "lead" }, overall.summary),
    h("p", {}, say.why),
    h("p", { class: "note" }, `가족에게 한마디 ${say.talk}`),
    h("div", { class: "long" }, ...long.map((p) => h("p", {}, p))),
    advice(overall.advice),
    careful(overall.caution),
  ];

  const head = h("header", { class: "top" },
    h("div", {},
      h("p", { class: "top-date" }, shortDate),
      h("p", { class: "top-hello" }, `음력 ${moons[i].lunar_month}월 ${moons[i].lunar_day}일`)),
    h("div", { class: "appbar-tools" }, whoPicker(), settingsLink()));

  const hero = h("section", { class: `today-hero ${band(score)}` },
    h("div", { class: "hero-score" },
      scoreRing(score),
      h("p", {}, h("small", {}, `${profile.name}님의 오늘 · ${streakCount}일째`), h("b", {}, t.advanced.level)),
      h("img", { src: mascot.image, alt: "", class: "mascot-img" })),
    h("h2", {}, say.title),
    h("p", { class: "total" }, h("b", {}, "총운 "), gist, " ",
      full ? null : button("더 읽기", () => sheet("오늘의 총운", ...totalBody()), "total-more")),
    h("div", { class: "guide" },
      h("ul", {},
        guideRow("go", "check", "해 보세요", say.todo),
        guideRow("stop", "warn", "조심하세요", say.avoid)),
      h("div", { class: "actions" }, speakButton(text), withIcon(button("보내기", send, "btn"), "share"))));

  // 덕담은 앱을 연 날 처음 한 번 아래에서 올라온다. 다시 보려면 「더 보기」.
  const wishes = greeting(profile.name, t.date, seasons, chart.yong);
  const wishBody = (): HTMLElement[] => [
    ...wishes.map((line) => h("p", { class: "wish-line" }, line)),
    speakButton(() => wishes.join("\n")),
  ].filter((node): node is HTMLElement => !!node);
  if (state.greetingShown !== localDate()) {
    state.greetingShown = localDate();
    save();
    window.setTimeout(() => {
      // 다른 화면으로 갔거나 다른 창을 쓰는 중이면 덕담을 겹쳐 열지 않는다.
      if (!hero.isConnected || document.querySelector("dialog[open]")) return;
      sheet("오늘의 덕담", ...wishBody());
    }, 0);
  }

  const backup = backupDue() ? h("div", { class: "backup-line" },
    button("가족 정보 파일로 저장", () => {
      exportBackup();
      dispatchEvent(new Event("redraw"));
    }, "btn link"),
    button("다음 달에 보기", () => {
      state.backupDismissed = localDate();
      save();
      dispatchEvent(new Event("redraw"));
    }, "btn link")) : null;

  // 더 자세한 풀이 — 간단히(기본)에서는 눌러야 나오는 시트, 자세히 설정에서는 바로 펼쳐 보인다.
  const buildDetail = async (): Promise<HTMLElement[]> => [
    card("오늘의 덕담", ...wishBody()),
    card("오늘의 총운", ...totalBody()),
    card("쉽게 풀면",
      h("p", { class: "lead" }, t.insight.tone_text),
      t.insight.branch_text ? h("p", {}, t.insight.branch_text) : null,
      h("p", { class: "note" }, "점수와 오늘 들어온 기운을 함께 풀어 설명한 내용입니다.")),
    weekCard(days, i),
    hoursCard(chart.hours),
    ...[luckyCard(chart.yong)].filter((n): n is HTMLElement => !!n),
    ...areaCards(t.areas, t.advanced.areas),
    whyScore(t.advanced.factors, score),
    card("오늘 이런 일은 어때요?", purposeFacts(days[i],
      fact("이사·집수리", moons[i].sonless ? "좋아요" : "보통", moons[i].sonless ? "손 없는 날" : "손 있는 날", moons[i].sonless))),
    ...(await extraCards(days, moons, i, profile)),
    diaryCard(profile, score),
    card("다가오는 절기·명절", h("ul", { class: "days" }, ...seasons.map((s) =>
      h("li", {}, h("strong", {}, `${s.kind} · ${s.name}`), h("span", { class: "dday" }, s.dday === 0 ? "오늘" : `${s.dday}일 남음`), h("p", {}, niceDate(s.date)))))),
    card("하루 안부", h("p", {}, "잘 지내고 있다고 가족에게 알려 보세요."), withIcon(button("오늘 안부 보내기", hello, "btn big"), "love")),
  ];

  const topArea = homeAreas(t.areas)
    .map((a) => ({ a, score: scoreOf(t.advanced.areas, a.key) }))
    .sort((x, y) => Number(y.a.key === state.focus) - Number(x.a.key === state.focus) || y.score - x.score)[0];
  const month = new Date().getMonth();
  const nextGood = days.slice(i + 1).find((d) => d.score >= 70);
  // 「더 보기」 안에서 고르는 세 칸
  const others = () => h("nav", { class: "nav-strip", ariaLabel: "더 보기 메뉴" },
    tileButton("오늘의 나", selfType.title, "spark", () => openType(mascot.image, profile.name, selfType, say.why, mascot.name, streakCount)),
    tileButton("좋은 날", nextGood ? `다음 ${monthDay(nextGood.date)}` : "날짜 고르기", "check", () => (location.hash = "#calendar")),
    tileButton("이번 달", "흐름 살펴보기", "calendar", () => openReading("month")));
  const detail = async () => [others(), ...(await buildDetail()), h("p", { class: "note" }, chart.disclaimer)];
  const detailNodes = full ? await detail() : [];
  const more = tileButton("더 보기", "일주일·좋은 날", "go", () => {
    more.disabled = true;
    void detail().then((nodes) => {
      more.disabled = false;
      sheet("더 보기", ...nodes);
    }).catch((error) => {
      more.disabled = false;
      toast((error as Error).message);
    });
  });
  const tiles = h("nav", { class: "nav-strip", ariaLabel: "바로 가기 메뉴" },
    tileButton("다섯 가지 운", `${topArea.a.label} ${topArea.score}점`, "love", () => openAreas(t.areas, t.advanced.areas)),
    tileButton("포춘쿠키", state.cookies[profile.id] === localDate() ? "오늘 열었어요" : "아직 안 열었어요", "🥠",
      () => sheet(`${profile.name}님의 포춘쿠키`, cookieCard(profile))),
    full ? null : more);
  // 10월~2월에만 점수 칸 아래에 크게 둔다. 누르면 「운세 → 연도별」의 그해가 열린다.
  const newYear = month < 2 || month >= 9
    ? h("button", { type: "button", class: `banner newyear-banner ${month >= 9 ? "season-end" : "season-start"}`, onclick: () => openReading("year", reportYear()) },
      h("span", {},
        h("span", { class: "banner-title-line" },
          h("b", {}, `${reportYear()}년 신년운세`),
          h("small", {}, month >= 9 ? "새해 흐름 미리 보기" : "올 한 해 흐름 보기")),
        h("small", { class: "banner-tip" }, month >= 9 ? "한 해의 큰 흐름과 좋은 달을 먼저 살펴보세요" : "지금부터 남은 달의 흐름을 확인해 보세요")),
      icon("spark"))
    : null;
  const backupBox = backup ? h("section", { class: "backup-box" }, h("h2", {}, "가족 정보 챙기기"), backup) : null;
  const side = h("aside", { class: "today-side" }, h("h2", { class: "side-title" }, "오늘의 바로가기"), newYear, tiles, backupBox);

  return [
    head,
    h("div", { class: "today-layout" }, hero, side),
    ...detailNodes,
  ].filter((node): node is HTMLElement => !!node);
}
