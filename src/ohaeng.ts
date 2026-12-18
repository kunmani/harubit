/** 오늘의 기운 — 오늘 날짜의 첫 글자(하늘 글자)가 어떤 기운인지, 내 사주와 어떻게 이어지는지. */
import type { Chart } from "./chart";
import { luckyOf } from "./lucky";

const STEM_ELEMENT: Record<string, string> = { 갑: "목", 을: "목", 병: "화", 정: "화", 무: "토", 기: "토", 경: "금", 신: "금", 임: "수", 계: "수" };

export function todayElement(c: Chart): string | null {
  const stem = (c.today_un as { hangul?: string }).hangul?.[0] ?? "";
  return STEM_ELEMENT[stem] ?? null;
}

/** 내게 비었거나 조용한 기운, 또는 힘이 되는 기운이 오늘 들어오는 날이면 한 줄을 돌려준다. 아니면 null. */
export function todayLink(c: Chart): { element: string; text: string; match: boolean } | null {
  const e = todayElement(c);
  if (!e) return null;
  const items = c.ohaeng_balance.items;
  const min = Math.min(...items.map((i) => i.count));
  const max = Math.max(...items.map((i) => i.count));
  const mine = items.find((i) => i.element === e)?.count ?? 0;
  const habit = luckyOf(e)?.habit;
  if (min < max && mine === min) {
    return { element: e, match: true, text: `오늘은 내게 ${min === 0 ? "비어 있던" : "조용한"} ${e} 기운이 들어오는 날이에요.${habit ? ` ${habit}로 더 채워 보세요.` : ""}` };
  }
  if (e === c.yong) {
    return { element: e, match: true, text: `오늘은 내게 힘이 되는 ${e} 기운이 들어오는 날이에요.${habit ? ` ${habit}도 좋아요.` : ""}` };
  }
  return { element: e, match: false, text: `오늘은 ${e} 기운이 들어오는 날이에요.` };
}
