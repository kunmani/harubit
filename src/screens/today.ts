import { chartFor, homeAreas, type Area, type Chart, type DayRow, type Factor } from "../chart";
import { backupDue, exportBackup } from "../backup";
import { mascotFor } from "../character";
import { longReading } from "../detail-text";
import { cookieCard } from "../cookie";
import { diaryCard } from "../diary";
import { band, fact, monthDay, niceDate, purposeFacts } from "../facts";
import { scoreRing } from "../graphics";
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
import { openFun } from "./fun";
import { openReading } from "./reading";
import { button, card, carousel, choices, FOCUS, h, settingsLink, sheet, speakButton, whoPicker } from "../ui";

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

type Season = { kind: string; name: string; date: string; dday: number };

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
  return { days, moons: months.flatMap((x) => x.moons), i: days.findIndex((d) => d.date === today) };
}

/** 캐러셀 한 칸의 작은 제목 */
const panelKicker = (text: string): HTMLElement => h("p", { class: "panel-kicker" }, text);

/** 다섯 영역 — 가장 좋은 것을 크게. 누르면 그 영역의 풀이가 시트로 열린다. */
function areaPanel(areas: Area[], scores: Scores): HTMLElement {
  const rows = homeAreas(areas)
    .map((a) => ({ a, score: scoreOf(scores, a.key) }))
    .sort((x, y) => Number(y.a.key === state.focus) - Number(x.a.key === state.focus) || y.score - x.score);
  const pickFocus = () => {
    const close = sheet("어떤 운이 가장 궁금하세요?",
      h("p", {}, "고른 분야를 맨 위에 크게 보여 드려요."),
      choices("관심 분야", FOCUS, state.focus, (v) => {
        state.focus = v;
        save();
        close();
        dispatchEvent(new Event("redraw"));
      }));
  };
  const tiles = rows.map(({ a, score }, n) => {
    const tile = button("", () => sheet(`${a.label} · ${score}점 ${softLevel(score)}`, ...readingParts(a, score)),
      `tile area-${a.key} ${band(score)}${n === 0 ? " best" : ""}`);
    const meter = h("span", { class: "meter" }, h("i", {}));
    (meter.firstChild as HTMLElement).style.width = `${score}%`;
    tile.append(
      h("span", { class: "tile-head" }, h("span", { class: "badge" }, icon(a.key as IconName)), h("strong", {}, a.label)),
      h("span", { class: "tile-score" }, h("b", {}, String(score)), h("small", {}, softLevel(score))),
      meter,
      ...(n === 0 ? [h("span", { class: "tile-tip" }, a.advice)] : []));
    return tile;
  });
  return h("div", { class: "panel-body" },
    h("div", { class: "panel-kicker-row" }, panelKicker("다섯 가지 운"),
      button(state.focus ? `관심: ${FOCUS.find(([k]) => k === state.focus)![1]}` : "관심 분야 고르기", pickFocus, "btn secondary small")),
    h("div", { class: "bento" }, ...tiles));
}

/** 캐러셀의 시간대 요약 — 가장 좋은 때와 쉬어 갈 때만 */
function hoursPanel(hours: Chart["hours"]): HTMLElement {
  const sorted = hours.filter((x) => x.start >= "07:30" && x.start < "19:00").sort((a, b) => b.score - a.score);
  const [best, low] = [sorted[0], sorted[sorted.length - 1]];
  const range = (x: Chart["hours"][number]) => `${x.start}~${x.end}`;
  return h("div", { class: "panel-body" },
    panelKicker("시간대별 운세"),
    h("div", { class: "facts" }, fact("가장 좋은 때", range(best), `${best.score}점`, true), fact("천천히 갈 때", range(low), `${low.score}점`)),
    h("p", { class: "note" }, "중요한 연락이나 약속은 낮 시간 중 점수가 높을 때 잡아 보세요."));
}

/** 시간대별 운세(자세히) — 아홉 시진을 모두 보여준다. */
function hoursCard(hours: Chart["hours"]): HTMLElement {
  const sorted = hours.filter((x) => x.start >= "07:30" && x.start < "19:00").sort((a, b) => b.score - a.score);
  const best = sorted[0];
  const range = (x: Chart["hours"][number]) => `${x.start}~${x.end}`;
  return card("시간대별 운세",
    h("p", { class: "best-time" }, `낮에 가장 좋은 때는 ${range(best)}, 천천히 갈 때는 ${range(sorted[sorted.length - 1])}예요.`),
    h("ul", { class: "hours" }, ...hours.map((x) => {
      const meter = h("span", { class: `meter ${band(x.score)}` }, h("i", {}));
      (meter.firstChild as HTMLElement).style.width = `${x.score}%`;
      return h("li", { class: x === best ? "top-hour" : "" },
        h("time", {}, range(x)), meter, h("span", { class: `points ${band(x.score)}` }, String(x.score)));
    })),
    h("p", { class: "note" }, "중요한 연락이나 약속은 낮 시간 중 점수가 높을 때 잡아 보세요."));
}

/** 캐러셀의 행운 요약 */
function luckyPanel(element: string): HTMLElement | null {
  const l = luckyOf(element);
  if (!l) return null;
  const dot = h("span", { class: "color-dot" }, swatch(l.swatch));
  const color = fact("행운의 색", l.color);
  color.prepend(dot);
  return h("div", { class: "panel-body" },
    panelKicker("나에게 힘이 되는 것"),
    h("div", { class: "lucky" }, color, fact("행운의 숫자", l.numbers), fact("좋은 방향", l.direction), fact("좋은 음식", l.food)),
    advice(`${l.habit}도 좋아요.`));
}

/** 캐러셀의 일주일 — 날짜를 누르면 그날 한 줄이 바뀐다. */
function weekPanel(days: DayRow[], i: number): HTMLElement {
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
  return h("div", { class: "panel-body" }, panelKicker("어제부터 일주일"), h("div", { class: "strip" }, ...picks), line);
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

/** 오행 캐릭터가 오늘의 한마디를 전하는 말풍선 */
function mascotBubble(image: string, name: string, line: string): HTMLElement {
  const pic = h("img", { src: image, alt: "", class: "mascot-img" });
  pic.setAttribute("aria-hidden", "true");
  return h("div", { class: "mascot-row" }, pic, h("p", { class: "mascot-bubble" }, h("b", {}, `${name} `), line));
}

/** 연속 출석 배지 — 눌러 보면 다음 고비까지 남은 날을 알려 준다. */
function streakBadge(count: number): HTMLElement {
  return h("button", {
    type: "button", class: "streak-pill",
    onclick: () => sheet("연속 출석",
      h("p", {}, streakLine(count)),
      h("p", { class: "note" }, "매일 한 번 오늘 화면을 열면 늘어나요.")),
  }, icon("flame"), h("b", {}, `${count}일째`));
}

/** 「오늘의 나는 OO 상」 — 가볍게 공유하는 재미용 별명 카드 */
function typeCard(image: string, profileName: string, type: TypeEntry): HTMLElement {
  const img = h("img", { src: image, alt: "", class: "mytype-img" });
  img.setAttribute("aria-hidden", "true");
  return h("section", { class: "card mytype" },
    h("p", { class: "label" }, `오늘의 ${profileName}님은`),
    h("div", { class: "mytype-head" }, img, h("h2", { class: "mytype-title" }, type.title)),
    h("p", {}, type.text),
    withIcon(button("이 결과 그림으로 보내기", () => void sendTypeCard({
      profileName, title: type.title, text: type.text, mascotImage: image,
    }), "btn big secondary"), "spark"),
    h("p", { class: "note" }, "오늘의 오행과 기운을 재미있게 풀어 본 별명이에요."));
}

type Chip = { label: string; go: () => void; icon?: IconName; emoji?: string };

/** 「더 보기」 — 가족·이번 달·신년운세 등 다른 화면으로 가는 길을 한 줄로 모은다. */
function navStrip(profile: Profile): HTMLElement {
  const month = new Date().getMonth();
  const chips: Chip[] = [
    { label: "포춘쿠키", emoji: "🥠", go: () => sheet(`${profile.name}님의 포춘쿠키`, cookieCard(profile)) },
    { label: "가족", icon: "friend", go: () => (location.hash = "#family") },
    { label: "이번 달", icon: "calendar", go: () => openReading("month") },
    ...(month < 2 || month >= 9 ? [{ label: "신년운세", icon: "newyear", go: () => openFun("newyear") }] as Chip[] : []),
    { label: "인생그래프", icon: "graph", go: () => openReading("life") },
    { label: "내 사주", icon: "spark", go: () => openReading("saju") },
    { label: "타로", icon: "tarot", go: () => openFun("tarot") },
    { label: "궁합", icon: "match", go: () => openFun("match") },
    { label: "띠·삼재", icon: "zodiac", go: () => openFun("zodiac") },
    { label: "꿈해몽", icon: "dream", go: () => openFun("dream") },
  ];
  return h("nav", { class: "nav-strip", ariaLabel: "더 보기" }, ...chips.map((c) => {
    const b = button("", c.go, "nav-chip");
    const mark = c.emoji ? h("span", { class: "nav-emoji" }, c.emoji) : icon(c.icon!);
    if (c.emoji) mark.setAttribute("aria-hidden", "true");
    b.append(mark, c.label);
    return b;
  }));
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
    `${say.title}. ${score}점, ${t.advanced.level}. ${long.join(" ")} 해 보세요. ${say.todo}. 조심하세요. ${say.avoid}.`,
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
      withIcon(button("글로 보내기", () => { close(); void share(text()); }, "btn big secondary"), "share"),
      withIcon(button("그림으로 보내기", () => { close(); picture(); }, "btn big secondary"), "spark"));
  };

  const head = h("header", { class: "top" },
    h("div", {},
      h("p", { class: "top-date" }, shortDate),
      h("p", { class: "top-hello" }, `음력 ${moons[i].lunar_month}월 ${moons[i].lunar_day}일`)),
    h("div", { class: "appbar-tools" }, whoPicker(), settingsLink()));

  const hero = h("section", { class: `today-hero ${band(score)}` },
    h("div", { class: "hero-score" },
      scoreRing(score),
      h("p", {}, h("small", {}, `${profile.name}님의 오늘`), h("b", {}, t.advanced.level))),
    h("h2", {}, say.title),
    mascotBubble(mascot.image, mascot.name, say.why));

  const guide = h("section", { class: "card guide" },
    h("ul", {},
      guideRow("go", "check", "해 보세요", say.todo),
      guideRow("stop", "warn", "조심하세요", say.avoid),
      guideRow("talk", "chat", "가족에게 한마디", say.talk)),
    h("div", { class: "actions" }, speakButton(text), withIcon(button("보내기", send, "btn"), "share")));

  const highlights = card("오늘의 하이라이트", carousel([
    areaPanel(t.areas, t.advanced.areas),
    hoursPanel(chart.hours),
    luckyPanel(chart.yong) ?? h("div", { class: "panel-body" }, panelKicker("나에게 힘이 되는 것"), h("p", {}, "오늘은 특별한 행운 정보가 없어요.")),
    weekPanel(days, i),
  ]));

  const backup = backupDue() ? card("가족 정보 한 번 저장해 둘까요?",
    h("p", {}, "휴대폰을 바꾸거나 브라우저를 지울 때 정보가 함께 없어질 수 있어요."),
    withIcon(button("파일로 저장", () => {
      exportBackup();
      dispatchEvent(new Event("redraw"));
    }, "btn big secondary"), "reading"),
    button("다음 달에 보기", () => {
      state.backupDismissed = localDate();
      save();
      dispatchEvent(new Event("redraw"));
    }, "btn link")) : null;

  // 더 자세한 풀이 — 간단히(기본)에서는 눌러야 나오는 시트, 자세히 설정에서는 바로 펼쳐 보인다.
  const buildDetail = async (): Promise<HTMLElement[]> => [
    card("오늘의 총운",
      h("p", { class: "lead" }, overall.summary),
      h("div", { class: "long" }, ...long.map((p) => h("p", {}, p))),
      advice(overall.advice),
      careful(overall.caution)),
    card("쉽게 풀면",
      h("p", { class: "lead" }, t.insight.tone_text),
      t.insight.branch_text ? h("p", {}, t.insight.branch_text) : null,
      h("p", { class: "note" }, "점수와 오늘 들어온 기운을 함께 풀어 설명한 내용입니다.")),
    hoursCard(chart.hours),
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

  let detailNodes: HTMLElement[] = [];
  let detailButton: HTMLButtonElement | null = null;
  if (full) {
    detailNodes = await buildDetail();
  } else {
    detailButton = button("더 자세히 보기", () => {
      detailButton!.disabled = true;
      void buildDetail().then((nodes) => {
        detailButton!.disabled = false;
        sheet("더 자세히 보기", ...nodes);
      });
    }, "btn big secondary");
    withIcon(detailButton, "go");
  }

  return [
    head,
    hero,
    streakBadge(streakCount),
    guide,
    typeCard(mascot.image, profile.name, selfType),
    highlights,
    navStrip(profile),
    backup,
    ...detailNodes,
    detailButton,
    h("p", { class: "note" }, chart.disclaimer),
  ].filter((node): node is HTMLElement => !!node);
}

