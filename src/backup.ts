/** 가족 정보·기념일을 파일로 내보내고 가져온다. */
import { download } from "./card-image";
import { call } from "./engine";
import { DISCOVERY_MAX, localDate, save, state, type Anniversary, type Diary, type Discovery, type Profile } from "./store";

export const BACKUP_MAX_BYTES = 2_000_000;

export function exportBackup(): void {
  const data = { app: "harubit", version: 1, profiles: state.profiles, anniversaries: state.anniversaries, diary: state.diary, discoveries: state.discoveries };
  download(new Blob([JSON.stringify(data)], { type: "application/json" }), `하루빛-백업-${localDate()}.json`);
  state.lastBackup = localDate();
  state.backupDismissed = "";
  save();
}

const int = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const text = (v: unknown) => typeof v === "string" && v.length > 0 && v.length <= 40;
const safeId = (v: unknown): v is string =>
  typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v) &&
  !["__proto__", "prototype", "constructor"].includes(v);
const isCalendar = (v: unknown) => v === "solar" || v === "lunar";
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

const isProfile = (p: any): p is Profile =>
  !!p && safeId(p.id) && text(p.name) && isCalendar(p.calendar) && typeof p.leap === "boolean" && int(p.year, 1900, 2100) &&
  int(p.month, 1, 12) && int(p.day, 1, 31) && (p.hour === null || int(p.hour, 0, 23)) && int(p.minute, 0, 59) &&
  (p.gender === "남" || p.gender === "여") && text(p.city);
const isAnniversary = (a: any): a is Anniversary =>
  !!a && safeId(a.id) && text(a.title) && isCalendar(a.calendar) && int(a.month, 1, 12) && int(a.day, 1, 31);

const isDiary = (d: any): d is Diary =>
  isRecord(d) && Object.keys(d).length <= 100 && Object.entries(d).every(([id, book]: [string, any]) =>
    safeId(id) && isRecord(book) && Object.keys(book).length <= 500 && Object.entries(book).every(([date, v]: [string, any]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) && ["good", "soso", "hard"].includes(v?.mood) &&
      typeof v.memo === "string" && v.memo.length <= 60 && int(v.score, 0, 100)));

const isDrawing = (d: any): boolean =>
  !!d && int(d.w, 1, 4000) && int(d.h, 1, 8000) && Array.isArray(d.strokes) && d.strokes.length <= 40 &&
  d.strokes.every((s: any) => !!s && text(s.part) && (s.label === undefined || text(s.label)) && Array.isArray(s.pts) && s.pts.length <= 120 && s.pts.every(Number.isFinite));
const isDiscovery = (d: any): d is Discovery =>
  !!d && safeId(d.id) && ["face", "hand", "quiz"].includes(d.kind) && text(d.title) && typeof d.text === "string" && d.text.length <= 2000 &&
  /^\d{4}-\d{2}-\d{2}$/.test(d.date) && (d.element === undefined || ["목", "화", "토", "금", "수"].includes(d.element)) &&
  (d.levels === undefined || (isRecord(d.levels) && Object.keys(d.levels).length <= 30 &&
    Object.values(d.levels).every((v) => typeof v === "boolean" || int(v, 0, 2)))) &&
  (d.drawing === undefined || isDrawing(d.drawing)) && (d.side === undefined || d.side === "left" || d.side === "right") &&
  (d.picks === undefined || (Array.isArray(d.picks) && d.picks.length <= 3 && d.picks.every((v: unknown) => v === null || int(v, 0, 2))));
const isDiscoveries = (d: any): d is Record<string, Discovery[]> =>
  isRecord(d) && Object.keys(d).length <= 100 && Object.entries(d).every(([id, list]) =>
    safeId(id) && Array.isArray(list) && list.length <= DISCOVERY_MAX && list.every(isDiscovery));

/** 같은 id는 파일의 내용으로 바꾸고, 나머지는 지우지 않고 더한다. */
export async function importBackup(json: string): Promise<{ profiles: number; anniversaries: number }> {
  if (new TextEncoder().encode(json).byteLength > BACKUP_MAX_BYTES)
    throw new Error("백업 파일이 너무 커서 가져올 수 없어요. 2MB보다 작은 파일을 골라 주세요.");
  let data: any;
  try {
    data = JSON.parse(json);
  } catch {
    data = null;
  }
  if (!["harubit", "oneulgyeol", "bokdam"].includes(data?.app) || !Array.isArray(data.profiles) || data.profiles.length > 100 ||
      !Array.isArray(data.anniversaries) || data.anniversaries.length > 1000 ||
      !data.profiles.every(isProfile) || !data.anniversaries.every(isAnniversary) ||
      (data.diary !== undefined && !isDiary(data.diary)) ||
      (data.discoveries !== undefined && !isDiscoveries(data.discoveries)))
    throw new Error("하루빛에서 만든 백업 파일이 아닙니다.");
  const errors = await call<string[]>("validate_backup", { profiles: data.profiles, anniversaries: data.anniversaries });
  if (errors.length) throw new Error(errors[0]);
  const merge = <T extends { id: string }>(old: T[], next: T[]) => [...new Map([...old, ...next].map((x) => [x.id, x])).values()];
  const nextState = {
    ...state,
    profiles: merge(state.profiles, data.profiles),
    anniversaries: merge(state.anniversaries, data.anniversaries),
    diary: Object.fromEntries(Object.entries(state.diary)),
    discoveries: Object.fromEntries(Object.entries(state.discoveries)),
  };
  for (const [id, book] of Object.entries((data.diary ?? {}) as Diary))
    nextState.diary[id] = { ...nextState.diary[id], ...book };
  for (const [id, list] of Object.entries((data.discoveries ?? {}) as Record<string, Discovery[]>))
    nextState.discoveries[id] = merge(nextState.discoveries[id] ?? [], list).sort((a, b) => b.date.localeCompare(a.date)).slice(0, DISCOVERY_MAX);
  if (nextState.profiles.length > 100 || nextState.anniversaries.length > 1000 ||
      !isDiary(nextState.diary) || !isDiscoveries(nextState.discoveries))
    throw new Error("가져온 뒤 저장할 수 있는 양을 넘었어요. 필요 없는 가족이나 오래된 기록을 지우고 다시 해 주세요.");
  nextState.activeId ??= nextState.profiles[0]?.id ?? null;
  nextState.lastBackup = localDate();
  nextState.backupDismissed = "";
  if (!save(nextState)) throw new Error("휴대폰 저장 공간이 부족해 가져오지 못했어요. 브라우저의 다른 사이트 자료를 지운 뒤 다시 해 주세요.");
  Object.assign(state, nextState);
  return { profiles: data.profiles.length, anniversaries: data.anniversaries.length };
}

export function backupDue(): boolean {
  if (!state.profiles.length) return false;
  const day = 86400000;
  const now = Date.parse(`${localDate()}T00:00:00Z`);
  const saved = state.lastBackup ? Date.parse(`${state.lastBackup}T00:00:00Z`) : 0;
  const dismissed = state.backupDismissed ? Date.parse(`${state.backupDismissed}T00:00:00Z`) : 0;
  if (dismissed && now - dismissed < day * 30) return false;
  return !saved || now - saved >= day * 30;
}
