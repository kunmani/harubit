/** 운세 일기 — 오늘이 어땠는지 적어 두고 점수와 견준다. 이 휴대폰에만 저장. */
import { niceDate } from "./facts";
import { localDate, save, state, type Mood, type Profile } from "./store";
import { arrowButton, button, card, h, toast } from "./ui";

export const MOODS: Record<Mood, string> = { good: "좋았어요", soso: "보통", hard: "힘들었어요" };

function monthReview(book: Record<string, { mood: Mood; memo: string; score: number }>): { root: HTMLElement; draw: () => void } {
  let cursor = new Date();
  cursor = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const root = h("div", { class: "diary-month" });
  const draw = () => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const count = new Date(year, month + 1, 0).getDate();
    const rows = Array.from({ length: count }, (_, index) => {
      const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(index + 1).padStart(2, "0")}`;
      return { date, day: index + 1, entry: book[date] };
    });
    const saved = rows.filter((row) => row.entry);
    const average = saved.length
      ? Math.round(saved.reduce((sum, row) => sum + row.entry!.score, 0) / saved.length)
      : null;
    const note = h("p", { class: "diary-note", ariaLive: "polite" }, saved.length
      ? `${saved.length}일 기록 · 운세 평균 ${average}점`
      : "이달에 남긴 기록이 아직 없어요.");
    const grid = h("div", { class: "diary-grid" },
      ...["일", "월", "화", "수", "목", "금", "토"].map((day) => h("span", { class: "diary-weekday" }, day)),
      ...Array.from({ length: cursor.getDay() }, () => h("span", { class: "diary-day empty" })),
      ...rows.map(({ date, day, entry }) => {
        const cell = h("button", {
          type: "button",
          class: `diary-day${entry ? ` mood-${entry.mood}` : ""}${date === localDate() ? " today" : ""}`,
          onclick: () => {
            note.textContent = entry
              ? `${day}일 · ${MOODS[entry.mood]} · 운세 ${entry.score}점${entry.memo ? ` · ${entry.memo}` : ""}`
              : `${day}일에는 기록이 없어요.`;
          },
        }, h("b", {}, String(day)), entry ? h("small", {}, `${entry.score}점`) : h("span", {}, "·"), entry ? h("i", {}, MOODS[entry.mood]) : null);
        cell.setAttribute("aria-label", entry
          ? `${month + 1}월 ${day}일, ${MOODS[entry.mood]}, ${entry.score}점${entry.memo ? `, ${entry.memo}` : ""}`
          : `${month + 1}월 ${day}일, 기록 없음`);
        return cell;
      }));
    const now = new Date();
    const next = arrowButton("next", "다음 달", () => {
      cursor = new Date(year, month + 1, 1);
      draw();
    });
    next.disabled = year === now.getFullYear() && month === now.getMonth();
    root.replaceChildren(
      h("div", { class: "diary-month-title" },
        arrowButton("prev", "이전 달", () => {
          cursor = new Date(year, month - 1, 1);
          draw();
        }),
        h("strong", {}, `${year}년 ${month + 1}월`),
        next),
      grid,
      note);
  };
  draw();
  return { root, draw };
}

export function diaryCard(profile: Profile, score: number, onSaved?: () => void): HTMLElement {
  const book = state.diary[profile.id] ?? {};
  const today = localDate();
  let mood: Mood | null = book[today]?.mood ?? null;
  const memo = h("input", { type: "text", maxLength: 60, value: book[today]?.memo ?? "", placeholder: "한 줄 메모 (안 써도 돼요)", ariaLabel: "한 줄 메모" });
  const history = h("div", {});
  const calendar = monthReview(book);

  const drawHistory = () => {
    const rows = Object.entries(book).sort(([a], [b]) => b.localeCompare(a));
    const average = (m: Mood) => {
      const picked = rows.filter(([, v]) => v.mood === m);
      return picked.length ? `${MOODS[m]} ${picked.length}번 · 평균 ${Math.round(picked.reduce((sum, [, v]) => sum + v.score, 0) / picked.length)}점` : null;
    };
    history.replaceChildren(rows.length
      ? h("details", {},
          h("summary", {}, `지난 기록 ${rows.length}일`),
          ...(["good", "soso", "hard"] as const).map(average).filter((t): t is string => !!t).map((t) => h("p", { class: "note" }, t)),
          h("ul", { class: "days" }, ...rows.slice(0, 30).map(([date, v]) =>
            h("li", {}, h("strong", {}, niceDate(date)), h("span", { class: "dday" }, `${v.score}점`), h("p", {}, `${MOODS[v.mood]}${v.memo ? ` · ${v.memo}` : ""}`)))))
      : "");
  };

  const buttons: HTMLButtonElement[] = (Object.keys(MOODS) as Mood[]).map((m) => {
    const b: HTMLButtonElement = button(MOODS[m], () => {
      mood = m;
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === b));
    }, "choice");
    b.setAttribute("aria-pressed", String(mood === m));
    return b;
  });
  drawHistory();
  return card("운세 일기",
    h("p", {}, "오늘 하루는 어땠나요?"),
    h("div", { class: "choices" }, ...buttons),
    memo,
    button("일기 저장", () => {
      if (!mood) return toast("오늘이 어땠는지 먼저 골라 주세요.");
      const entry = { mood, memo: memo.value.trim(), score };
      if (!save({ ...state, diary: { ...state.diary, [profile.id]: { ...book, [today]: entry } } })) return;
      book[today] = entry;
      state.diary[profile.id] = book;
      drawHistory();
      calendar.draw();
      toast("오늘의 기록을 남겼어요.");
      onSaved?.();
    }, "btn big"),
    h("details", { class: "diary-month-fold" },
      h("summary", {}, "기록 달력으로 보기"),
      calendar.root),
    history);
}
