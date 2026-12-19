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
  textSize: "auto" | "normal" | "large" | "xlarge";
  speechRate: number;
  swipeSensitivity: "roomy" | "normal" | "quick";
  tabVisits: Partial<Record<string, number>>;
  /** 먼저 보고 싶은 분야. 비어 있으면 점수순 */
  focus: "" | "health" | "money" | "family" | "love" | "friend" | "work";
  /** 화면 색: 밝게 / 어둡게 / 휴대폰 설정 따라 */
  theme: "light" | "dark" | "auto";
  /** 오늘 화면: 간단히(기본, 눌러서 더 보기) / 자세히(모두 펼쳐 보기) */
  depth: "full" | "short";
  /** 예전 기본값(자세히)이 남은 휴대폰을 한 번 간단히로 되돌렸는지 */
  shortToday: boolean;
  /** 저장돼 있던 화면 색(어둡게·휴대폰 따라)을 한 번 「밝게」로 되돌렸는지 */
  brightOnce: boolean;
  /** 오늘 뽑은 타로: "장수:주제" → 카드 */
  draws: { date: string; byKey: Record<string, TarotCard[]> };
  diary: Diary;
  /** 포춘쿠키를 연 날: 사람 id → 날짜 */
  cookies: Record<string, string>;
  /** 마지막으로 백업 파일을 저장하거나 가져온 날 */
  lastBackup: string;
  /** 백업 안내를 나중에 보기로 한 날 */
  backupDismissed: string;
  /** 덕담을 마지막으로 보여 준 날 */
  greetingShown: string;
  /** 오늘의 빛 카드를 받은 날: 사람 id → 날짜 */
  lightDay: Record<string, string>;
  /** 「태어난 밤」 카드를 본 사람 id */
  nightSeen: string[];
  /** 「새해 첫 빛」을 받은 날(YYYY-MM-DD), 사람마다. */
  newLight: Record<string, string>;
  /** 빛 받을 때 소리 */
  lightSound: boolean;
  /** 처음 화면: 빛 받기 카드(light) / 이전 화면(classic) */
  startStyle: "light" | "classic";
  /** 신년운세를 열어 본 해(아래 메뉴 점 표시용) */
  newYearSeen: number;
  /** 오늘 화면의 신년운세 띠를 닫은 해 */
  newYearHidden: number;
  /** 달력에서 색 표시 없이 점수만 보기 */
  calendarPlain: boolean;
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
  swipeSensitivity: "normal",
  tabVisits: {},
  focus: "",
  theme: "light",
  depth: "short",
  shortToday: true,
  brightOnce: true,
  draws: { date: "", byKey: {} },
  diary: {},
  cookies: {},
  lastBackup: "",
  backupDismissed: "",
  greetingShown: "",
  lightDay: {},
  nightSeen: [],
  newLight: {},
  lightSound: true,
  startStyle: "light",
  newYearSeen: 0,
  newYearHidden: 0,
  calendarPlain: false,
  streak: { count: 0, last: "" },
  mascotCache: {},
  discoveries: {},
};

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
const stringMap = (value: unknown): value is Record<string, string> =>
  record(value) && Object.values(value).every((item) => typeof item === "string");
const isProfile = (value: unknown): value is Profile => record(value) &&
  typeof value.id === "string" && typeof value.name === "string" &&
  (value.calendar === "solar" || value.calendar === "lunar") && typeof value.leap === "boolean" &&
  integer(value.year, 1900, 2100) && integer(value.month, 1, 12) && integer(value.day, 1, 31) &&
  (value.hour === null || integer(value.hour, 0, 23)) && integer(value.minute, 0, 59) &&
  (value.sijin === undefined || typeof value.sijin === "boolean") &&
  (value.gender === "남" || value.gender === "여") && typeof value.city === "string";
const isAnniversary = (value: unknown): value is Anniversary => record(value) &&
  typeof value.id === "string" && typeof value.title === "string" &&
  (value.calendar === "solar" || value.calendar === "lunar") &&
  integer(value.month, 1, 12) && integer(value.day, 1, 31);
const isDiscovery = (value: unknown): value is Discovery => record(value) &&
  typeof value.id === "string" && ["face", "hand", "quiz"].includes(String(value.kind)) &&
  typeof value.title === "string" && typeof value.text === "string" && typeof value.date === "string";
const isDiscoveryMap = (value: unknown): value is Record<string, Discovery[]> => record(value) &&
  Object.values(value).every((list) => Array.isArray(list) && list.every(isDiscovery));
const isDiary = (value: unknown): value is Diary => record(value) &&
  Object.values(value).every((book) => record(book) && Object.values(book).every((entry) =>
    record(entry) && ["good", "soso", "hard"].includes(String(entry.mood)) &&
    typeof entry.memo === "string" && typeof entry.score === "number"));
let storageRecovered = false;

const freshState = (): State => ({
  ...DEFAULTS,
  profiles: [],
  anniversaries: [],
  draws: { date: "", byKey: {} },
  diary: {},
  cookies: {},
  streak: { count: 0, last: "" },
  mascotCache: {},
  discoveries: {},
  lightDay: {},
  nightSeen: [],
  newLight: {},
  tabVisits: {},
});

function recover(saved: unknown): State {
  if (!record(saved)) {
    storageRecovered = true;
    return freshState();
  }
  const next = freshState();
  if (saved.profiles === undefined) next.profiles = [];
  else if (Array.isArray(saved.profiles)) next.profiles = saved.profiles.filter(isProfile);
  else storageRecovered = true;
  if (saved.anniversaries === undefined) next.anniversaries = [];
  else if (Array.isArray(saved.anniversaries)) next.anniversaries = saved.anniversaries.filter(isAnniversary);
  else storageRecovered = true;
  if (saved.activeId === undefined) next.activeId = null;
  else if (typeof saved.activeId === "string" || saved.activeId === null) next.activeId = saved.activeId;
  else storageRecovered = true;
  if (saved.textSize === undefined) next.textSize = DEFAULTS.textSize;
  else if (["auto", "normal", "large", "xlarge"].includes(String(saved.textSize))) next.textSize = saved.textSize as State["textSize"];
  else storageRecovered = true;
  if (saved.speechRate === undefined) next.speechRate = DEFAULTS.speechRate;
  else if (typeof saved.speechRate === "number" && saved.speechRate >= 0.5 && saved.speechRate <= 2) next.speechRate = saved.speechRate;
  else storageRecovered = true;
  if (saved.swipeSensitivity === undefined) next.swipeSensitivity = DEFAULTS.swipeSensitivity;
  else if (["roomy", "normal", "quick"].includes(String(saved.swipeSensitivity))) next.swipeSensitivity = saved.swipeSensitivity as State["swipeSensitivity"];
  else storageRecovered = true;
  if (saved.tabVisits === undefined) next.tabVisits = {};
  else if (record(saved.tabVisits) && Object.values(saved.tabVisits).every((v) => integer(v, 0, 1000000))) next.tabVisits = saved.tabVisits as State["tabVisits"];
  else storageRecovered = true;
  if (saved.focus === undefined) next.focus = DEFAULTS.focus;
  else if (["", "health", "money", "family", "love", "friend", "work"].includes(String(saved.focus))) next.focus = saved.focus as State["focus"];
  else storageRecovered = true;
  if (saved.theme === undefined) next.theme = DEFAULTS.theme;
  else if (["light", "dark", "auto"].includes(String(saved.theme))) next.theme = saved.theme as State["theme"];
  else storageRecovered = true;
  if (saved.depth === undefined) next.depth = DEFAULTS.depth;
  else if (["full", "short"].includes(String(saved.depth))) next.depth = saved.depth as State["depth"];
  else if (saved.depth !== undefined) storageRecovered = true;
  if (typeof saved.shortToday === "boolean") next.shortToday = saved.shortToday;
  else if (saved.shortToday === undefined && saved.depth !== undefined) next.depth = DEFAULTS.depth;
  else if (saved.shortToday !== undefined) storageRecovered = true;
  if (saved.draws === undefined) next.draws = freshState().draws;
  else if (record(saved.draws) && typeof saved.draws.date === "string" && record(saved.draws.byKey))
    next.draws = saved.draws as State["draws"];
  else storageRecovered = true;
  if (saved.diary === undefined) next.diary = {};
  else if (isDiary(saved.diary)) next.diary = saved.diary;
  else storageRecovered = true;
  if (saved.cookies === undefined) next.cookies = {};
  else if (stringMap(saved.cookies)) next.cookies = saved.cookies;
  else storageRecovered = true;
  if (saved.lastBackup === undefined) next.lastBackup = DEFAULTS.lastBackup;
  else if (typeof saved.lastBackup === "string") next.lastBackup = saved.lastBackup;
  else storageRecovered = true;
  if (saved.backupDismissed === undefined) next.backupDismissed = DEFAULTS.backupDismissed;
  else if (typeof saved.backupDismissed === "string") next.backupDismissed = saved.backupDismissed;
  else storageRecovered = true;
  if (typeof saved.greetingShown === "string") next.greetingShown = saved.greetingShown;
  if (stringMap(saved.lightDay)) next.lightDay = saved.lightDay;
  if (stringMap(saved.newLight)) next.newLight = saved.newLight;
  if (Array.isArray(saved.nightSeen)) next.nightSeen = saved.nightSeen.filter((id): id is string => typeof id === "string");
  next.lightSound = saved.lightSound !== false;
  next.startStyle = saved.startStyle === "classic" ? "classic" : "light";
  if (integer(saved.newYearSeen, 0, 3000)) next.newYearSeen = saved.newYearSeen as number;
  if (integer(saved.newYearHidden, 0, 3000)) next.newYearHidden = saved.newYearHidden as number;
  next.calendarPlain = saved.calendarPlain === true;
  if (saved.streak === undefined) next.streak = freshState().streak;
  else if (record(saved.streak) && integer(saved.streak.count, 0, 100000) && typeof saved.streak.last === "string")
    next.streak = saved.streak as State["streak"];
  else storageRecovered = true;
  if (saved.mascotCache === undefined) next.mascotCache = {};
  else if (stringMap(saved.mascotCache)) next.mascotCache = saved.mascotCache;
  else storageRecovered = true;
  if (saved.discoveries === undefined) next.discoveries = {};
  else if (isDiscoveryMap(saved.discoveries)) next.discoveries = saved.discoveries;
  else storageRecovered = true;
  // 모든 휴대폰의 화면 색을 한 번만 「밝게」로 되돌린다. 그 뒤에 설정에서 고른 값은 지킨다.
  if (saved.brightOnce !== true) next.theme = "light";
  // 예전 기본(자세히)을 한 번만 간단히로 옮긴다. 옮긴 뒤에는 설정에서 고른 값을 지킨다.
  if (!next.shortToday) {
    next.depth = DEFAULTS.depth;
    next.shortToday = true;
  }
  if (Array.isArray(saved.profiles) && next.profiles.length !== saved.profiles.length) storageRecovered = true;
  if (Array.isArray(saved.anniversaries) && next.anniversaries.length !== saved.anniversaries.length) storageRecovered = true;
  if (!next.profiles.some((p) => p.id === next.activeId)) next.activeId = next.profiles[0]?.id ?? null;
  return next;
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? recover(JSON.parse(raw)) : freshState();
  } catch {
    storageRecovered = true;
    return freshState();
  }
}

export const state = load();
/** 읽지 못한 저장 칸이 있어 기본값으로 복구했는지. 처음 화면에서 한 번 알린다. */
export const recoveredStorage = () => storageRecovered;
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

/** 폰의 글자 크기 설정을 재서 보통/크게/아주 크게 중 하나로 돌려준다. (휴대폰 기본 크기 = 「크게」) */
export function phoneTextSize(): "normal" | "large" | "xlarge" {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden;font-size:medium";
  document.body.append(probe);
  let scale = parseFloat(getComputedStyle(probe).fontSize) / 16;
  probe.style.font = "-apple-system-body";
  const ios = parseFloat(getComputedStyle(probe).fontSize);
  if (ios > 0 && probe.style.font) scale = Math.max(scale, ios / 17);
  probe.remove();
  return scale < 0.95 ? "normal" : scale < 1.2 ? "large" : "xlarge";
}

/** 「자동」이면 폰 설정을 따라간 실제 크기, 아니면 고른 크기. */
export const effectiveTextSize = (): "normal" | "large" | "xlarge" => (state.textSize === "auto" ? phoneTextSize() : state.textSize);
