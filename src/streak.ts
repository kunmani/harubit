/** 연속 출석(스트릭) — 오늘 화면을 연 날을 세어 꾸준함을 보여 준다. */
import { localDate, save, state } from "./store";

const dayDiff = (a: string, b: string): number =>
  Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000);

/** 오늘 화면을 열 때 한 번 불러 연속 출석일을 센다. 하루에 여러 번 불러도 날짜가 같으면 그대로다. */
export function bumpStreak(): number {
  const today = localDate();
  if (state.streak.last === today) return state.streak.count;
  const gap = state.streak.last ? dayDiff(today, state.streak.last) : null;
  state.streak = { count: gap === 1 ? state.streak.count + 1 : 1, last: today };
  save();
  return state.streak.count;
}

const MILESTONES = [3, 7, 14, 30, 100, 365];

/** 다음으로 받을 칭찬 고비와 남은 날. 모두 지났으면 null. */
export function nextMilestone(count: number): { target: number; left: number } | null {
  const target = MILESTONES.find((m) => m > count);
  return target ? { target, left: target - count } : null;
}

const CHEER: [number, string][] = [
  [100, "백 일이에요! 정말 꾸준하시네요."],
  [30, "한 달째 함께하고 있어요."],
  [14, "2주 연속이에요, 대단해요."],
  [7, "일주일 연속 확인했어요."],
  [3, "사흘 연속이에요, 좋은 습관이에요."],
];

/** 오늘 보여줄 한 줄 — 고비를 막 넘겼으면 축하, 아니면 평소 문구. */
export function streakLine(count: number): string {
  const hit = CHEER.find(([n]) => n === count);
  if (hit) return hit[1];
  const next = nextMilestone(count);
  return next ? `${count}일째예요. ${next.target}일까지 ${next.left}일 남았어요.` : `${count}일째 함께하고 있어요.`;
}
