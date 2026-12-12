import { call } from "../engine";
import { icon, withIcon } from "../icons";
import { localDate, save, state, type TarotCard } from "../store";
import { button, card, choices, h, shareButton, speakButton, toast } from "../ui";
import { advice } from "./today";

const TOPICS: [string, string][] = [["오늘 하루", "오늘 하루"], ["건강", "건강"], ["금전", "금전"], ["인간관계", "가족·사람"], ["선택·결정", "선택"]];
let count = 1;
let topic = "오늘 하루";

/** 뒷면: 짙은 남색에 금색 무늬 — 모든 카드가 같다. */
function backFace(): HTMLElement {
  const face = h("div", { class: "tarot-card back" }, h("span", { class: "emblem" }, icon("t18")));
  face.setAttribute("aria-hidden", "true");
  return face;
}

/** 앞면: 1909년 원조판 그림(저작권 보호 기간이 끝남) — public/tarot/00~21.webp */
function frontFace(c: TarotCard, reversed: boolean): HTMLElement {
  const face = h("div", { class: `tarot-card front${reversed ? " reversed" : ""}` },
    h("img", { src: `./tarot/${String(c.id).padStart(2, "0")}.webp`, alt: "" }));
  face.setAttribute("aria-hidden", "true");
  return face;
}

function flipView(c: TarotCard, n: number, fresh: boolean): HTMLElement {
  const reversed = c.orientation === "역위치";
  // 방금 뽑은 카드는 뒷면에서 앞면으로 뒤집힌다.
  const flip = h("div", { class: `flip${fresh ? " turn" : ""}` }, frontFace(c, reversed), fresh ? backFace() : null);
  flip.style.setProperty("--delay", `${n * 0.45}s`);
  return flip;
}

function singleView(c: TarotCard, fresh: boolean): HTMLElement[] {
  const reversed = c.orientation === "역위치";
  return [
    h("section", { class: "tarot" },
      flipView(c, 0, fresh),
      h("h2", {}, c.name),
      h("p", {}, `${reversed ? "거꾸로 나온 카드" : "바로 나온 카드"} · ${c.keyword}`)),
    card("카드의 말", h("p", {}, c.summary), advice(c.advice)),
  ];
}

function spreadView(cards: TarotCard[], fresh: boolean): HTMLElement[] {
  const details = cards.map((c) => {
    const box = card(`${c.position} · ${c.name}`, h("p", { class: "position-detail" },
      `${c.orientation === "역위치" ? "거꾸로 나온 카드" : "바로 나온 카드"} · ${c.keyword}`),
    h("p", {}, c.summary), advice(c.advice));
    box.id = `tarot-${c.position}`;
    return box;
  });
  const spread = h("section", { class: "tarot tarot-spread" },
    ...cards.map((c, n) => {
      const reversed = c.orientation === "역위치";
      const item = h("button", { type: "button", class: "tarot-spread-item" },
        h("p", { class: "position" }, c.position),
        flipView(c, n, fresh),
        h("h2", {}, c.name),
        h("small", {}, `${reversed ? "거꾸로" : "바로"} · ${c.keyword}`),
        h("small", { class: "tarot-jump" }, "풀이 보기"));
      item.setAttribute("aria-label", `${c.position} ${c.name} 풀이 보기`);
      item.onclick = () => details[n].scrollIntoView({ block: "start", behavior: "smooth" });
      return item;
    }));
  spread.setAttribute("aria-label", "지난날, 지금, 앞날 타로 카드");
  return [spread, ...details];
}

function view(root: HTMLElement, fresh = false): void {
  if (state.draws.date !== localDate()) state.draws = { date: localDate(), byKey: {} };
  const key = `${count}:${topic}`;
  const cards = state.draws.byKey[key];
  const redraw = () => view(root);
  const pickers = [
    h("p", { class: "label" }, "무엇이 궁금하세요?"),
    choices("타로 주제", TOPICS, topic, (v) => { topic = v; redraw(); }),
    choices<number>("카드 수", [[1, "한 장"], [3, "세 장 (지난·지금·앞날)"]], count, (v) => { count = v; redraw(); }),
  ];
  if (!cards) {
    const draw: HTMLButtonElement = button("카드 뽑기", async () => {
      draw.disabled = true;
      try {
        const result = await call<{ cards: TarotCard[] }>("tarot", { count, question: topic });
        state.draws.byKey[key] = result.cards;
        save();
        view(root, true);
      } catch (error) {
        draw.disabled = false;
        toast((error as Error).message);
      }
    }, "btn big");
    // 뒤집어 놓은 카드 더미 — 아무 카드나 눌러도 뽑는다.
    const deck = h("div", { class: "deck", onclick: () => draw.click() }, backFace(), backFace(), backFace());
    root.replaceChildren(...pickers, h("section", { class: "tarot" },
      deck,
      h("p", {}, "궁금한 일을 떠올리고 카드를 눌러 보세요."),
      withIcon(draw, "spark")));
    return;
  }
  const text = () => [`타로, ${topic}.`, ...cards.map((c) => `${count > 1 ? `${c.position}: ` : ""}${c.name}. ${c.summary} ${c.advice}`)].join("\n");
  root.replaceChildren(...pickers,
    ...(count === 3 ? spreadView(cards, fresh) : singleView(cards[0], fresh)),
    h("div", { class: "actions" }, speakButton(text), shareButton(text)),
    h("p", { class: "note" }, "같은 주제는 하루에 한 번 뽑습니다. 재미로 보는 안내이며 건강·투자 결정은 전문가와 상의하세요."));
}

export async function renderTarot(): Promise<HTMLElement[]> {
  const root = h("div", {});
  view(root);
  return [root];
}
