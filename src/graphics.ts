/** 점수 고리·막대 그래프. 값은 색만이 아니라 글자로도 보여준다. */
import { band } from "./facts";
import { BAND_COLOR, ringPaint, swatch } from "./paint";
import { h } from "./ui";

const TINT: Record<string, string> = { wood: "#22b573", fire: "#f2644f", earth: "#e8a317", metal: "#9aa3b8", water: "#3b8ef0" };

/** grow: 화면이 열릴 때 고리가 차오른다. */
export function scoreRing(score: number, grow = false): HTMLElement {
  const ring = h("div", { class: `ring ${band(score)}` },
    ringPaint(score, BAND_COLOR[band(score)], 0.13, undefined, grow), h("strong", {}, String(score)), h("span", {}, "점"));
  return ring;
}

/** 누른 막대의 설명을 크게 보여주는 칸 */
export function chartNote(hint: string): { box: HTMLElement; show: (title: string, ...lines: string[]) => void } {
  const box = h("div", { class: "chart-note" }, h("p", {}, hint));
  box.setAttribute("aria-live", "polite");
  return { box, show: (title, ...lines) => box.replaceChildren(h("strong", {}, title), ...lines.map((line) => h("p", {}, line))) };
}

export function barChart(items: { label: string; value: number; current: boolean; text: string; detail: string[] }[]): HTMLElement {
  const note = chartNote("막대를 누르면 설명이 나와요.");
  const picks: HTMLButtonElement[] = [];
  const list = h("ol", { class: "bars" }, ...items.map((item) => {
    const bar = h("i", { class: band(item.value) });
    bar.style.height = `${item.value}%`;
    bar.append(swatch(BAND_COLOR[band(item.value)]));
    const pick: HTMLButtonElement = h("button", { type: "button", onclick: () => {
      for (const other of picks) other.setAttribute("aria-pressed", String(other === pick));
      note.show(item.text, ...item.detail);
    } }, h("b", {}, String(item.value)), h("span", { class: "track" }, bar), h("small", {}, item.label));
    pick.setAttribute("aria-label", item.text + (item.current ? " (지금)" : ""));
    pick.setAttribute("aria-pressed", "false");
    picks.push(pick);
    return h("li", { class: item.current ? "current" : "" }, pick);
  }));
  list.style.setProperty("--count", String(items.length));
  return h("div", {}, list, note.box);
}

export function elementBars(items: { element: string; count: number }[]): HTMLElement {
  const total = Math.max(1, ...items.map((i) => i.count));
  const keys: Record<string, string> = { 목: "wood", 화: "fire", 토: "earth", 금: "metal", 수: "water" };
  return h("ul", { class: "elements" }, ...items.map((i) => {
    const bar = h("i", {});
    bar.style.width = `${(i.count / total) * 100}%`;
    bar.append(swatch(TINT[keys[i.element]] ?? "#a8d8ff"));
    return h("li", { class: keys[i.element] ?? "" }, h("span", {}, i.element), h("span", { class: "track" }, bar), h("b", {}, `${i.count}개`));
  }));
}
