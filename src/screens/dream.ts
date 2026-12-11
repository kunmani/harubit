/** 꿈해몽 — 꿈에 나온 것을 적거나 눌러서 찾는다. */
import { DREAMS, type Dream } from "../dream-data";
import { button, card, h } from "../ui";

const TONE = { good: "좋은 꿈", care: "살펴볼 꿈", mind: "마음을 비추는 꿈" };
const POPULAR = ["돼지", "뱀", "용", "똥", "이빨 빠지는", "돌아가신 부모님", "불", "물", "조상", "쫓기는", "죽음", "아기"];

const entry = ([name, , tone, meaning, tip]: Dream, open: boolean): HTMLElement =>
  h("details", { class: "card dream", open },
    h("summary", {}, `${name} 꿈`, h("span", { class: `tag ${tone === "mind" ? "mid" : tone}` }, TONE[tone])),
    h("p", {}, meaning),
    h("p", { class: "tip-line" }, h("b", {}, "한마디 "), tip));

/** 적은 말이 꿈 이름이나 함께 찾을 말에 있는 것. 한 글자는 이름이 같을 때만 앞에 둔다. */
function search(text: string): Dream[] {
  const q = text.replace(/\s*꿈$/, "").trim();
  if (!q) return [];
  const rank = ([name, also]: Dream) =>
    name === q ? 0 : also.split(" ").includes(q) ? 1 : q.length > 1 && (name.includes(q) || also.includes(q)) ? 2 : q.includes(name) && name.length > 1 ? 3 : 9;
  return DREAMS.filter((d) => rank(d) < 9).sort((a, b) => rank(a) - rank(b));
}

export function dreamView(): HTMLElement[] {
  const result = h("div", {});
  result.setAttribute("aria-live", "polite");
  const input = h("input", { type: "text", maxLength: 20, placeholder: "예: 돼지, 이빨, 조상", ariaLabel: "꿈 검색" });
  const show = () => {
    const found = search(input.value);
    result.replaceChildren(...(found.length
      ? found.map((d, i) => entry(d, i === 0))
      : input.value.trim() ? [card("찾는 꿈이 없어요", h("p", {}, "더 짧은 말로 찾아보세요. 예: ‘큰 뱀’ 대신 ‘뱀’"))] : []));
  };
  input.oninput = show;
  const chips = h("div", { class: "dream-chips" }, ...POPULAR.map((name) => button(name, () => {
    input.value = name;
    show();
    result.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, "choice")));
  return [
    card("어떤 꿈을 꾸셨어요?", input, h("p", { class: "label" }, "많이 찾는 꿈"), chips),
    result,
    h("p", { class: "note" }, `${DREAMS.length}가지 꿈을 담았어요. 전해 오는 풀이를 옮긴 것으로, 재미로 보세요.`),
  ];
}
