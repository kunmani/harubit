/** 「오늘」의 캐릭터를 누르면 뜨는 창 — 내 캐릭터를 가운데 크게, 나머지 넷을 양옆에 두고 누르면 설명한다. */
import { ELEMENT_ABOUT, ELEMENTS, mascotOf, type ElementKey } from "../character";
import { button, h, sheet } from "../ui";

export function openCast(who: string, dayPillar: { hangul: string; hanja: string }, mine: ElementKey): void {
  const info = h("div", { class: "cast-info" });
  info.setAttribute("aria-live", "polite");
  const others = ELEMENTS.filter((e) => e !== mine);
  const buttons = new Map<ElementKey, HTMLButtonElement>();

  const show = (e: ElementKey) => {
    const m = mascotOf(e);
    const about = ELEMENT_ABOUT[e];
    for (const [key, b] of buttons) b.setAttribute("aria-pressed", String(key === e));
    info.replaceChildren(
      h("h3", {}, e === mine ? `${who}님의 캐릭터 · ${m.name}` : m.name),
      h("p", { class: "cast-why" },
        h("b", {}, e === mine ? `왜 ${m.name}일까요? ` : "누구의 캐릭터일까요? "),
        e === mine
          ? `태어난 날의 첫 글자는 「${dayPillar.hangul[0]}(${dayPillar.hanja[0]})」, ${about.nature}의 기운이에요. 사주에서는 이 글자를 나 자신으로 봐서 ${m.name}가 함께해요.`
          : `태어난 날의 첫 글자가 ${about.stems}인 분의 캐릭터예요.`),
      h("p", {}, h("b", {}, `${about.nature} · ${m.tagline}. `), about.text));
  };

  const item = (e: ElementKey, place: string) => {
    const m = mascotOf(e);
    const b = button("", () => show(e), `cast-item ${place}`);
    b.append(h("img", { src: m.image, alt: "" }), h("b", {}, m.name), ...(e === mine ? [h("small", {}, "내 캐릭터")] : []));
    buttons.set(e, b);
    return b;
  };

  const grid = h("div", { class: "cast" }, item(mine, "mine"), ...others.map((e, i) => item(e, `side-${i + 1}`)));
  show(mine);
  sheet("다섯 캐릭터", h("p", { class: "note" }, "캐릭터를 누르면 설명이 나와요."), grid, info);
}
