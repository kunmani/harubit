/** 인생 그래프 — 10년마다 바뀌는 운(대운)을 곡선 하나로. 누르면 그 시기 풀이가 나온다. */
import { GOOD_MIN } from "../grade";
import { sendLifeCard } from "../card-image";
import type { Chart } from "../chart";
import { longReading } from "../detail-text";
import { band } from "../facts";
import { withIcon } from "../icons";
import { drawLife } from "../life-draw";
import type { Profile } from "../store";
import { softLevel } from "../text";
import { button, card, h } from "../ui";

export function lifeGraphCard(profile: Profile, chart: Chart): HTMLElement {
  const decades = chart.life_graph;
  const age = new Date().getFullYear() - Number(chart.input.solar.slice(0, 4));
  const range = (d: (typeof decades)[number]) => `${d.age}~${d.age + 9}세`;
  const now = decades.findIndex((d) => age >= d.age && age < d.age + 10);
  // 먼 훗날보다 지금부터 30년 안에서 가장 높은 때를 알려 준다. 지났으면 전체에서 고른다.
  const ahead = decades.filter((d) => d.age + 9 >= age && d.age <= age + 30);
  const peak = [...(ahead.length ? ahead : decades)].sort((a, b) => b.score - a.score)[0];
  const bright = peak.score >= GOOD_MIN;
  const title = peak === decades[now]
    ? bright ? "지금이 바로 빛나는 때예요" : "지금의 흐름을 잘 다지면 좋은 때예요"
    : !ahead.length ? `가장 빛난 때는 ${range(peak)}`
    : bright ? `다음 전성기는 ${range(peak)}` : `흐름이 다시 오르는 때는 ${range(peak)}`;

  const canvas = h("canvas", { class: "life-canvas", width: 960, height: 520 });
  const note = h("div", { class: "chart-note" });
  note.setAttribute("aria-live", "polite");
  const chips: HTMLButtonElement[] = [];
  const pick = (i: number) => {
    const d = decades[i];
    chips.forEach((c, k) => c.setAttribute("aria-pressed", String(k === i)));
    const ctx = canvas.getContext("2d");
    if (ctx) drawLife(ctx, decades, now, i, 0, 0, canvas.width, canvas.height);
    note.replaceChildren(
      h("strong", {}, `${range(d)} · ${d.score}점 ${softLevel(d.score)}${i === now ? " (지금)" : ""}`),
      ...longReading("overall", d.shipsin, null).map((t) => h("p", {}, t)));
  };
  decades.forEach((d, i) => {
    const chip = button(`${d.age}세`, () => pick(i), `age-chip ${band(d.score)}${i === now ? " now" : ""}`);
    chips.push(chip);
  });
  canvas.onclick = (e) => {
    const box = canvas.getBoundingClientRect();
    pick(Math.min(decades.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * decades.length))));
  };
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", `나이에 따른 흐름 그래프. ${title}`);
  pick(now >= 0 ? now : decades.indexOf(peak));

  return card("나의 인생 그래프",
    h("p", { class: "life-title" }, title),
    canvas,
    h("div", { class: "age-chips" }, ...chips),
    note,
    withIcon(button("인생 그래프 그림으로 보내기", () => void sendLifeCard({ title: `${profile.name}님의 인생 그래프`, line: title, decades, now }), "btn big secondary"), "spark"),
    h("p", { class: "note" }, "10년마다 바뀌는 운을 점수로 옮긴 참고값이에요. 낮은 때는 쉬며 준비하는 시기로 보세요."));
}
