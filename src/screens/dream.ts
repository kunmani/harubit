/** 꿈해몽 — 꿈에 나온 것을 적거나 눌러서 찾는다. */
import { DREAMS, DREAM_GROUPS, type Dream } from "../dream-data";
import { button, card, choices, h } from "../ui";

const TONE = { good: "좋은 꿈", care: "살펴볼 꿈", mind: "마음을 비추는 꿈" };
const POPULAR = ["돼지", "뱀", "용", "똥", "이빨 빠지는", "돌아가신 부모님", "불", "물", "조상", "쫓기는", "죽음", "아기"];

const entry = ([name, , tone, meaning, tip, detail]: Dream, open: boolean): HTMLElement =>
  h("details", { class: "card dream", open },
    h("summary", {}, `${name} 꿈`, h("span", { class: `tag ${tone === "mind" ? "mid" : tone}` }, TONE[tone])),
    h("p", {}, meaning),
    h("p", { class: "dream-detail" }, h("b", {}, "상황에 따라 "), detail),
    h("p", { class: "tip-line" }, h("b", {}, "한마디 "), tip));

const normalize = (text: string) => text.normalize("NFKC").replace(/[\s.,!?~·]/g, "").toLowerCase();

function search(text: string): Dream[] {
  const raw = text.trim().replace(/꿈\s*[.!?~]*$/, "").trim();
  const q = normalize(raw);
  if (!q) return [];
  const words = raw.split(/\s+/).map(normalize);
  const rank = ([name, also]: Dream) => {
    const title = normalize(name);
    const aliases = also.split(/\s+/).filter(Boolean).map(normalize);
    if (title === q) return 0;
    if (aliases.includes(q)) return 1;
    if (q.length > 1 && (title.includes(q) || aliases.some((alias) => alias.includes(q)))) return 2;
    if (title.length > 1 && q.includes(title)) return 3;
    if (aliases.some((alias) => alias.length > 1 && q.includes(alias)) ||
        words.some((word) => word === title || (title.length === 1 && word.startsWith(title) &&
          /^(이|가|을|를|은|는|에|과|와|도|의|으로)/.test(word.slice(1))))) return 4;
    return 9;
  };
  return DREAMS.filter((d) => rank(d) < 9).sort((a, b) => rank(a) - rank(b));
}

export function dreamView(): HTMLElement[] {
  const result = h("div", {});
  const feedback = h("p", { class: "note" });
  feedback.setAttribute("aria-live", "polite");
  const output = h("div", {}, feedback, result);
  const input = h("input", { type: "text", maxLength: 60, placeholder: "예: 돼지", ariaLabel: "꿈 검색" });
  input.setAttribute("aria-describedby", "dream-search-hint");
  const category = choices<string>("꿈 주제", [["all", "전체"], ...DREAM_GROUPS.map((group): [string, string] => [group.name, group.name])], "", (value) => {
    input.value = "";
    const group = DREAM_GROUPS.find((item) => item.name === value);
    const found = group ? DREAMS.filter(([name]) => group.dreams.includes(name)) : DREAMS;
    feedback.textContent = `${group?.name ?? "전체"} 꿈 ${found.length}가지 · 눌러서 풀이를 보세요.`;
    result.replaceChildren(...found.map((dream) => entry(dream, false)));
  });
  const clearCategory = () => category.querySelectorAll("button").forEach((item) => item.setAttribute("aria-pressed", "false"));
  const show = () => {
    clearCategory();
    const found = search(input.value);
    feedback.textContent = found.length ? `찾은 꿈 ${found.length}가지` : "";
    result.replaceChildren(...(found.length
      ? found.map((d, i) => entry(d, i === 0))
      : input.value.trim() ? [card("찾는 꿈이 없어요", h("p", {}, "더 짧은 말로 찾아보세요. 예: ‘큰 뱀’ 대신 ‘뱀’"))] : []));
  };
  input.oninput = show;
  const chips = h("div", { class: "dream-chips" }, ...POPULAR.map((name) => button(name, () => {
    input.value = name;
    show();
    popular.open = false;
    result.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, "choice")));
  const popular = h("details", { class: "dream-popular" },
    h("summary", {}, `많이 찾는 꿈 ${POPULAR.length}가지`), chips);
  const searchCard = card("어떤 꿈을 꾸셨어요?", input,
    h("p", { id: "dream-search-hint", class: "note dream-search-hint" }, "꿈에 나온 것 또는 상황을 적어 보세요."),
    h("p", { class: "label" }, "주제별로 둘러보기"), category, popular);
  searchCard.classList.add("dream-search");
  return [
    searchCard,
    output,
    h("p", { class: "note" }, `${DREAMS.length}가지 꿈을 담았어요. 전통 이야기와 꿈의 느낌을 살펴보는 참고용 풀이예요. 꿈은 미래나 건강을 알려 주지 않아요.`),
  ];
}
