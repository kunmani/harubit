/** 우리 가족 운세 지도 — 이번 달 챙길 사람, 모두에게 좋은 날, 한 해 지도. */
import { CAUTION_MIN, GOOD_MIN, GREAT_MIN, NEUTRAL_MIN } from "../grade";
import { sendFamilyCard } from "../card-image";
import { chartFor, homeAreas, type DayRow } from "../chart";
import { band, monthDay } from "../facts";
import { icon, withIcon } from "../icons";
import { BAND_COLOR, swatch } from "../paint";
import { share } from "../share";
import { activeProfile, localDate, state, type Profile } from "../store";
import { softLevel } from "../text";
import { button, card, h, toast } from "../ui";
import { familyRows } from "./family-manage";
import { profileForm } from "./profile";
import { reportYear } from "./newyear";

type AreaKey = "health" | "money" | "family" | "love" | "friend" | "work";

/** 흐름이 낮을 때 / 좋을 때의 한 줄 */
const CARE: Record<AreaKey, string> = {
  health: "몸을 살필 때예요", money: "지출을 조심할 때예요", family: "마음 쓸 일이 있는 때예요",
  love: "서운함이 생기기 쉬운 때예요", friend: "사람 일로 지치기 쉬운 때예요", work: "맡은 일이 버거울 수 있는 때예요",
};
const GOOD: Record<AreaKey, string> = {
  health: "기운이 좋은 달이에요", money: "돈 흐름이 좋은 달이에요", family: "집안일이 잘 풀리는 달이에요",
  love: "정이 깊어지는 달이에요", friend: "반가운 만남이 있는 달이에요", work: "하는 일이 잘 풀리는 달이에요",
};
/** 보낼 안부 — 받는 사람이 걱정하지 않도록 운세 이야기는 넣지 않는다. */
const MESSAGE: Record<AreaKey, string> = {
  health: "요즘 몸은 괜찮아요? 날이 추우니 따뜻하게 지내요.",
  money: "요즘 신경 쓰이는 일은 없어요? 필요하면 언제든 말해요.",
  family: "생각나서 연락했어요. 조만간 같이 밥 먹어요.",
  love: "늘 고마워요. 오늘 하루도 편안하길 바라요.",
  friend: "요즘 어떻게 지내요? 목소리 듣고 싶어요.",
  work: "요즘 하는 일은 할 만해요? 쉬엄쉬엄 해요.",
};

type Member = { p: Profile; score: number; nextScore: number; weak: AreaKey; strong: AreaKey; days: DayRow[]; year: number[] };

async function load(p: Profile, mapYear: number): Promise<Member> {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const [month, after, map] = await Promise.all([
    chartFor(p, now.getFullYear(), now.getMonth() + 1),
    chartFor(p, next.getFullYear(), next.getMonth() + 1),
    chartFor(p, mapYear, 1),
  ]);
  const un = month.month_un;
  const areas = homeAreas(un.areas)
    .map((a) => ({ key: a.key as AreaKey, score: un.advanced.areas.find((x) => x.key === a.key)?.score ?? un.advanced.score }))
    .sort((a, b) => a.score - b.score);
  if (!areas.length) throw new Error(`${p.name}님의 분야별 점수를 계산하지 못했어요.`);
  const days = [...month.month_calendar.days, ...after.month_calendar.days].filter((d) => d.date >= localDate()).slice(0, 30);
  if (!days.length) throw new Error(`${p.name}님의 날짜별 점수를 계산하지 못했어요.`);
  return {
    p,
    score: un.advanced.score,
    nextScore: after.month_un.advanced.score,
    weak: areas[0].key,
    strong: areas[areas.length - 1].key,
    days,
    year: map.year_un.months.map((m) => m.score),
  };
}

const avatar = (name: string, score: number) => {
  const mark = h("span", { class: `face ${band(score)}` }, [...name][0] ?? "");
  mark.setAttribute("aria-hidden", "true");
  return mark;
};

/** 흐름이 낮은 사람부터 */
function careCard(members: Member[]): HTMLElement {
  const viewer = activeProfile()!.id;
  const rows = [...members].sort((a, b) => a.score - b.score).map((m) => {
    const kind = m.score < NEUTRAL_MIN ? "care" : m.score >= GOOD_MIN ? "good" : "mid";
    const tag = kind === "care" ? "챙겨 주세요" : kind === "good" ? "좋은 달" : "무난해요";
    const line = kind === "good" ? GOOD[m.strong] : CARE[m.weak];
    const best = [...m.days].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date)).slice(0, 2);
    return h("li", { class: kind },
      avatar(m.p.name, m.score),
      h("div", {},
        h("p", {}, h("b", {}, `${m.p.name}님`), h("span", { class: `tag ${kind}` }, tag)),
        h("p", { class: "line" }, line),
        h("p", { class: "family-flow" }, `이번 달 ${softLevel(m.score)} → 다음 달 ${softLevel(m.nextScore)}`),
        h("p", { class: "line" }, `앞으로 30일 좋은 날: ${best.map((d) => `${monthDay(d.date)} ${d.score}점`).join(" · ")}`)),
      m.p.id === viewer ? null : withIcon(button("안부 보내기", () => void share(MESSAGE[kind === "good" ? m.strong : m.weak]), "btn secondary"), "share"));
  });
  return card(`${new Date().getMonth() + 1}월, 우리 가족`, h("ul", { class: "members" }, ...rows),
    h("p", { class: "note" }, "좋은 날은 앞으로 30일 중 점수가 높은 날을 참고로 보여 줍니다."));
}

/** 가장 낮은 사람의 점수가 높은 날일수록 모두에게 좋은 날이다. */
function togetherCard(members: Member[]): HTMLElement {
  const days = members[0].days.map((d) => {
    const scores = members.map((m) => ({ name: m.p.name, score: m.days.find((x) => x.date === d.date)?.score ?? 0 }));
    return { ...d, scores, low: Math.min(...scores.map((s) => s.score)), sum: scores.reduce((a, s) => a + s.score, 0) };
  });
  const best = days.sort((a, b) => b.low - a.low || b.sum - a.sum).slice(0, 3);
  const label = (d: (typeof best)[number]) => `${monthDay(d.date)} (${d.weekday})`;
  const weekend = best.find((d) => d.weekday === "토" || d.weekday === "일") ?? best[0];
  return card("모두에게 좋은 날",
    h("p", { class: "best-time" }, best[0].low >= NEUTRAL_MIN
      ? `가족 약속은 ${label(weekend)}이 좋아요.`
      : `앞으로 30일은 모두에게 꼭 맞는 날이 드물어요. 그중에는 ${label(weekend)}이 나아요.`),
    h("ul", { class: "days" }, ...best.map((d) => h("li", {},
      h("strong", {}, label(d)),
      h("p", { class: "chips" }, ...d.scores.map((s) => h("span", { class: `chip ${band(s.score)}` }, `${s.name} ${s.score}`)))))),
    withIcon(button("약속 날짜 보내기", () => void share(`우리 ${label(weekend)}에 같이 밥 먹을까요?`), "btn big"), "share"));
}

/** 지도 칸 색의 뜻 */
const legend = () => h("ul", { class: "map-legend" }, ...[GREAT_MIN, GOOD_MIN, NEUTRAL_MIN, CAUTION_MIN, 0].map((from) => {
  const dot = h("i", {}, swatch(BAND_COLOR[band(from)]));
  dot.setAttribute("aria-hidden", "true");
  return h("li", {}, dot, `${softLevel(from)} ${from ? `${from}점~` : `~${CAUTION_MIN - 1}점`}`);
}));

function mapCard(members: Member[], year: number): HTMLElement {
  const note = h("p", { class: "week-line" }, "칸을 누르면 설명이 나와요.");
  note.setAttribute("aria-live", "polite");
  const table = h("div", { class: "map" },
    h("span", {}),
    ...members.map((m) => h("b", { class: "map-name" }, m.p.name)));
  table.style.setProperty("--people", String(members.length));
  for (let month = 0; month < 12; month++) {
    table.append(h("span", { class: "map-month" }, `${month + 1}월`), ...members.map((m) => {
      const score = m.year[month];
      const cell = button(String(score), () => {
        table.querySelector("[aria-pressed='true']")?.setAttribute("aria-pressed", "false");
        cell.setAttribute("aria-pressed", "true");
        note.textContent = `${m.p.name}님의 ${month + 1}월: ${score}점 ${softLevel(score)}`;
      }, `map-cell ${band(score)}`);
      cell.setAttribute("aria-label", `${m.p.name} ${month + 1}월 ${score}점`);
      cell.setAttribute("aria-pressed", "false");
      return cell;
    }));
  }
  // 가족 모두의 점수가 가장 높은 달
  const sums = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, low: Math.min(...members.map((m) => m.year[i])), sum: members.reduce((a, m) => a + m.year[i], 0) }));
  const family = sums.sort((a, b) => b.low - a.low || b.sum - a.sum)[0].month;
  return card(`${year}년 우리 가족 지도`,
    h("p", { class: "best-time" }, `가족 여행이나 큰 행사는 ${family}월이 가장 좋아요.`),
    legend(),
    table,
    note,
    withIcon(button("지도를 그림으로 보내기", () => void sendFamilyCard({
      title: `${year}년 우리 가족 지도`,
      tip: `가족 행사는 ${family}월이 좋아요`,
      people: members.map((m) => ({ name: m.p.name, months: m.year })),
    }), "btn big"), "spark"),
    h("p", { class: "note" }, "그림에는 이름과 점수만 들어가고 생년월일은 들어가지 않아요."));
}

export async function renderFamily(): Promise<HTMLElement[]> {
  const root = h("div", { class: "family-content" });
  const editMember = (id: string | null) => {
    root.replaceChildren(
      button("◀ 돌아가기", () => dispatchEvent(new Event("redraw")), "btn secondary"),
      profileForm(state.profiles.find((p) => p.id === id) ?? null, () => {
        dispatchEvent(new Event("redraw"));
        toast(id === null ? "가족을 추가했어요." : "가족 정보를 고쳤어요.");
      }, true));
    scrollTo(0, 0);
  };
  const addMember = () => editMember(null);
  const add = withIcon(button("가족 추가", addMember, "btn family-add compact"), "friend");
  // 혼자일 때는 아래 안내 카드의 「가족 추가하기」 하나만 보인다.
  const management = card("가족 관리", h("p", { class: "note" }, "이름을 누르면 정보를 고치거나 지울 수 있어요."), ...familyRows(editMember),
    state.profiles.length < 2 ? null : add);
  management.classList.add("family-manage");
  root.append(management);

  if (state.profiles.length < 2) {
    root.append(h("section", { class: "card invite" },
      h("h2", {}, "가족을 넣으면 보여요"),
      h("ul", {},
        h("li", {}, "이번 달에 누구를 챙기면 좋은지"),
        h("li", {}, "가족 모두에게 좋은 약속 날짜"),
        h("li", {}, "열두 달 우리 가족 운세 지도")),
      withIcon(button("가족 추가하기", addMember, "btn big family-add"), "friend"),
      h("p", { class: "note privacy-line" }, icon("lock"), "생년월일은 이 휴대폰에만 저장돼요.")));
    return [root];
  }

  const year = reportYear();
  // 지도가 좁아지지 않게 여섯 명까지 보여준다.
  const shown = state.profiles.slice(0, 6);
  const loaded = await Promise.allSettled(shown.map((p) => load(p, year)));
  const members = loaded.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  const failed = shown.filter((_, index) => loaded[index].status === "rejected");
  if (failed.length) root.append(h("p", { class: "error" }, `${failed.map((p) => p.name).join(", ")}님의 운세를 계산하지 못했어요. 가족 관리에서 생년월일을 확인해 주세요.`));
  if (members.length < 2) {
    root.append(h("section", { class: "card invite" },
      h("h2", {}, "계산할 수 없는 가족이 있어요"),
      h("p", {}, "가족 관리에서 생년월일을 확인해 고쳐 주세요.")));
    return [root];
  }
  root.append(careCard(members), togetherCard(members), mapCard(members, year),
    ...(state.profiles.length > shown.length ? [h("p", { class: "note" }, "운세 비교와 좋은 날에는 먼저 넣은 여섯 분까지 보여요.")] : []));
  return [root];
}
