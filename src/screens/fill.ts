/** 채워 가는 기운 실천 카드 — 내게 비었거나 조용한 기운을 오늘 작게 채워 보는 행동 하나. */
import type { Chart } from "../chart";
import { fillPlan } from "../ohaeng";
import { luckyOf } from "../lucky";
import { card, h } from "../ui";

export function fillCard(c: Chart): HTMLElement | null {
  const seed = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const plan = fillPlan(c, seed);
  if (!plan) return null;
  const lucky = luckyOf(plan.element);
  return card(`오늘 ${plan.element} 기운 채워 보기`,
    h("p", { class: "lead" }, plan.action),
    h("details", {},
      h("summary", {}, "다른 방법도 볼래요"),
      ...plan.more.map((m) => h("p", {}, m)),
      lucky ? h("p", {}, h("b", {}, "곁에 두면 좋아요: "), `색은 ${lucky.color}, 방향은 ${lucky.direction}, 먹을거리는 ${lucky.food}.`) : null),
    h("p", { class: "note" }, "하루에 하나만 가볍게 해 보세요. 못 해도 괜찮아요."));
}
