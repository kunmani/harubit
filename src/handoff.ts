/**
 * 안드로이드에서 크롬이 아닌 곳(삼성 인터넷, 카카오톡 안의 화면 등)으로 열면 크롬으로 넘긴다.
 * 아이폰은 카카오톡 안의 화면일 때만 Safari로 넘긴다. 삼성 인터넷은 다크 모드가 앱 색을 바꾼다.
 * 저장소는 브라우저마다 따로라서 넣어 둔 정보는 주소의 # 뒤에 실어 보낸다. # 뒤는 서버로 전송되지 않는다.
 */
import { importBackup } from "./backup";
import { device } from "./install";
import { save, state } from "./store";
import { button, toast } from "./ui";

const MOVE = "#move=";
/** 주소가 너무 길면 넘어가지 않는 휴대폰이 있어, 넘치면 일기와 관상·손금 기록을 뺀다. */
const MAX = 8000;
const TRIED = "harubit2.left";

/** 인자를 한꺼번에 펼치면 긴 일기에서 터지므로 나눠서 글자로 바꾼다. */
const encode = (data: unknown) => {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let binary = "";
  for (let i = 0; i < bytes.length; i += 4096) binary += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const decode = (text: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

function packed(): string {
  if (!state.profiles.length) return "";
  const { profiles, anniversaries, diary, discoveries, activeId, textSize, speechRate, swipeSensitivity, tabVisits, focus, theme, depth, lastBackup, backupDismissed } = state;
  const data = { app: "harubit", profiles, anniversaries, diary, discoveries, activeId, settings: { textSize, speechRate, swipeSensitivity, tabVisits, focus, theme, depth, lastBackup, backupDismissed } };
  const full = encode(data);
  return MOVE + (full.length <= MAX ? full : encode({ ...data, diary: {}, discoveries: {}, noDiary: true }));
}

const TAPPED = "harubit2.tapped";
/** 안드로이드에서 크롬인 척하는 다른 브라우저와 앱 안의 화면 */
const NOT_CHROME = /SamsungBrowser|EdgA|Whale|OPR|Firefox|MiuiBrowser|YaBrowser|UCBrowser|KAKAOTALK|NAVER|DaumApps|Instagram|FBAN|FBAV|Line\/|; wv\)/i;

/** 지금 화면이 다른 브라우저로 옮겨야 하는 곳인지 */
export function outsideChrome(ua = navigator.userAgent): boolean {
  const { os, inApp } = device(ua);
  if (os === "android") return !/Chrome\//.test(ua) || NOT_CHROME.test(ua);
  return os === "ios" && inApp === "kakao";
}

export function leave(): void {
  const base = new URL("./", document.baseURI).href;
  const url = base + packed();
  if (device().os !== "android") {
    location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
    return;
  }
  // 크롬이 없는 휴대폰은 「stay」를 붙인 주소로 돌아와 그대로 쓴다.
  location.href = `intent://${url.replace(/^https?:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(`${base}?stay=1`)};end`;
}

/**
 * 링크를 열자마자 넘긴다. 넘어가지 못해 돌아온 경우와 홈 화면에 설치해 연 앱은 그대로 둔다.
 * 다만 삼성 인터넷으로 설치한 앱은 「밝게」를 골라도 어둡게 보여서 함께 넘긴다.
 */
export function autoLeave(): void {
  if (!outsideChrome()) return;
  if (matchMedia("(display-mode: standalone)").matches && !/SamsungBrowser/.test(navigator.userAgent)) return;
  if (new URLSearchParams(location.search).has("stay")) sessionStorage.setItem(TAPPED, "1");
  if (sessionStorage.getItem(TRIED) || sessionStorage.getItem(TAPPED)) return;
  sessionStorage.setItem(TRIED, "1");
  // 화면이 다 뜨기 전에 넘기면 넘어가지 않았을 때 화면이 덜 그려진 채 남는다.
  if (document.readyState === "complete") leave();
  else addEventListener("load", () => setTimeout(leave, 300), { once: true });
  // 누르지 않은 이동은 막는 브라우저가 있어, 화면에 남아 있으면 처음 누를 때 한 번 더 넘긴다.
  const again = () => {
    if (sessionStorage.getItem(TAPPED)) return;
    sessionStorage.setItem(TAPPED, "1");
    leave();
  };
  addEventListener("click", again, { capture: true, once: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) sessionStorage.setItem(TAPPED, "1"); // 넘어간 것이다.
  }, { once: true });
}

/** 저절로 넘어가지 않았을 때 누르는 버튼 */
export const leaveButton = (cls: string): HTMLButtonElement | null =>
  outsideChrome() ? button(device().os === "android" ? "크롬으로 열기" : "Safari로 열기", leave, cls) : null;

/** 넘겨받은 정보를 저장한다. 이미 넣어 둔 가족이 있으면 덮어쓰지 않는다. */
export async function receive(): Promise<void> {
  if (!location.hash.startsWith(MOVE)) return;
  const text = location.hash.slice(MOVE.length);
  history.replaceState(null, "", location.pathname + location.search);
  if (state.profiles.length) return;
  try {
    const json = decode(text);
    await importBackup(json);
    const { activeId, settings, noDiary } = JSON.parse(json);
    if (state.profiles.some((p) => p.id === activeId)) state.activeId = activeId;
    const pick = <K extends "textSize" | "focus" | "theme" | "depth">(key: K, allowed: (typeof state)[K][]) => {
      if (allowed.includes(settings?.[key])) state[key] = settings[key];
    };
    pick("textSize", ["auto", "normal", "large", "xlarge"]);
    pick("focus", ["", "health", "money", "family", "love", "friend", "work"]);
    pick("theme", ["light", "dark", "auto"]);
    pick("depth", ["full", "short"]);
    if (["roomy", "normal", "quick"].includes(settings?.swipeSensitivity)) state.swipeSensitivity = settings.swipeSensitivity;
    if (settings?.tabVisits && typeof settings.tabVisits === "object")
      state.tabVisits = Object.fromEntries(
        Object.entries(settings.tabVisits).filter((entry): entry is [string, number] =>
          typeof entry[1] === "number" && Number.isFinite(entry[1]) && entry[1] >= 0 && entry[1] <= 1000000));
    const rate = settings?.speechRate;
    if (typeof rate === "number" && rate >= 0.5 && rate <= 2) state.speechRate = rate;
    if (typeof settings?.lastBackup === "string" && /^\d{4}-\d{2}-\d{2}$/.test(settings.lastBackup)) state.lastBackup = settings.lastBackup;
    if (typeof settings?.backupDismissed === "string" && /^\d{4}-\d{2}-\d{2}$/.test(settings.backupDismissed)) state.backupDismissed = settings.backupDismissed;
    save();
    toast(noDiary ? "가족 정보를 가져왔어요. 일기와 관상·손금 기록은 양이 많아 옮기지 못했어요." : "넣어 두었던 정보를 가져왔어요.");
  } catch {
    toast("정보를 가져오지 못했어요.");
  }
}
