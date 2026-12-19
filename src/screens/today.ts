import { chartFor, homeAreas, type Area, type DayRow, type Factor } from "../chart";
import { backupDue, exportBackup } from "../backup";
import { mascotFor } from "../character";
import { longReading } from "../detail-text";
import { cookieCard } from "../cookie";
import { diaryCard } from "../diary";
import { band, fact, monthDay, niceDate, purposeFacts } from "../facts";
import { scoreRing } from "../graphics";
import { greeting, type Season } from "../greeting";
import { openCast } from "./mascot-cast";
import { EVENING, openTomorrow } from "./tomorrow";
import { headline } from "../headline";
import { icon, withIcon, type IconName } from "../icons";
import { sendCard, sendTypeCard } from "../card-image";
import { call } from "../engine";
import { kakaoShare } from "../kakao";
import { myType, type TypeEntry } from "../mytype";
import { share } from "../share";
import { bumpStreak, streakLine } from "../streak";
import { activeProfile, localDate, save, state, type Profile } from "../store";
import { bandOf, FACTOR_NAMES, factorText, softLevel } from "../text";
import { reportYear } from "./newyear";
import { openReading } from "./reading";
import { todayLink } from "../ohaeng";
import { fillCard } from "./fill";
import { advice, extraCards, hoursCard, luckyCard, weekCard, type Lunar } from "./today-detail";
import { button, card, choices, FOCUS, h, calendarLink, settingsLink, sheet, toast, whoPicker, talkButtons } from "../ui";

export { advice, skyIcon } from "./today-detail";

/** 이름 뒤에 받침에 맞는 조사: 영순이가 / 순자가 */
const subject = (name: string): string => {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return `${name}님이`;
  return code % 28 ? `${name}이가` : `${name}가`;
};

const careful = (text: string): HTMLElement => h("p", { class: "careful" }, h("b", {}, "조심 "), text);

/** 한 줄 요약 → 자세한 풀이 → 하면 좋은 것 → 조심할 것. 점수가 없으면(평생) 맺음말을 뺀다. */
/** 점수 동그라미와 「보통인 달」 같은 말 — 「이번 달」과 「연도별」의 맨 위 */
export function periodHero(title: string, score: number, word: string): HTMLElement {
  return h("section", { class: `hero ${band(score)}` },
    scoreRing(score),
    h("div", {}, h("p", { class: "hero-title" }, title), h("p", { class: "hero-level" }, word)));
}

export const readingParts = (a: Area, score: number | null = null): HTMLElement[] => [
  h("p", { class: "lead" }, a.summary),
  h("div", { class: "long" }, ...longReading(a.key, a.shipsin, score === null ? null : bandOf(score)).map((t) => h("p", {}, t))),
  advice(a.advice),
  ...(a.caution ? [careful(a.caution)] : []),
];

/** 「왜 이 점수일까」 — 더하고 뺀 항목을 그대로 보여준다. */
/** word를 주면(한 달·한 해) 점수와 더하고 뺀 숫자 없이 까닭만 보여 준다. */
export function whyScore(factors: Factor[], score: number, word = ""): HTMLElement {
  return h("details", { class: "card why" },
    h("summary", {}, word ? `왜 ${word}일까요?` : `왜 ${score}점일까요?`),
    h("ul", { class: "days" }, ...factors.filter((f) => f.impact !== 0 && !(word && f.label === "기본 점수")).map((f) =>
      h("li", {},
        h("strong", {}, FACTOR_NAMES[f.label] ?? f.label),
        word ? null : h("span", { class: "dday" }, f.label === "기본 점수" ? `${f.impact}` : `${f.impact > 0 ? "+" : ""}${f.impact}`),
        h("p", {}, factorText(f.label, f.impact))))),
    h("p", { class: "note" }, word ? "전통 규칙을 단순하게 옮긴 참고 풀이예요." : "점수는 전통 규칙을 단순하게 옮긴 참고값이에요."));
}

type Scores = { key: string; score: number }[];
const scoreOf = (scores: Scores, key: string) => scores.find((s) => s.key === key)?.score ?? 0;

const areaTitle = (a: Area, score: number | null, words: boolean): HTMLElement =>
  h("h2", {}, h("span", { class: "badge" }, icon(a.key as IconName)), a.label,
    score === null ? null : h("span", { class: `area-score ${band(score)}` }, words ? softLevel(score) : `${score}점 ${softLevel(score)}`));

/** folded: 제목과 한 줄 요약만 보이고, 누르면 나머지가 펼쳐진다. */
export const areaCards = (areas: Area[], scores?: Scores, folded = false, words = false): HTMLElement[] =>
  homeAreas(areas).map((a) => {
    const score = scores ? scoreOf(scores, a.key) : null;
    const [lead, ...rest] = readingParts(a, score);
    return folded
      ? h("details", { class: `card area fold area-${a.key}` }, h("summary", {}, areaTitle(a, score, words), lead), ...rest)
      : h("section", { class: `card area area-${a.key}` }, areaTitle(a, score, words), lead, ...rest);
  });

export const readingText = (title: string, head: string, areas: Area[]): string =>
  [title, head, ...homeAreas(areas).map((a) => `${a.label}. ${a.summary} ${a.advice}${a.caution ? ` 조심할 것은 ${a.caution}.` : ""}`)].join("\n");


/** 오늘 앞뒤의 날들: 이번 달과 다음 달 (1일에는 어제를 위해 지난달도). */
export async function around(profile: Profile, today: string): Promise<{ days: DayRow[]; moons: Lunar[]; i: number }> {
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

/** 분야를 한 줄씩. 누르면 그 영역의 풀이가 시트로 열린다. */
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
  sheet("분야별 운",
    button(state.focus ? `관심: ${FOCUS.find(([k]) => k === state.focus)![1]}` : "관심 분야 고르기", pickFocus, "btn secondary small"),
    h("div", { class: "area-list" }, ...list));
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

export async function renderToday(): Promise<HTMLElement[]> {
  const profile = activeProfile()!;
  const [chart, seasons, near] = await Promise.all([
    chartFor(profile),
    call<Season[]>("seasons", { today: localDate() }),
    around(profile, localDate()),
  ]);
  const { days, moons, i } = near;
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

  const talkLine = say.talk.replace(/^[“"]|[”"]$/g, "");
  const part = (mark: IconName, title: string, ...nodes: HTMLElement[]) =>
    h("section", { class: "total-part" }, h("h3", {}, icon(mark), title), ...nodes);
  const totalBody = (): HTMLElement[] => [
    h("p", { class: "lead total-lead" }, gist),
    h("div", { class: "guide total-guide" },
      h("ul", {},
        guideRow("go", "check", "하나 더 해 보면", overall.advice),
        guideRow("stop", "warn", "이것도 살펴요", overall.caution))),
    part("tip", "왜 이런 날일까요", h("p", {}, say.why)),
    part("reading", "자세한 풀이", h("div", { class: "long" }, ...long.map((p) => h("p", {}, p)))),
    part("chat", "가족에게 한마디",
      h("p", { class: "total-talk" }, talkLine),
      withIcon(button("이 말 보내기", () => void share(talkLine), "btn secondary total-send"), "share")),
  ];
  // 「더 읽기」로 올라오는 창은 점수와 결론을 그림처럼 먼저 보여 준다.
  const openTotal = () => {
    const words = () => `${profile.name}님의 ${dateText}. ${say.title}. ${gist} ${long.join(" ")} 하나 더 해 보면, ${overall.advice} 이것도 살펴요. ${overall.caution}`;
    sheet("오늘의 총운",
      h("div", { class: `total-hero ${band(score)}` },
        scoreRing(score, true),
        h("div", {}, h("small", {}, dateText), h("b", {}, t.advanced.level), h("p", {}, say.title)),
        h("img", { src: mascot.image, alt: "" })),
      ...totalBody(),
      card("쉽게 풀면",
        h("p", { class: "lead" }, t.insight.tone_text),
        t.insight.branch_text ? h("p", {}, t.insight.branch_text) : null,
        h("p", { class: "note" }, "점수와 오늘 들어온 기운을 함께 풀어 설명한 내용이에요.")),
      whyScore(t.advanced.factors, score),
      talkButtons(words));
  };

  const head = h("header", { class: "top" },
    h("div", {},
      h("p", { class: "top-date" }, shortDate),
      h("p", { class: "top-hello" }, `음력 ${moons[i].lunar_month}월 ${moons[i].lunar_day}일`)),
    h("div", { class: "appbar-tools" }, whoPicker(), calendarLink(), settingsLink()));

  const yesterday = days[i - 1];
  const week = chart.week_un.days;
  const weekAverage = week.length ? Math.round(week.reduce((sum, d) => sum + d.score, 0) / week.length) : score;
  const diffText = !yesterday ? "오늘이 첫 기록이에요"
    : score === yesterday.score ? "어제와 같아요"
    : `어제보다 ${score > yesterday.score ? "+" : "-"}${Math.abs(score - yesterday.score)}점`;

  const castButton = button("", () => openCast(profile.name, chart.pillars.day!, mascot.element), "mascot-open");
  castButton.setAttribute("aria-label", `내 캐릭터 ${mascot.name}, 다섯 캐릭터 보기`);
  castButton.append(h("img", { src: mascot.image, alt: "", class: "mascot-img" }), h("span", {}, "›"));

  // 첫 카드: 점수 → 한 줄 → 어제·이번 주 흐름(한 줄) → 해 보세요·조심하세요 → 버튼
  const hero = h("section", { class: `today-hero ${band(score)}` },
    h("div", { class: "hero-score" },
      scoreRing(score, true),
      h("p", {}, h("small", {}, `${profile.name}님의 오늘 · ${streakCount}일째`), h("b", {}, t.advanced.level)),
      castButton),
    h("h2", {}, say.title),
    h("div", { class: "today-flow" },
      h("span", {}, diffText),
      h("span", {}, `주 평균 ${weekAverage}점`),
      button("총운 읽기 ›", openTotal, "flow-link")),
    h("div", { class: "guide" },
      h("ul", {},
        guideRow("go", "check", "해 보세요", say.todo),
        guideRow("stop", "warn", "조심하세요", say.avoid)),
      talkButtons(text, withIcon(button("가족에게 보내기", send, "btn secondary talk"), "share"))));

  // 덕담은 앱을 연 날 처음 한 번 아래에서 올라온다. 다시 보려면 「더 보기」.
  const wishes = greeting(profile.name, t.date, seasons, chart.yong);
  const wishBody = (): HTMLElement[] => [
    ...wishes.map((line) => h("p", { class: "wish-line" }, line)),
    talkButtons(() => wishes.join("\n")),
  ];
  if (state.greetingShown !== localDate()) {
    state.greetingShown = localDate();
    save();
    window.setTimeout(() => {
      // 다른 화면으로 갔거나 다른 창을 쓰는 중이면 덕담을 겹쳐 열지 않는다.
      if (!hero.isConnected || document.querySelector("dialog[open]")) return;
      sheet("내일의 내가 보낸 한마디", ...wishBody());
    }, 0);
  }

  const backup = backupDue() ? h("div", { class: "backup-line" },
    button("가족 정보 파일로 저장", () => {
      exportBackup();
      dispatchEvent(new Event("redraw"));
    }, "btn text"),
    button("다음 달에 보기", () => {
      state.backupDismissed = localDate();
      save();
      dispatchEvent(new Event("redraw"));
    }, "btn text")) : null;

  // 분야별 오늘: 막대 한눈에, 누르면 분야별 운 창
  const areaRows = homeAreas(t.areas)
    .map((a) => ({ a, score: scoreOf(t.advanced.areas, a.key) }))
    .sort((x, y) => Number(y.a.key === state.focus) - Number(x.a.key === state.focus) || y.score - x.score);
  const areasCard = button("", () => openAreas(t.areas, t.advanced.areas), "card areas-card");
  // 좋은 날에는 점수가 비슷해 막대만으로는 가려 보기 어려워, 가장 높은 분야를 말로도 알린다.
  const top = Math.max(...areaRows.map((x) => x.score));
  const bests = areaRows.filter((x) => x.score === top).map((x) => x.a.label);
  areasCard.append(
    h("span", { class: "areas-head" }, h("b", {}, "분야별 운세"), h("small", {}, "누르면 자세히 ›")),
    h("span", { class: "areas-best" }, bests.length > 2 ? "여러 분야가 고르게 비슷해요" : `가장 좋은 분야 · ${bests.join(", ")}`),
    h("span", { class: "areas-grid" }, ...areaRows.map(({ a, score: s }) => {
      const meter = h("span", { class: "meter" }, h("i", {}));
      (meter.firstChild as HTMLElement).style.width = `${s}%`;
      return h("span", { class: `area-mini ${band(s)}` }, h("span", { class: "area-mini-line" }, h("b", {}, a.label), h("em", {}, String(s))), meter);
    })),
    h("span", { class: "note" }, "오늘 점수에서 분야마다 더하고 뺀 점수예요."));

  // 더 알아볼 것은 목록 세 묶음으로. 누르면 아래에서 창이 올라온다.
  const row = (mark: IconName, title: string, hint: string, go: (self: HTMLButtonElement) => void): HTMLButtonElement => {
    const b: HTMLButtonElement = button("", () => go(b), "more-row");
    b.append(h("span", { class: "more-mark" }, icon(mark)), h("span", { class: "more-text" }, h("b", {}, title), h("small", {}, hint)), icon("go"));
    return b;
  };
  const group = (title: string, ...rows: HTMLElement[]) => h("section", { class: "card more-group" }, h("h2", {}, title), ...rows);
  const next = days[i + 1];
  const evening = new Date().getHours() >= EVENING;
  const showTomorrow = () => void openTomorrow(profile.name, next, moons[i + 1], chart.yong);
  // 저녁에는 첫 카드 바로 아래에, 낮에는 목록 안에 둔다.
  const tomorrowCard = next && evening ? button("", showTomorrow, "card tomorrow-card") : null;
  tomorrowCard?.append(h("small", {}, "내일 미리 보기 ›"), h("b", {}, next.summary), h("span", {}, `${next.score}점 · ${softLevel(next.score)}`));
  const purposeCard = card("오늘 이런 일은 어때요?", purposeFacts(days[i],
    fact("이사·집수리", moons[i].sonless ? "좋아요" : "보통", moons[i].sonless ? "손 없는 날" : "손 있는 날", moons[i].sonless)));
  const luckNodes = [
    ...(todayLink(chart)?.match ? [card("오늘의 기운", h("p", { class: "today-link" }, todayLink(chart)!.text))] : []),
    fillCard(chart), luckyCard(chart.yong),
  ].filter((n): n is HTMLElement => !!n);

  const knowGroup = group("내 운세 더 알아보기",
    ...(next && !evening ? [row("spark", "내일 미리 보기", "내일 한 줄과 챙길 것", showTomorrow)] : []),
    row("clear", "시간대별 흐름", "좋은 시간 · 조심할 시간", () => sheet("시간대별 흐름", hoursCard(chart.hours))),
    row("week", "이번 주 흐름", "7일 막대 · 오늘의 달력 · 좋은 날", (self) => {
      self.disabled = true;
      void extraCards(days, moons, i, profile).then((extra) => {
        self.disabled = false;
        sheet("이번 주 흐름", weekCard(week, t.date), purposeCard, ...extra);
      }).catch((error) => {
        self.disabled = false;
        toast((error as Error).message);
      });
    }),
    row("star", "오늘의 기운 · 행운", "색 · 숫자 · 방향 · 채우면 좋은 것", () => sheet("오늘의 기운 · 행운", ...luckNodes)));
  const tryGroup = group("해 보기",
    row("spark", "오늘의 나", selfType.title, () => openType(mascot.image, profile.name, selfType, say.why, mascot.name, streakCount)),
    row("cookie", "포춘쿠키", state.cookies[profile.id] === localDate() ? "오늘 열었어요" : "한마디 뽑기",
      () => sheet(`${profile.name}님의 포춘쿠키`, cookieCard(profile))),
    row("chat", "오늘의 한마디 다시 보기", "내일의 내가 보낸 덕담", () => sheet("내일의 내가 보낸 한마디", ...wishBody())),
    row("love", "오늘 안부 보내기", "잘 지낸다고 가족에게", () => hello()));
  const recordGroup = group("기록",
    row("reading", "운세 일기", "오늘 기분 남기기", () => sheet("운세 일기", diaryCard(profile, score))),
    row("calendar", "다가오는 절기·명절", seasons[0] ? `${seasons[0].name} ${seasons[0].dday === 0 ? "오늘" : `${seasons[0].dday}일 남음`}` : "절기와 명절 보기",
      () => sheet("다가오는 절기·명절", h("ul", { class: "days" }, ...seasons.map((s) =>
        h("li", {}, h("strong", {}, `${s.kind} · ${s.name}`), h("span", { class: "dday" }, s.dday === 0 ? "오늘" : `${s.dday}일 남음`), h("p", {}, niceDate(s.date))))))));

  // 신년운세는 10~2월에만, 얇은 띠로. 닫으면 올해는 다시 보이지 않는다.
  const month = new Date().getMonth();
  const stripYear = reportYear();
  const strip = (month < 2 || month >= 9) && state.newYearHidden !== stripYear
    ? h("div", { class: "newyear-strip" },
      button(`${stripYear}년 신년운세 ${month >= 9 ? "미리 보기" : "보기"} ›`, () => openReading("year", stripYear), "strip-go"),
      button("×", () => {
        state.newYearHidden = stripYear;
        save();
        strip?.remove();
      }, "strip-x"))
    : null;
  strip?.querySelector(".strip-x")?.setAttribute("aria-label", "신년운세 안내 숨기기");
  const backupBox = backup ? h("section", { class: "backup-box" }, h("h2", {}, "가족 정보 챙기기"), backup) : null;

  // 「아주 크게」에서는 「해 보세요」가 첫 화면에 보이도록 신년운세 띠를 점수 아래에 둔다.
  const big = document.documentElement.dataset.size === "xlarge";
  return [h("div", { class: "today-main" }, head, big ? null : strip, hero, big ? strip : null, ...(tomorrowCard ? [tomorrowCard] : []), areasCard, knowGroup, tryGroup, recordGroup, backupBox)];
}
