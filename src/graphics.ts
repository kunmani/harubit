/** 점수 고리·막대 그래프. 값은 색만이 아니라 글자로도 보여준다. */
import { band } from "./facts";
import { BAND_COLOR, ringPaint, swatch } from "./paint";
import { h } from "./ui";

export const TINT: Record<string, string> = { wood: "#22b573", fire: "#f2644f", earth: "#e8a317", metal: "#9aa3b8", water: "#3b8ef0" };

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

export function elementBars(items: { element: string; count: number }[], meanings: Record<string, string> = {}): HTMLElement {
  const total = Math.max(1, ...items.map((i) => i.count));
  const keys: Record<string, string> = { 목: "wood", 화: "fire", 토: "earth", 금: "metal", 수: "water" };
  return h("ul", { class: "elements" }, ...items.map((i) => {
    const bar = h("i", {});
    bar.style.width = `${(i.count / total) * 100}%`;
    bar.append(swatch(TINT[keys[i.element]] ?? "#a8d8ff"));
    return h("li", { class: keys[i.element] ?? "" },
      h("span", {}, i.element),
      h("span", { class: "track" }, bar),
      h("b", {}, i.count === 0 ? "쉬는 중" : `${i.count}개`),
      meanings[i.element] ? h("small", {}, meanings[i.element]) : null);
  }));
}

/** 다섯 기운을 오각형 모양으로 — 많을수록 바깥으로 나간다. today를 주면 그 기운 둘레에 고리를 둘러 「오늘」을 알린다. */
export function elementRadar(items: { element: string; count: number }[], today?: string | null): SVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const make = (tag: string, attrs: Record<string, string | number>, text?: string) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (text) n.textContent = text;
    return n;
  };
  const order = ["목", "화", "토", "금", "수"];
  const keys: Record<string, string> = { 목: "wood", 화: "fire", 토: "earth", 금: "metal", 수: "water" };
  const countOf = (e: string) => items.find((i) => i.element === e)?.count ?? 0;
  const scale = Math.max(3, ...items.map((i) => i.count));
  const C = 100, R = 66;
  const at = (i: number, r: number) => {
    const a = (-90 + i * 72) * (Math.PI / 180);
    return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
  };
  const poly = (r: (i: number) => number) => order.map((_, i) => at(i, r(i)).map((v) => v.toFixed(1)).join(",")).join(" ");
  const svg = make("svg", { viewBox: "0 0 200 200", class: "radar", role: "img",
    "aria-label": `다섯 기운 모양: ${order.map((e) => `${e} ${countOf(e)}개`).join(", ")}` });
  for (const f of [1 / 3, 2 / 3, 1]) svg.append(make("polygon", { points: poly(() => R * f), class: "radar-grid" }));
  order.forEach((_, i) => { const [x, y] = at(i, R); svg.append(make("line", { x1: C, y1: C, x2: x.toFixed(1), y2: y.toFixed(1), class: "radar-grid" })); });
  svg.append(make("polygon", { points: poly((i) => R * countOf(order[i]) / scale), class: "radar-shape" }));
  order.forEach((e, i) => {
    const [x, y] = at(i, (R * countOf(e)) / scale);
    svg.append(make("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 4, fill: TINT[keys[e]] }));
    if (e === today) svg.append(make("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 9, class: "radar-today" }));
    const [lx, ly] = at(i, R + 20);
    svg.append(make("text", { x: lx.toFixed(1), y: ly.toFixed(1), class: "radar-label", "text-anchor": "middle", "dominant-baseline": "middle" }, `${e} ${countOf(e)}`));
  });
  return svg as SVGElement;
}
