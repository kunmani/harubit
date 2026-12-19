import { icon, type IconName } from "./icons";
import { backupDue } from "./backup";
import { save, state } from "./store";
import { h } from "./ui";

export const TAB_ITEMS = [
  ["today", "today", "오늘"],
  ["reading", "reading", "운세"],
  ["me", "scan", "관상 손금"],
  ["fun", "tarot", "재미"],
  ["family", "friend", "가족"],
] as const;
export type TabKey = (typeof TAB_ITEMS)[number][0];
const tabName = (key: TabKey) => TAB_ITEMS.find(([id]) => id === key)![2];
const threshold = () => ({ roomy: 90, normal: 58, quick: 36 })[state.swipeSensitivity];

/** 눌러 볼 것이 있는 메뉴에 작은 점을 붙인다. 보고 있는 메뉴에는 붙이지 않는다. */
export function tabHasNews(key: TabKey): boolean {
  if (key === "today") return backupDue();
  if (key === "reading") {
    const now = new Date();
    const season = now.getMonth() >= 9 || now.getMonth() < 2;
    const target = now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0);
    return season && state.newYearSeen !== target;
  }
  return false;
}

/** 알약은 메뉴를 다시 그려도 그대로 두어야 옛 자리에서 새 자리로 미끄러진다. */
const pill = h("span", { class: "tab-pill" });
pill.setAttribute("aria-hidden", "true");

export function renderTabs(tabs: HTMLElement, route: () => string, active: TabKey): void {
  const index = TAB_ITEMS.findIndex(([key]) => key === active);
  if (index >= 0) pill.style.setProperty("--tab-i", String(index));
  pill.hidden = index < 0;
  // 알약을 DOM에서 떼었다 붙이면 움직임이 끊기므로, 탭 링크만 바꾼다.
  if (pill.parentElement !== tabs) tabs.prepend(pill);
  tabs.querySelectorAll("a").forEach((a) => a.remove());
  tabs.append(...TAB_ITEMS.map(([key, mark, label]) => {
    const a = h("a", { href: `#${key}` }, h("span", { class: "tab-icon" }, icon(mark as IconName)), h("span", { class: "tab-label" },
      // 「아주 크게」에서는 한 줄이 되도록 뒷말을 숨긴다.
      ...(key === "me" ? ["관상", h("span", { class: "tab-more" }, " 손금")] : [label])));
    if (key === active) a.setAttribute("aria-current", "page");
    else if (tabHasNews(key)) {
      const dot = h("span", { class: "tab-dot" });
      dot.setAttribute("aria-hidden", "true");
      a.append(dot);
    }
    let hold = 0;
    let held = false;
    const clear = () => { clearTimeout(hold); hold = 0; };
    a.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "touch" || event.isPrimary === false) return;
      held = false;
      clear();
      hold = window.setTimeout(() => {
        held = true;
        if (route() === key) scrollTo({ top: 0, behavior: "smooth" });
        else location.hash = `#${key}`;
      }, 550);
    }, { passive: true });
    for (const type of ["pointerup", "pointercancel", "pointerleave"] as const) a.addEventListener(type, clear);
    a.addEventListener("click", (event) => {
      if (!held) return;
      event.preventDefault();
      held = false;
    });
    a.addEventListener("contextmenu", (event) => event.preventDefault());
    return a;
  }));
}

type Start = { x: number; y: number; time: number; id: number; horizontal: boolean };

export function enableTabSwipes(app: HTMLElement, tabs: HTMLElement, route: () => string): void {
  let start: Start | null = null;
  let lastMove = 0;
  const blocked = "a, input, select, textarea, summary, dialog, canvas, .deck, .fan, .scan-view.editing, .spark, .strip, .toc, [data-no-swipe]";
  const hint = (key: TabKey, direction: "left" | "right") => {
    const link = tabs.querySelector<HTMLAnchorElement>(`a[href="#${key}"]`);
    if (!link) return;
    link.classList.remove("swipe-left", "swipe-right");
    void link.offsetWidth;
    link.classList.add(`swipe-${direction}`);
    window.setTimeout(() => link.classList.remove("swipe-left", "swipe-right"), 320);
  };
  app.addEventListener("touchstart", (event) => {
    const touch = event.touches[0];
    if (event.touches.length !== 1 || !touch || (event.target as Element).closest(blocked) || Date.now() - lastMove < 420)
      return void (start = null);
    start = { x: touch.clientX, y: touch.clientY, time: Date.now(), id: touch.identifier, horizontal: false };
  }, { passive: true });
  app.addEventListener("touchmove", (event) => {
    if (!start || event.touches.length !== 1) return;
    const touch = [...event.touches].find((item) => item.identifier === start!.id);
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (!start.horizontal && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) start.horizontal = true;
    if (start.horizontal) event.preventDefault();
  }, { passive: false });
  const finish = (event: TouchEvent) => {
    if (!start) return;
    const touch = [...event.changedTouches].find((item) => item.identifier === start!.id);
    if (!touch && event.type !== "touchcancel") return;
    const from = start;
    start = null;
    if (event.type === "touchcancel" || !from.horizontal || Date.now() - from.time > 1200 || !touch) return;
    const dx = touch.clientX - from.x;
    const dy = touch.clientY - from.y;
    if (Math.abs(dx) < threshold() || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (tabs.hidden || document.querySelector("dialog[open]")) return;
    const currentKey = route();
    const current = TAB_ITEMS.findIndex(([key]) => key === currentKey);
    if (current < 0) return;
    const next = TAB_ITEMS[current + (dx < 0 ? 1 : -1)]?.[0];
    if (!next) return;
    event.preventDefault();
    lastMove = Date.now();
    location.hash = `#${next}`;
    window.setTimeout(() => hint(next, dx < 0 ? "left" : "right"), 30);
  };
  app.addEventListener("touchend", finish, { passive: false });
  app.addEventListener("touchcancel", finish, { passive: true });
}

export function recordTabVisit(key: TabKey): void {
  state.tabVisits[key] = (state.tabVisits[key] ?? 0) + 1;
  save();
}

export function recommendedTab(): { key: TabKey; label: string } | null {
  const [key, count] = (Object.entries(state.tabVisits) as [TabKey, number][])
    .filter(([id]) => id !== "today" && TAB_ITEMS.some(([item]) => item === id))
    .sort((a, b) => b[1] - a[1])[0] ?? [];
  return key && count > 0 ? { key, label: tabName(key) } : null;
}

/** 누르면 폰이 아주 짧게 떨린다(지원하는 폰만). 「움직임 줄이기」를 켠 분에게는 떨지 않는다. */
export function enableTapFeel(): void {
  if (!("vibrate" in navigator)) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || reduce.matches) return;
    const target = (event.target as Element | null)?.closest?.(".btn, .choice, .nav-chip, #tabs a, .day");
    // 「빛 받기」는 누르는 동안의 긴 떨림을 따로 낸다.
    if (target && !target.matches(".light-hold")) navigator.vibrate(8);
  }, { passive: true });
}
