/** 오늘의 기운 — 오늘 날짜의 첫 글자(하늘 글자)가 어떤 기운인지, 내 사주와 어떻게 이어지는지. */
import type { Chart } from "./chart";
import { luckyOf } from "./lucky";

/** 막대 옆에 보이는 한 줄 뜻 */
export const ELEMENT_MEANING: Record<string, string> = {
  목: "새로 시작하고 키우는 힘",
  화: "표현하고 열정을 내는 힘",
  토: "중심을 잡고 믿음을 쌓는 힘",
  금: "정리하고 결정하는 힘",
  수: "생각하고 유연하게 흐르는 힘",
};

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

/** 기운마다 오늘 해 볼 수 있는 작은 행동 세 가지 (날짜에 따라 하나씩 돌아가며 보인다). */
const FILL_ACTIONS: Record<string, string[]> = {
  목: ["아침에 5분만 가볍게 몸 풀기", "화분이나 나무를 잠깐 바라보며 물 주기", "오늘 새로 해 볼 작은 일 하나 적어 보기"],
  화: ["먼저 한 사람에게 밝게 안부 인사하기", "낮에 10분 햇볕을 쬐며 걷기", "좋아하는 노래를 크게 한 곡 듣기"],
  토: ["식사 시간을 정해 두고 지키기", "미뤄 둔 일 하나를 끝까지 마치기", "방이나 책상 한 곳만 정리하기"],
  금: ["안 쓰는 물건 세 개 비우기", "오늘 가장 중요한 일 한 가지만 정하기", "천천히 깊게 숨을 다섯 번 쉬기"],
  수: ["따뜻한 물 한 잔 천천히 마시기", "눈을 감고 5분 쉬기", "머릿속 생각을 세 줄만 적어 보기"],
};

/** 오늘 채워 볼 기운과 행동. 빈 기운이 있으면 그중에서, 없으면 가장 조용한 기운에서 고르고, 고르게 있으면 null. */
export function fillPlan(c: Chart, seed: number): { element: string; action: string; more: string[] } | null {
  const items = c.ohaeng_balance.items;
  const min = Math.min(...items.map((i) => i.count));
  const max = Math.max(...items.map((i) => i.count));
  if (min === max) return null;
  const low = items.filter((i) => i.count === min).map((i) => i.element);
  const today = todayElement(c);
  const element = today && low.includes(today) ? today : low[seed % low.length];
  const list = FILL_ACTIONS[element];
  if (!list) return null;
  const k = seed % list.length;
  return { element, action: list[k], more: list.filter((_, i) => i !== k) };
}

/** 궁합: 한 분에게 비어 있는 기운을 다른 분이 넉넉히 갖고 있으면 서로 채워 주는 사이로 풀어 준다. */
export function matchFill(counts: Record<string, number>[], names: [string, string]): string[] {
  const lines: string[] = [];
  const order = ["목", "화", "토", "금", "수"];
  for (const [i, j] of [[0, 1], [1, 0]] as const) {
    for (const e of order) {
      if (counts[i][e] === 0 && counts[j][e] >= 2) {
        lines.push(`${names[i]}님에게 비어 있는 ${e} 기운(${ELEMENT_MEANING[e]})을 ${names[j]}님이 넉넉히 갖고 있어요. 함께 있으면 그 힘이 자연스럽게 채워질 수 있어요.`);
      }
    }
  }
  for (const e of order) {
    if (counts[0][e] === 0 && counts[1][e] === 0) {
      const habit = luckyOf(e)?.habit;
      lines.push(`두 분 모두 ${e} 기운이 비어 있어요. 같이 ${habit ?? "작은 일"}처럼 가볍게 함께 채워 가 보세요.`);
    }
  }
  return lines;
}

/** 「토가 든든하고, 금은 채워 가는 사주예요.」처럼 내 기운 모양을 한 문장으로 */
export function ohaengSentence(items: { element: string; count: number }[]): string {
  const min = Math.min(...items.map((i) => i.count));
  const max = Math.max(...items.map((i) => i.count));
  if (min === max) return "다섯 기운이 고르게 있는 사주예요.";
  const strong = items.filter((i) => i.count === max).map((i) => i.element).join("·");
  const low = items.filter((i) => i.count === min).map((i) => i.element).join("·");
  const has = (w: string) => (w.charCodeAt(w.length - 1) - 0xac00) % 28 !== 0;
  return `${strong}${has(strong) ? "이" : "가"} 든든하고, ${low}${has(low) ? "은" : "는"} ${min === 0 ? "채워 가는" : "조용한"} 사주예요.`;
}
