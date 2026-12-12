/** 모든 정보는 이 휴대폰(localStorage)에만 저장한다. */
import type { Drawing } from "./drawing";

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
export type Discovery = {
  id: string; kind: "face" | "hand" | "quiz"; title: string; text: string; date: string; element?: "목" | "화" | "토" | "금" | "수";
  /** 결과를 다시 펼쳐 볼 때 쓰는 값. 사진은 없고 잰 단계와 윤곽 점만 있다. */
  levels?: Record<string, number | boolean>;
  drawing?: Drawing;
  side?: "left" | "right";
  picks?: (number | null)[];
};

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
  /** 오늘 화면: 간단히(기본, 눌러서 더 보기) / 자세히(모두 펼쳐 보기) */
  depth: "full" | "short";
  /** 예전 기본값(자세히)이 남은 휴대폰을 한 번 간단히로 되돌렸는지 */
  shortToday: boolean;
  /** 오늘 뽑은 타로: "장수:주제" → 카드 */
  draws: { date: string; byKey: Record<string, TarotCard[]> };
  diary: Diary;
  /** 포춘쿠키를 연 날: 사람 id → 날짜 */
  cookies: Record<string, string>;
  /** 마지막으로 백업 파일을 저장하거나 가져온 날 */
  lastBackup: string;
  /** 백업 안내를 나중에 보기로 한 날 */
  backupDismissed: string;
  /** 오늘 화면을 연 연속 날짜 수 */
  streak: { count: number; last: string };
  /** 시작 화면에 바로 보여주려고 저장해 둔 캐릭터: 사람 id → 오행 */
  mascotCache: Record<string, string>;
  /** 관상·손금 결과. 사진은 저장하지 않고 풀이 문장만 둔다. */
  discoveries: Record<string, Discovery[]>;
};

/** 사람마다 남겨 두는 관상·손금 결과 수. 백업 검사도 같은 값을 쓴다. */
export const DISCOVERY_MAX = 8;

const KEY = "fortune.state.v1";
const DEFAULTS: State = {
  profiles: [],
  activeId: null,
  anniversaries: [],
  textSize: "large",
  speechRate: 0.85,
  focus: "",
  theme: "light",
  depth: "short",
  shortToday: true,
  draws: { date: "", byKey: {} },
  diary: {},
  cookies: {},
  lastBackup: "",
  backupDismissed: "",
  streak: { count: 0, last: "" },
  mascotCache: {},
  discoveries: {},
};

function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    // 예전에는 「자세히」가 기본이라 그대로 저장된 휴대폰은 오늘 화면이 아주 길다. 한 번만 되돌린다.
    if (!saved.shortToday) delete saved.depth;
    return { ...DEFAULTS, ...saved };
  } catch {
    return { ...DEFAULTS };
  }
}

export const state = load();
/** 저장에 성공했는지 돌려주고, 휴대폰 저장 공간이 가득 찼으면 화면에 알린다. */
export function save(next: State = state): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return true;
  } catch {
    dispatchEvent(new Event("storage-error"));
    return false;
  }
}
export const activeProfile = (): Profile | null =>
  state.profiles.find((p) => p.id === state.activeId) ?? state.profiles[0] ?? null;
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
