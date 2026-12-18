import { saveCalendar, type Occurrence } from "../calendar-file";
import { chartFor, type DayRow } from "../chart";
import { call } from "../engine";
import { niceDate, purposeFacts } from "../facts";
import { activeProfile, localDate, newId, save, state, type Anniversary } from "../store";
import { button, card, choices, field, h, select, sheet, toast } from "../ui";

type LunarRow = { date: string; lunar_month: number; lunar_day: number; sonless: boolean };
type Upcoming = Anniversary & { next: string; dday: number };

const PURPOSES: [string, string][] = [
  ["all", "전체"], ["sonless", "손 없는 날"], ["contract", "계약·큰 결정"],
  ["meeting", "만남·상의"], ["present", "부탁·말하기"], ["rest", "휴식·정리"],
];
let purpose = "all";
let cursor: Date | null = null;
let picked = "";
/** 견줘 볼 날짜 후보 (최대 3개) */
let candidates: DayRow[] = [];
let owner = "";
/** 마지막으로 요청한 달력만 화면에 넣는다. */
let latest = 0;

const isGood = (grade: string) => grade === "good" || grade === "great";

function marked(day: DayRow, lunar: LunarRow): boolean {
  if (purpose === "all") return isGood(day.grade);
  if (purpose === "sonless") return lunar.sonless;
  return isGood(day.purposes[purpose]?.grade ?? "");
}

async function monthCard(): Promise<HTMLElement> {
  if (owner !== activeProfile()!.id) [owner, candidates] = [activeProfile()!.id, []];
  cursor ??= new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const year = cursor.getFullYear();
  const month = cursor.getMonth() + 1;
  const [chart, lunar] = await Promise.all([
    chartFor(activeProfile()!, year, month),
    call<LunarRow[]>("month", { year, month }),
  ]);
  const days = chart.month_calendar.days;
  const today = localDate();
  if (!days.some((d) => d.date === picked)) picked = days.some((d) => d.date === today) ? today : days[0].date;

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
  // 누른 날의 설명은 아래에서 올라오는 창에 보여, 밀지 않고 바로 읽는다.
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

  const grid = h("div", { class: "grid" }, ...["일", "월", "화", "수", "목", "금", "토"].map((w) => h("span", { class: "week" }, w)));
  for (let i = 0; i < new Date(year, month - 1, 1).getDay(); i++) grid.append(h("span", {}));
  days.forEach((d, i) => {
    const good = d.date >= today && marked(d, lunar[i]); // 지난 날은 추천 표시를 하지 않는다.
    const cell: HTMLButtonElement = button("", () => {
      picked = d.date;
      grid.querySelector("[aria-current]")?.removeAttribute("aria-current");
      cell.setAttribute("aria-current", "date");
      openDetail();
    }, `cell${good ? " good" : ""}${d.date === today ? " today" : ""}`);
    // 점수는 고른 목적의 점수를 보여, 상세 창과 같은 값이 된다. 손 없는 날은 그날의 종합 점수다.
    const score = (d.purposes[purpose] ?? d).score;
    cell.append(h("span", { class: "d" }, String(i + 1)), h("small", {}, String(score)));
    if (good) cell.append(h("em", {}, "◎"));
    cell.setAttribute("aria-label", `${i + 1}일 ${score}점${good ? " 추천" : ""}`);
    if (d.date === picked) cell.setAttribute("aria-current", "date");
    grid.append(cell);
  });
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
  const move = (step: number) => () => {
    const next = new Date(year, month - 1 + step, 1);
    if (next.getFullYear() < 1901 || next.getFullYear() > 2049) return toast("1901년부터 2049년까지 볼 수 있습니다.");
    cursor = next;
    void redraw();
  };
  const section: HTMLElement = card("좋은 날 고르기",

    choices("목적", PURPOSES, purpose, (v) => {
      purpose = v;
      void redraw();
    }),
    h("div", { class: "month-nav" },
      button("◀ 이전", move(-1), "btn secondary"),
      h("strong", {}, `${year}년 ${month}월`),
      button("다음 ▶", move(1), "btn secondary")),
    grid,
    h("p", { class: "note" }, purpose === "sonless"
      ? "◎ 손 없는 날: 음력 끝자리가 9·0인 날 (이사·집수리에 많이 고릅니다)"
      : "칸 아래 숫자는 점수예요. ◎ 표시가 추천하는 날입니다. 날짜를 누르면 설명이 나옵니다."),
    compare);
  section.classList.add("month");
  return section;
}

async function familyCard(open = false): Promise<HTMLElement> {
  const rows = await call<Upcoming[]>("anniversaries", { items: state.anniversaries, today: localDate() });
  const draft: Anniversary = { id: "", title: "", month: 1, day: 1, calendar: "lunar" };
  const range = (n: number, unit: string): [string, string][] => Array.from({ length: n }, (_, i) => [String(i + 1), `${i + 1}${unit}`]);
  const name = h("input", { type: "text", maxLength: 20, placeholder: "예: 아버님 제사" });
  const redraw = async () => section.replaceWith(await familyCard());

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
      toast("달력 파일을 저장했습니다. 파일을 열어 달력에 추가하세요.");
    } catch (error) {
      toast((error as Error).message);
    }
  };

  const section: HTMLElement = card("가족 생신·제사",
    list.length ? h("ul", { class: "days" }, ...list) : h("p", {}, "음력 날짜를 한 번 넣어 두면 해마다 양력 날짜를 알려드립니다."),
    list.length ? button("📅 휴대폰 달력에 넣기", () => void toPhone(), "btn big secondary") : null,
    list.length ? h("p", { class: "note" }, "앞으로 10번의 날짜가 전날·당일 알림과 함께 들어갑니다. 여기서 지워도 휴대폰 달력에는 남습니다.") : null,
    h("details", { open },
      h("summary", {}, "＋ 날짜 추가"),
      field("이름", name),
      choices<Anniversary["calendar"]>("달력", [["lunar", "음력"], ["solar", "양력"]], draft.calendar, (v) => (draft.calendar = v)),
      field("월", select(range(12, "월"), "1", (v) => (draft.month = Number(v)))),
      field("일", select(range(31, "일"), "1", (v) => (draft.day = Number(v)))),
      button("저장", () => {
        if (!name.value.trim()) return toast("이름을 적어 주세요.");
        const max = draft.calendar === "lunar" ? 30 : new Date(2028, draft.month, 0).getDate();
        if (draft.day > max) return toast(`${draft.month}월은 ${max}일까지 있습니다.`);
        state.anniversaries.push({ ...draft, id: newId(), title: name.value.trim() });
        save();
        void redraw();
      }, "btn big")));
  return section;
}

export async function renderCalendar(): Promise<HTMLElement[]> {
  return [await monthCard(), await familyCard()];
}
