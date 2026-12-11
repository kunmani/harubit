/** 모든 정보는 이 휴대폰(localStorage)에만 저장한다. */
export type Profile = {
  id: string;
  name: string;
  calendar: "solar" | "lunar";
  leap: boolean;
  year: number;
  month: number;
  day: number;
  /** null이면 태어난 시간 모름 */
  hour: number | null;
  minute: number;
  /** 옛 시각(자시~해시)으로 골랐는지. 예전 기록에는 없다. */
  sijin?: boolean;
  gender: "남" | "여";
  city: string;
};

export type Anniversary = { id: string; title: string; month: number; day: number; calendar: "solar" | "lunar" };
export type TarotCard = { position: string; id: number; name: string; keyword: string; orientation: string; summary: string; advice: string };

export type Mood = "good" | "soso" | "hard";
export type DiaryEntry = { mood: Mood; memo: string; score: number };
export type Diary = Record<string, Record<string, DiaryEntry>>; // 사람 id → 날짜 → 기록

export type State = {
  profiles: Profile[];
  activeId: string | null;
  anniversaries: Anniversary[];
  textSize: "normal" | "large" | "xlarge";
  speechRate: number;
  /** 먼저 보고 싶은 분야. 비어 있으면 점수순 */
  focus: "" | "health" | "money" | "family" | "love" | "friend";
  /** 화면 색: 밝게 / 어둡게 / 휴대폰 설정 따라 */
  theme: "light" | "dark" | "auto";
  /** 휴대폰이 색을 어둡게 뒤집어서, 앱이 한 번 더 뒤집어 보여주는지 */
  brighten: boolean;
  /** 오늘 화면: 자세히(기본) / 간단히 */
  depth: "full" | "short";
  /** 오늘 뽑은 타로: "장수:주제" → 카드 */
  draws: { date: string; byKey: Record<string, TarotCard[]> };
  diary: Diary;
};

const KEY = "fortune.state.v1";
const DEFAULTS: State = {
  profiles: [],
  activeId: null,
  anniversaries: [],
  textSize: "large",
  speechRate: 0.85,
  focus: "",
  theme: "light",
  brighten: false,
  depth: "full",
  draws: { date: "", byKey: {} },
  diary: {},
};

function load(): State {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { ...DEFAULTS };
  }
}

export const state = load();
export const save = (): void => localStorage.setItem(KEY, JSON.stringify(state));
export const activeProfile = (): Profile | null =>
  state.profiles.find((p) => p.id === state.activeId) ?? state.profiles[0] ?? null;
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
