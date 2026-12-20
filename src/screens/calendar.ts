import { COLOR_KEY } from "../paint";
import { bandOf } from "../text";
import { saveCalendar, type Occurrence } from "../calendar-file";
import { chartFor, type DayRow } from "../chart";
import { call } from "../engine";
import { niceDate, purposeFacts } from "../facts";
import { NEUTRAL_MIN } from "../grade";
import { hasHolidayList, holidayName } from "../holidays";
import { activeProfile, localDate, newId, save, state, type Anniversary } from "../store";
import { button, card, choices, field, h, select, sheet, toast } from "../ui";

type LunarRow = { date: string; lunar_month: number; lunar_day: number; sonless: boolean; term: string | null; lunar_name: string | null };
type Upcoming = Anniversary & { next: string; dday: number };

const PURPOSES: [string, string][] = [
  // 한 줄에 다 들어가도록 짧게 쓴다. 자세한 이름은 날짜 상세 창에 나온다.
  ["all", "전체"], ["sonless", "손 없는 날"], ["contract", "계약"],
  ["meeting", "만남"], ["present", "부탁"], ["rest", "휴식"],
];
const WEEK = "일월화수목금토";
let purpose = "all";
let cursor: Date | null = null;
let picked = "";
/** 견줘 볼 날짜 후보 (최대 3개) */
let candidates: DayRow[] = [];
let owner = "";
/** 마지막으로 요청한 달력만 화면에 넣는다. */
let latest = 0;

/** 다른 화면에서 달력을 새로 열면 이번 달 오늘부터 보여 준다. */
export function resetCalendar(): void {
  cursor = null;
  picked = "";
}

const isGood = (grade: string) => grade === "good" || grade === "great";

function marked(day: DayRow, lunar: LunarRow): boolean {
  if (purpose === "all") return isGood(day.grade);
  if (purpose === "sonless") return lunar.sonless;
  return isGood(day.purposes[purpose]?.grade ?? "");
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const dday = (date: string, today: string) => {
  const n = daysBetween(today, date);
  return n === 0 ? "오늘" : n > 0 ? `D-${n}` : "";
};
const weekday = (date: string) => WEEK[new Date(`${date}T12:00:00`).getDay()];
/** 좁은 칸에 들어갈 만큼 줄인 이름 */
const short = (name: string) => ({ "부처님오신날": "부처님", "대체공휴일": "대체휴일", "지방선거일": "선거일", "새해 첫날": "새해", "정월대보름": "대보름", "설 연휴": "설연휴", "추석 연휴": "추석연휴" })[name]
  ?? name.split(" ").at(-1)!.slice(0, 4);

async function monthCard(): Promise<HTMLElement> {
  if (owner !== activeProfile()!.id) [owner, candidates] = [activeProfile()!.id, []];
  cursor ??= new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const year = cursor.getFullYear();
  const month = cursor.getMonth() + 1;
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const [chart, lunar, upcoming] = await Promise.all([
    chartFor(activeProfile()!, year, month),
    call<LunarRow[]>("month", { year, month }),
    call<Upcoming[]>("anniversaries", { items: state.anniversaries, today: first }),
  ]);
  const days = chart.month_calendar.days;
  const today = localDate();
  if (!days.some((d) => d.date === picked)) picked = days.some((d) => d.date === today) ? today : days[0].date;

  // 그날의 이름: 쉬는 날, 가족 생신·제사, 명절, 절기 순서.
  const names = days.map((d, i) => {
    const off = holidayName(d.date, lunar[i].lunar_name);
    const family = upcoming.filter((a) => a.next === d.date).map((a) => a.title);
    const extra = [lunar[i].lunar_name, lunar[i].term].filter((n): n is string => !!n && n !== off);
    return { off, family, all: [...(off ? [off] : []), ...family, ...extra] };
  });
  // 「점수만」은 「전체」를 한 번 더 눌렀을 때. 색 바탕과 ◎을 빼고 날짜와 점수만 보인다.
  const plain = purpose === "all" && state.calendarPlain;
  const scoreOfDay = (d: DayRow) => (d.purposes[purpose] ?? d).score;

  const compare = h("div", {});
  const showCompare = () => {
    const rows = candidates.map((d) => ({ d, r: d.purposes?.[purpose] ?? d }));
    const best = Math.max(...rows.map((x) => x.r.score));
    compare.replaceChildren(...(rows.length ? [
      h("h3", {}, "날짜 견주기"),
      h("ul", { class: "days" }, ...rows.map(({ d, r }) =>
        h("li", {},
          h("strong", {}, `${Number(d.date.slice(5, 7))}월 ${Number(d.date.slice(8))}일 (${d.weekday})`),
          h("span", { class: "dday" }, `${r.score}점`),
          h("p", {}, `${r.tone_label}${rows.length > 1 && r.score === best ? " · 후보 중 가장 좋아요" : ""}`),
          button("빼기", () => { candidates = candidates.filter((x) => x.date !== d.date); showCompare(); }, "btn text")))),
    ] : []));
  };
  // 목적별 풀이와 견주기 담기는 아래에서 올라오는 창에서 본다.
  const openDetail = () => {
    const i = days.findIndex((d) => d.date === picked);
    const d = days[i];
    const l = lunar[i];
    // 목적을 골랐으면 달력 표시와 같은 목적별 등급을 보여준다.
    const rating = d.purposes[purpose] ?? d;
    const close = sheet(`${month}월 ${i + 1}일 (${d.weekday})`,
      h("div", { class: "day-detail" },
        h("p", { class: "note" }, `음력 ${l.lunar_month}월 ${l.lunar_day}일${l.sonless ? " · 손 없는 날" : ""}`),
        h("p", { class: "lead" }, `${rating.tone_label} (${rating.score}점)`),
        h("p", {}, d.summary),
        purposeFacts(d),
        button("비교에 담기", () => {
          close(); // 창이 열려 있으면 안내 말이 가려진다.
          if (candidates.some((x) => x.date === d.date)) return toast("이미 담은 날짜예요.");
          if (candidates.length >= 3) return toast("세 날짜까지 견줄 수 있어요.");
          candidates.push(d);
          showCompare();
          toast("담았어요. 달력 아래에서 견줄 수 있어요.");
        }, "btn big secondary")));
  };

  // 누른 날의 설명은 달력 바로 아래 칸에서 바뀐다.
  const panel = h("div", { class: "day-panel" });
  panel.setAttribute("aria-live", "polite");
  const showPanel = () => {
    const i = days.findIndex((d) => d.date === picked);
    const d = days[i];
    const l = lunar[i];
    const rating = d.purposes[purpose] ?? d;
    const left = dday(d.date, today);
    panel.replaceChildren(
      h("h3", {}, `${month}월 ${i + 1}일 (${d.weekday})${left ? ` · ${left}` : ""}`),
      h("p", { class: "note" }, [`음력 ${l.lunar_month}월 ${l.lunar_day}일`, l.sonless ? "손 없는 날" : "", ...names[i].all].filter(Boolean).join(" · ")),
      h("p", { class: "lead" }, `${rating.tone_label} (${rating.score}점)`),
      h("p", {}, d.summary),
      button("자세히 · 날짜 견주기", openDetail, "btn big secondary"));
  };

  const cells: HTMLButtonElement[] = [];
  const pick = (i: number) => {
    picked = days[i].date;
    cells.forEach((c, n) => (n === i ? c.setAttribute("aria-current", "date") : c.removeAttribute("aria-current")));
    showPanel();
    panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  const grid = h("div", { class: "grid" }, ...[...WEEK].map((w, i) => h("span", { class: `week${i === 0 ? " sun" : i === 6 ? " sat" : ""}` }, w)));
  grid.setAttribute("data-no-swipe", "");
  const start = new Date(year, month - 1, 1).getDay();
  for (let i = 0; i < start; i++) grid.append(h("span", {}));
  days.forEach((d, i) => {
    const score = scoreOfDay(d);
    const good = marked(d, lunar[i]);
    const recommend = good && d.date >= today; // 지난 날은 추천 표시를 하지 않는다.
    const wd = (start + i) % 7;
    const { off, family, all } = names[i];
    const label = off ?? family[0] ?? all[0] ?? "";
    const cell: HTMLButtonElement = button("", () => pick(i), ["cell",
      // 「점수만」은 모든 날을 점수에 맞는 색(좋음·보통·조심)으로 칠한다.
      plain ? { good: "good", mid: "mid", care: "care" }[bandOf(score)] : good ? "good" : score < NEUTRAL_MIN ? "care" : "",
      d.date < today ? "gone" : "", d.date === today ? "today" : "",
      off || wd === 0 ? "sun" : wd === 6 ? "sat" : ""].filter(Boolean).join(" "));
    // 점수는 고른 목적의 점수를 보여, 상세 창과 같은 값이 된다. 손 없는 날은 그날의 종합 점수다.
    cell.append(h("span", { class: "d" }, String(i + 1)), h("small", {}, String(score)),
      h("span", { class: `cal-tag${!off && family.length ? " family" : ""}` }, label ? short(label) : ""));
    if (recommend && !plain) cell.append(h("em", {}, "◎"));
    cell.setAttribute("aria-label", [`${i + 1}일 ${score}점`, recommend && !plain ? "추천" : "", ...all].filter(Boolean).join(" "));
    if (d.date === picked) cell.setAttribute("aria-current", "date");
    cells.push(cell);
    grid.append(cell);
  });
  showPanel();
  showCompare();

  const redraw = async () => {
    const mine = ++latest;
    try {
      const next = await monthCard();
      // 다른 화면으로 가서 이 달력이 사라졌으면 늦게 온 결과를 놓지 않는다.
      if (mine === latest && section.isConnected) section.replaceWith(next);
    } catch (error) {
      toast((error as Error).message);
    }
  };
  const show = (next: Date) => {
    if (next.getFullYear() < 1901 || next.getFullYear() > 2049) return toast("1901년부터 2049년까지 볼 수 있어요.");
    cursor = next;
    void redraw();
  };
  const move = (step: number) => show(new Date(year, month - 1 + step, 1));
  const arrow = (mark: string, name: string, step: number) => {
    const b = button(mark, () => move(step), "btn secondary");
    b.setAttribute("aria-label", name);
    return b;
  };

  // 달력을 좌우로 쓸면 달이 넘어간다.
  let from: { x: number; y: number } | null = null;
  grid.addEventListener("touchstart", (e) => {
    from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  grid.addEventListener("touchend", (e) => {
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    from = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    e.preventDefault();
    move(dx < 0 ? 1 : -1);
  });

  const best = days.map((d, i) => ({ d, i })).filter(({ d, i }) => d.date > today && marked(d, lunar[i]))
    .sort((a, b) => scoreOfDay(b.d) - scoreOfDay(a.d) || a.i - b.i).slice(0, 3);
  const bestBox = h("div", { class: "best-days" },
    h("p", {}, h("b", {}, "앞으로 좋은 날"), best.length ? " · 누르면 그 날짜로" : ""),
    best.length
      ? h("div", {}, ...best.map(({ d, i }) => {
        const b = button("", () => pick(i), "best-day");
        b.append(h("span", {}, `${i + 1}일 (${weekday(d.date)})`), h("b", {}, `${scoreOfDay(d)}점`));
        return b;
      }))
      : h("p", { class: "note" }, "이 달에는 남은 추천일이 없어요. 다른 달을 넘겨 보세요."));

  const events = days.flatMap((d, i) => names[i].all.map((name) => ({ d, i, name })));
  const eventList = events.length ? h("details", { class: "month-events", open: true },
    h("summary", {}, "이 달의 절기·명절·휴일"),
    h("ul", { class: "days" }, ...events.map(({ d, i, name }) =>
      h("li", {}, h("strong", {}, `${i + 1}일 (${weekday(d.date)}) ${name}`), dday(d.date, today) ? h("span", { class: "dday" }, dday(d.date, today)) : null)))) : null;

  const thisMonth = today.startsWith(first.slice(0, 7));
  const picker = choices("목적", PURPOSES, purpose, (v) => {
    // 「전체」를 다시 누르면 「점수만」과 번갈아 바뀐다. 다른 것을 고르면 색 표시가 돌아온다.
    state.calendarPlain = v === "all" && purpose === "all" && !state.calendarPlain;
    save();
    purpose = v;
    void redraw();
  });
  if (plain) {
    picker.firstElementChild!.textContent = "점수만";
    picker.firstElementChild!.classList.add("plain");
  }

  // 「아주 크게」에서는 날짜가 첫 화면에 보이도록 「앞으로 좋은 날」을 날짜 설명 아래로 내린다.
  const large = document.documentElement.dataset.size === "xlarge";
  const section: HTMLElement = h("section", { class: plain ? "month plain" : "month" },
    h("div", { class: "month-nav" },
      arrow("◀", "이전 달", -1),
      h("div", {}, h("strong", {}, `${year}년 ${month}월`),
        thisMonth ? null : button("오늘로", () => { picked = ""; show(new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 1)); }, "btn text")),
      arrow("▶", "다음 달", 1)),
    picker,
    large ? null : bestBox,
    grid,
    h("p", { class: "cal-key" }, ...(plain ? COLOR_KEY.map(([from, text]) => h("span", { class: bandOf(from) }, text))
      : [h("span", { class: "good" }, "좋은 날 ◎"), h("span", {}, "보통"), h("span", { class: "care" }, "조심")]), h("span", { class: "off" }, "빨간 글씨 = 휴일"),
      !plain && days[0].date < today ? h("span", { class: "gone-key" }, "바탕 없음 = 지난 날") : null),
    purpose === "sonless" ? h("p", { class: "note" }, "◎ 손 없는 날: 음력 끝자리가 9·0인 날 (이사·집수리에 많이 골라요)") : null,
    hasHolidayList(year) ? null : h("p", { class: "note" }, "이 해는 대체공휴일·선거일이 달력에 빠져 있어요."),
    panel,
    compare,
    large ? bestBox : null,
    eventList);
  return section;
}

async function familyCard(changed: () => void, open = false): Promise<HTMLElement> {
  const rows = await call<Upcoming[]>("anniversaries", { items: state.anniversaries, today: localDate() });
  const draft: Anniversary = { id: "", title: "", month: 1, day: 1, calendar: "lunar" };
  const range = (n: number, unit: string): [string, string][] => Array.from({ length: n }, (_, i) => [String(i + 1), `${i + 1}${unit}`]);
  const name = h("input", { type: "text", maxLength: 20, placeholder: "예: 아버님 제사" });
  const redraw = async () => {
    changed();
    section.replaceWith(await familyCard(changed));
  };

  const list = rows.map((r) => h("li", {},
    h("strong", {}, r.title),
    h("span", { class: "dday" }, r.dday === 0 ? "오늘" : `${r.dday}일 남음`),
    h("p", {}, `${r.calendar === "lunar" ? "음력" : "양력"} ${r.month}월 ${r.day}일 → 다음 날짜 ${niceDate(r.next)}`),
    button("지우기", () => {
      if (!confirm(`'${r.title}'을(를) 지울까요?`)) return;
      state.anniversaries = state.anniversaries.filter((a) => a.id !== r.id);
      save();
      void redraw();
    }, "btn text")));

  const toPhone = async () => {
    try {
      saveCalendar(await call<Occurrence[]>("anniversaries", { items: state.anniversaries, today: localDate(), count: 10 }));
      toast("달력 파일을 저장했어요. 파일을 열어 달력에 추가하세요.");
    } catch (error) {
      toast((error as Error).message);
    }
  };

  const section: HTMLElement = card("가족 생신·제사",
    list.length ? h("ul", { class: "days" }, ...list) : h("p", {}, "음력 날짜를 한 번 넣어 두면 해마다 양력 날짜를 알려드려요."),
    list.length ? button("📅 휴대폰 달력에 넣기", () => void toPhone(), "btn big secondary") : null,
    list.length ? h("p", { class: "note" }, "앞으로 10번의 날짜가 전날·당일 알림과 함께 들어가요. 여기서 지워도 휴대폰 달력에는 남아요.") : null,
    h("details", { open },
      h("summary", {}, "＋ 날짜 추가"),
      field("이름", name),
      choices<Anniversary["calendar"]>("달력", [["lunar", "음력"], ["solar", "양력"]], draft.calendar, (v) => (draft.calendar = v)),
      field("월", select(range(12, "월"), "1", (v) => (draft.month = Number(v)))),
      field("일", select(range(31, "일"), "1", (v) => (draft.day = Number(v)))),
      button("저장", () => {
        if (!name.value.trim()) return toast("이름을 적어 주세요.");
        const max = draft.calendar === "lunar" ? 30 : new Date(2028, draft.month, 0).getDate();
        if (draft.day > max) return toast(`${draft.month}월은 ${max}일까지 있어요.`);
        state.anniversaries.push({ ...draft, id: newId(), title: name.value.trim() });
        save();
        void redraw();
      }, "btn big")));
  return section;
}

export async function renderCalendar(): Promise<HTMLElement[]> {
  let month = await monthCard();
  const changed = () => {
    const mine = ++latest;
    const old = document.querySelector<HTMLElement>("section.month");
    void monthCard().then((next) => {
      if (mine === latest && old?.isConnected) old.replaceWith((month = next));
    }).catch((error) => toast((error as Error).message));
  };
  return [month, await familyCard(changed)];
}
