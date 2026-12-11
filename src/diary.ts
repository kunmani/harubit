/** 운세 일기 — 오늘이 어땠는지 적어 두고 점수와 견준다. 이 휴대폰에만 저장. */
import { niceDate } from "./facts";
import { localDate, save, state, type Mood, type Profile } from "./store";
import { button, card, h, toast } from "./ui";

export const MOODS: Record<Mood, string> = { good: "좋았어요", soso: "보통", hard: "힘들었어요" };

export function diaryCard(profile: Profile, score: number): HTMLElement {
  const book = (state.diary[profile.id] ??= {});
  const today = localDate();
  let mood: Mood | null = book[today]?.mood ?? null;
  const memo = h("input", { type: "text", maxLength: 60, value: book[today]?.memo ?? "", placeholder: "한 줄 메모 (안 써도 돼요)", ariaLabel: "한 줄 메모" });
  const history = h("div", {});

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
      book[today] = { mood, memo: memo.value.trim(), score };
      save();
      drawHistory();
      toast("오늘의 기록을 남겼어요.");
    }, "btn big"),
    history);
}
