/**
 * 어느 화면이 쓰이고 어디서 오류가 나는지 이 휴대폰에만 적어 둔다.
 * 자동으로 보내지 않고, 사용자가 설정에서 직접 눌러야 내용이 나간다.
 */
import { device } from "./install";
import { localDate, state } from "./store";

type Usage = { since: string; counts: Record<string, number>; errors: { date: string; where: string; message: string }[] };

const KEY = "harubit.usage";

export function readUsage(): Usage {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved?.counts && Array.isArray(saved.errors)) return saved;
  } catch { /* 망가진 기록은 새로 시작한다 */ }
  return { since: localDate(), counts: {}, errors: [] };
}

/** 기록에 실패해도 앱 사용에는 지장이 없어야 한다. */
function write(change: (u: Usage) => void): void {
  try {
    const usage = readUsage();
    change(usage);
    localStorage.setItem(KEY, JSON.stringify(usage));
  } catch { /* 저장 공간이 없으면 넘어간다 */ }
}

export const track = (name: string) => write((u) => (u.counts[name] = (u.counts[name] ?? 0) + 1));

/** 오류 글에 섞일 수 있는 가족 이름과 옮겨 온 정보를 가린다. */
function clean(text: string): string {
  let out = text.replace(/#move=\S+/g, "#move=(가림)");
  for (const p of state.profiles) out = out.split(p.name).join("○○");
  return out.slice(0, 160);
}

export const recordError = (where: string, error: unknown) => write((u) => {
  const message = clean(error instanceof Error ? error.message : String(error));
  u.errors = [{ date: localDate(), where, message }, ...u.errors.filter((e) => e.message !== message)].slice(0, 20);
});

export function watchErrors(): void {
  addEventListener("error", (e) => recordError("화면", e.error ?? e.message));
  addEventListener("unhandledrejection", (e) => recordError("처리", e.reason));
}

export const clearUsage = () => localStorage.removeItem(KEY);

/** 만든 사람에게 보낼 글. 이름·생일·일기는 들어가지 않는다. */
export function usageReport(version: string): string {
  const u = readUsage();
  const { os, inApp } = device();
  return [
    `하루빛 ${version} 사용 기록 (${u.since} ~ ${localDate()})`,
    `휴대폰: ${os}${inApp ? ` / ${inApp}` : ""}`,
    "많이 본 화면",
    ...Object.entries(u.counts).sort((a, b) => b[1] - a[1]).map(([name, n]) => `- ${name}: ${n}번`),
    `오류 ${u.errors.length}건`,
    ...u.errors.map((e) => `- ${e.date} [${e.where}] ${e.message}`),
  ].join("\n");
}
