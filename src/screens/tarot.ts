import { call } from "../engine";
import { icon, withIcon } from "../icons";
import { localDate, save, state, type TarotCard } from "../store";
import { button, card, choices, h, shareButton, speakButton, toast } from "../ui";
import { advice } from "./today";

const TOPICS: [string, string][] = [["오늘 하루", "오늘 하루"], ["건강", "건강"], ["금전", "금전"], ["인간관계", "가족·사람"], ["선택·결정", "선택"]];
let count = 1;
let topic = "오늘 하루";

/** 카드마다 빛낼 상징: [이름, 그림 가로 %, 세로 %] — 0~21번 차례 */
const SYMBOLS: [string, number, number][] = [
  ["태양", 85, 6], ["무한의 고리", 49, 20], ["달 왕관", 49, 24], ["금성의 방패", 25, 63], ["왕의 지팡이", 15, 28], ["두 개의 열쇠", 49, 83],
  ["천사", 50, 19], ["별 왕관", 48, 13], ["무한의 고리", 17, 19], ["등불", 15, 22], ["수레바퀴", 48, 49], ["저울", 78, 58],
  ["빛나는 후광", 48, 73], ["떠오르는 해", 84, 38], ["흐르는 물줄기", 47, 40], ["뒤집힌 별", 49, 8], ["번개", 70, 12], ["큰 별", 50, 17],
  ["달", 52, 21], ["태양", 49, 17], ["나팔", 58, 49], ["월계관", 48, 11],
];
/** 펼쳐 놓고 고르는 카드 수 */
const FAN = 12;

/** 안드로이드만 울린다. 아이폰은 이 기능이 없어 조용히 지나간다. */
function buzz(ms: number): void {
  // 화면을 한 번도 누르기 전에는 브라우저가 진동을 막고 오류를 남긴다.
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms);
}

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
  const symbol = SYMBOLS[c.id];
  if (symbol) {
    const [, x, y] = symbol;
    face.style.setProperty("--x", `${x}%`);
    face.style.setProperty("--y", `${y}%`);
    face.append(h("span", { class: "spark-spot" }));
  }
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

/** 카드를 누르면 상징이 다시 한 번 커진다. */
function replayable(flip: HTMLElement): HTMLElement {
  flip.onclick = () => {
    const img = flip.querySelector("img")!;
    flip.classList.remove("turn");
    flip.querySelector(".back")?.remove();
    img.classList.remove("again");
    void img.offsetWidth; // 같은 움직임을 처음부터 다시 돌린다.
    img.classList.add("again");
    buzz(15);
  };
  return flip;
}

/** 뒤집어 놓은 카드 더미. 좌우로 쓸거나 누르면 섞인다. */
function shuffleDeck(): HTMLElement {
  const deck = h("div", { class: "deck" }, backFace(), backFace(), backFace(), backFace(), backFace());
  let from: number | null = null;
  let moved = false;
  const mix = () => {
    deck.classList.toggle("mix-a");
    deck.classList.toggle("mix-b", !deck.classList.contains("mix-a"));
    buzz(12);
  };
  deck.onpointerdown = (e) => {
    from = e.clientX;
    moved = false;
    deck.setPointerCapture(e.pointerId);
  };
  deck.onpointermove = (e) => {
    if (from === null || Math.abs(e.clientX - from) < 28) return;
    from = e.clientX;
    moved = true;
    mix();
  };
  deck.onpointerup = () => {
    if (!moved) mix();
    from = null;
  };
  deck.onpointercancel = () => (from = null);
  return deck;
}

/** 펼쳐 놓은 뒷면 카드에서 장수만큼 고른다. 어느 것을 골라도 나올 확률은 같다. */
function fan(need: number, done: () => Promise<boolean>): HTMLElement[] {
  let left = need;
  const guide = h("p", { class: "fan-guide" }, `마음 가는 카드를 ${need}장 골라 주세요.`);
  guide.setAttribute("aria-live", "polite");
  const cards = Array.from({ length: FAN }, (_, i) => {
    const item = h("button", { type: "button", class: "fan-card" }, backFace());
    item.style.setProperty("--delay", `${i * 0.05}s`);
    item.setAttribute("aria-label", `${i + 1}번째 카드`);
    item.setAttribute("aria-pressed", "false");
    item.onclick = () => {
      if (!left || item.getAttribute("aria-pressed") === "true") return;
      item.setAttribute("aria-pressed", "true");
      buzz(25);
      left--;
      if (left) {
        guide.textContent = `${left}장 더 골라 주세요.`;
        return;
      }
      guide.textContent = "카드를 뒤집는 중이에요…";
      // 고른 카드가 떠오르는 모습을 잠깐 보여 준 뒤 뒤집는다.
      window.setTimeout(() => void done().then((ok) => {
        if (ok) return;
        left = need;
        guide.textContent = `다시 ${need}장 골라 주세요.`;
        for (const c of cards) c.setAttribute("aria-pressed", "false");
      }), 450);
    };
    return item;
  });
  return [guide, h("div", { class: "fan" }, ...cards)];
}

function singleView(c: TarotCard, fresh: boolean): HTMLElement[] {
  const reversed = c.orientation === "역위치";
  return [
    h("section", { class: "tarot" },
      replayable(flipView(c, 0, fresh)),
      h("p", { class: "symbol-name" }, `✨ 빛나는 곳: ${SYMBOLS[c.id]?.[0] ?? ""} · 카드를 누르면 다시 커져요`),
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
    const need = count;
    const asked = topic;
    const draw = async () => {
      try {
        const result = await call<{ cards: TarotCard[] }>("tarot", { count: need, question: asked });
        state.draws.byKey[key] = result.cards;
        save();
        // 고르는 사이에 주제나 장수를 바꿨으면 지금 고른 것을 그대로 보여 준다.
        view(root, key === `${count}:${topic}`);
        return true;
      } catch (error) {
        toast((error as Error).message);
        return false;
      }
    };
    const table = h("section", { class: "tarot" });
    const stack = () => table.replaceChildren(
      shuffleDeck(),
      h("p", {}, "궁금한 일을 떠올리며 손가락으로 좌우로 쓸어 섞어 보세요."),
      withIcon(button("카드 고르기", () => {
        buzz(20);
        table.replaceChildren(...fan(need, draw), button("다시 섞기", stack, "btn link"));
      }, "btn big"), "spark"));
    stack();
    root.replaceChildren(...pickers, table);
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
