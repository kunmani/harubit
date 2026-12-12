/** 하루에 한 문제. 맞힌 기록은 이 휴대폰에만 남긴다. */
import { QUESTIONS } from "./quiz-data";
import { localDate } from "./store";
import { button, card, h, toast } from "./ui";
import { track } from "./usage";

const KEY = "harubit.quiz";
type Saved = { date: string; pick: number; days: number; right: number };

function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "") as Saved;
    if (typeof s.date === "string" && Number.isInteger(s.pick) && s.pick >= 0 && s.pick < 3 &&
        Number.isInteger(s.days) && s.days >= 0 && Number.isInteger(s.right) && s.right >= 0 && s.right <= s.days) return s;
  } catch {
    // 기록이 없거나 깨졌으면 처음부터 센다.
  }
  return { date: "", pick: 0, days: 0, right: 0 };
}

export function dailyQuiz(): HTMLElement {
  const today = localDate();
  const day = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000);
  // 가까운 날에 같은 갈래가 몰리지 않게 건너뛰며 고른다.
  // 건너뛰는 칸 수가 문제 수의 약수면 몇 문제만 돌기 때문에, 겹치지 않는 소수를 쓴다.
  const step = QUESTIONS.length % 11 ? 11 : 13;
  const [ask, ...rest] = QUESTIONS[(day * step) % QUESTIONS.length];
  const why = rest.pop()!;
  const answer = rest[0];
  const options = rest.map((_, i) => rest[(i + day) % rest.length]);
  const box = h("div", {});

  const draw = () => {
    const saved = load();
    const done = saved.date === today;
    const picked = done ? options[saved.pick] : "";
    const result = h("p", { class: "quiz-result" }, done ? (picked === answer ? "맞았어요! " : `아쉬워요. 답은 「${answer}」예요. `) : "");
    result.setAttribute("aria-live", "polite");
    box.replaceChildren(
      h("p", { class: "lead" }, ask),
      h("div", { class: "quiz-options" }, ...options.map((text, i) => {
        const b = button(text, () => {
          if (load().date === today) return;
          const before = load();
          const next = { date: today, pick: i, days: before.days + 1, right: before.right + (text === answer ? 1 : 0) };
          try {
            localStorage.setItem(KEY, JSON.stringify(next));
          } catch {
            return toast("저장 공간이 부족해 기록을 남기지 못했어요.");
          }
          track("하루 한 문제");
          draw();
        }, "btn big secondary");
        if (done) {
          b.disabled = true;
          if (text === answer) b.classList.add("right");
          else if (text === picked) b.classList.add("wrong");
        }
        return b;
      })),
      ...(done ? [result, h("p", {}, why), h("p", { class: "note" }, `지금까지 ${saved.days}문제 가운데 ${saved.right}문제를 맞혔어요. 내일 새 문제가 나와요.`)] : []),
    );
  };
  draw();
  // 이미 풀었으면 접어 두어 아래 메뉴가 바로 보이게 한다.
  if (load().date !== today) return card("하루 한 문제", box);
  return h("details", { class: "card fold" }, h("summary", {}, "하루 한 문제 · 오늘은 풀었어요"), box);
}
