import "./compat";
import "pretendard/dist/web/variable/pretendardvariable.css";
import "./style.css";
import { call } from "./engine";
import { autoLeave, receive } from "./handoff";
import { loadingBar } from "./loading-bar";
import { icon } from "./icons";
import { renderCalendar } from "./screens/calendar";
import { renderFamily } from "./screens/family";
import { profileForm } from "./screens/profile";
import { renderReading } from "./screens/reading";
import { renderMe } from "./screens/me";
import { applyAppearance, backupPicker, renderSettings } from "./screens/settings";
import { renderFun } from "./screens/fun";
import { landing } from "./screens/landing";
import { renderToday } from "./screens/today";
import { activeProfile, localDate, recoveredStorage, save, state } from "./store";
import { recordError, track, watchErrors } from "./usage";
import { brandMark, button, card, h, segmented, settingsLink, stopSpeaking, toast, whoPicker } from "./ui";

const ROUTES = {
  today: { icon: "today" as const, label: "오늘", title: "오늘의 운세", render: renderToday },
  reading: { icon: "reading" as const, label: "운세", title: "운세 풀이", render: renderReading },
  calendar: { icon: "calendar" as const, label: "좋은 날", title: "좋은 날", render: renderCalendar },
  me: { icon: "scan" as const, label: "나", title: "나 알아보기", render: renderMe },
  fun: { icon: "tarot" as const, label: "재미", title: "재미 운세", render: renderFun },
  family: { icon: "friend" as const, label: "가족", title: "우리 가족", render: renderFamily },
  settings: { icon: "settings" as const, label: "설정", title: "설정", render: renderSettings },
};
type Route = keyof typeof ROUTES;
const TABS = ["today", "reading", "me", "fun", "family"] as const;

const app = document.getElementById("app")!;
const tabs = document.getElementById("tabs")!;
let turn = 0;
let started = false;
/** 설정에서 「처음 화면 보기」를 누른 상태 */
let revisit = false;
let shownDate = localDate();
let lastPage: (typeof TABS)[number] | null = null;
let pendingUpdate = false;

function usingScreen(): boolean {
  const active = document.activeElement;
  return !!document.querySelector("dialog[open], .camera, .profile-form") ||
    !!active?.matches("input:not([type='hidden']), textarea, select");
}

function applyPendingUpdate(): boolean {
  if (!pendingUpdate || usingScreen()) return false;
  pendingUpdate = false;
  location.reload();
  return true;
}

const route = (): Route => {
  const key = location.hash.slice(1);
  return key in ROUTES ? (key as Route) : "today";
};

function tabLink(key: Exclude<Route, "calendar" | "settings">, active: boolean): HTMLAnchorElement {
  const a = h("a", { href: `#${key}` }, h("span", { class: "tab-icon" }, icon(ROUTES[key].icon)), ROUTES[key].label);
  if (active) a.setAttribute("aria-current", "page");
  let hold = 0;
  let held = false;
  const clear = () => {
    clearTimeout(hold);
    hold = 0;
  };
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
}

function enableTabSwipes(): void {
  let start: { x: number; y: number; time: number; id: number; dx: number; horizontal: boolean } | null = null;
  const blocked = "button, a, input, select, textarea, summary, dialog, canvas, .deck, .fan, .scan-view, .strip, .toc";
  app.addEventListener("touchstart", (event) => {
    const touch = event.touches[0];
    if (event.touches.length !== 1 || !touch || (event.target as Element).closest(blocked)) return void (start = null);
    start = { x: touch.clientX, y: touch.clientY, time: Date.now(), id: touch.identifier, dx: 0, horizontal: false };
  }, { passive: true });
  app.addEventListener("touchmove", (event) => {
    if (!start || event.touches.length !== 1) return;
    const touch = [...event.touches].find((item) => item.identifier === start!.id);
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = Math.abs(touch.clientY - start.y);
    if (!start.horizontal && Math.abs(dx) > 12 && Math.abs(dx) > dy * 1.5) start.horizontal = true;
    if (!start.horizontal) return;
    event.preventDefault();
    start.dx = Math.max(-100, Math.min(100, dx * 0.55));
    app.style.transform = `translate3d(${start.dx}px, 0, 0)`;
    app.style.opacity = String(1 - Math.min(Math.abs(start.dx) / 500, 0.12));
  }, { passive: false });
  const finish = (event: TouchEvent) => {
    if (!start) return;
    const touch = [...event.changedTouches].find((item) => item.identifier === start!.id);
    if (!touch && event.type !== "touchcancel") return;
    const from = start;
    start = null;
    app.style.removeProperty("transform");
    app.style.removeProperty("opacity");
    if (event.type === "touchcancel" || !from.horizontal || Date.now() - from.time > 1200) return;
    const dx = touch ? touch.clientX - from.x : from.dx;
    const dy = touch ? touch.clientY - from.y : 0;
    if (Math.abs(dx) < 58 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (tabs.hidden || document.querySelector("dialog[open]")) return;
    const key = route() === "calendar" ? "reading" : route();
    const current = TABS.indexOf(key as (typeof TABS)[number]);
    if (current < 0) return;
    const next = TABS[current + (dx < 0 ? 1 : -1)];
    if (next) location.hash = `#${next}`;
  };
  app.addEventListener("touchend", finish, { passive: true });
  app.addEventListener("touchcancel", finish, { passive: true });
}

/** 카카오톡처럼 화면 높이가 달라지는 브라우저에서도 하단 메뉴를 실제 보이는 자리 위에 둔다. */
function pinBottomTabs(): void {
  const viewport = window.visualViewport;
  let frame = 0;
  const place = () => {
    if (!viewport) {
      tabs.style.removeProperty("top");
      tabs.style.removeProperty("bottom");
      return;
    }
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const top = viewport.offsetTop + viewport.height - tabs.offsetHeight - 10;
      tabs.style.bottom = "auto";
      tabs.style.top = `${Math.round(top)}px`;
    });
  };
  if (!viewport) return;
  viewport.addEventListener("resize", place);
  viewport.addEventListener("scroll", place);
  addEventListener("resize", place);
  addEventListener("hashchange", place);
  new ResizeObserver(place).observe(app);
  place();
}

const skeleton = () => {
  const box = h("div", { class: "loading", role: "status" },
    h("div", { class: "bone tall" }), h("div", { class: "bone" }), h("div", { class: "bone" }),
    loadingBar() ?? h("p", {}, "잠시만 기다려 주세요…"));
  return box;
};

/** 처음 쓰는 화면에서 먼저 보기 편한 글자 크기를 고른다. */
const textSizeCard = () => card("글자 크기를 골라 주세요",
  segmented<typeof state.textSize>("글자 크기", [["normal", "보통"], ["large", "크게"], ["xlarge", "아주 크게"]], state.textSize, (v) => {
    state.textSize = v;
    save();
    applyAppearance();
  }));

/** 다른 휴대폰이나 브라우저에서 저장한 정보를 첫 화면에서 바로 가져온다. */
const restore = () => {
  const file = backupPicker(() => void show());
  return [button("저장한 정보 가져오기", () => file.click(), "btn big ghost"), file];
};

async function show(): Promise<void> {
  const mine = ++turn;
  stopSpeaking();
  document.querySelectorAll("dialog.sheet").forEach((d) => d.remove());
  shownDate = localDate();
  applyAppearance();
  app.dataset.route = "";
  if (started) scrollTo(0, 0);

  // 앱을 열 때마다 로고가 있는 시작 화면부터 보여준다.
  if (revisit || !started) {
    tabs.hidden = true;
    app.replaceChildren(landing(() => {
      started = true;
      // 설정에서 다시 본 처음 화면은 오늘 화면으로 이어진다.
      if (revisit) {
        revisit = false;
        location.hash = "#today";
      } else void show();
    }, !revisit && !!activeProfile()));
    return;
  }

  started = true;

  if (!activeProfile()) {
    tabs.hidden = true;
    app.replaceChildren(h("header", { class: "welcome" },
      brandMark(),
      h("h1", {}, "반갑습니다"),
      h("p", {}, "당신의 하루를 밝힐 첫걸음이에요")), textSizeCard(), ...restore(), profileForm(null, () => {
      location.hash = "#today";
      void show();
    }));
    return;
  }
  const key = route();
  const page = key === "calendar" ? "reading" : key;
  const nextPage = TABS.find((item) => item === page);
  delete app.dataset.slide;
  if (nextPage && lastPage && nextPage !== lastPage) {
    app.dataset.slide = TABS.indexOf(nextPage) > TABS.indexOf(lastPage) ? "next" : "previous";
  }
  if (nextPage) lastPage = nextPage;
  const { title, render } = ROUTES[key];
  // 설정은 앱 공용 화면이라 사람 고르기를 붙이지 않는다.
  const heading = key === "today" ? h("h1", { class: "sr-only" }, title)
    : h("header", { class: "appbar" }, h("h1", {}, title),
      // 가족·설정 화면은 모두의 화면이라 사람 고르기를 붙이지 않는다.
      key === "settings" ? null : h("div", { class: "appbar-tools" }, key === "family" ? null : whoPicker(), settingsLink()));
  tabs.hidden = false;
  // 설정은 아래 메뉴 대신 화면 오른쪽 위에 둔다.
  // 좋은 날은 운세에서 이어지는 화면이라 「운세」를 켜 둔다.
  tabs.replaceChildren(...TABS.map((item) => tabLink(item, item === page)));
  app.replaceChildren(heading, skeleton());
  try {
    const nodes = await render();
    if (mine !== turn) return;
    app.dataset.route = key;
    app.replaceChildren(heading, ...nodes);
    if (applyPendingUpdate()) return;
    scrollTo(0, 0);
    track(ROUTES[key].label);
  } catch (error) {
    if (mine !== turn) return;
    recordError(ROUTES[key].label, error);
    app.replaceChildren(heading, h("p", { class: "error" }, (error as Error).message), button("다시 해 보기", () => void show(), "btn big"),
      button("설정에서 정보 고치기", () => (location.hash = "#settings"), "btn big secondary"));
  }
}

async function start(): Promise<void> {
  watchErrors();
  enableTabSwipes();
  pinBottomTabs();
  if (recoveredStorage()) toast("손상되거나 예전 자료 일부를 읽지 못해 기본값으로 복구했어요. 설정에서 가족 정보를 확인해 주세요.");
  // 시작 화면과 생일을 넣는 동안 계산 도구를 미리 받아 둔다.
  const warm = call("seasons", { today: localDate() }).catch(() => {});
  // 저장용 작업은 그 뒤에 시작해야 같은 파일을 두 번 받지 않는다.
  void warm.finally(saveForOffline);
  await receive();
  applyAppearance();
  void show();
  autoLeave();
}

addEventListener("hashchange", async () => {
  await receive();
  if (applyPendingUpdate()) return;
  revisit = false;
  void show();
});
addEventListener("show-landing", () => {
  revisit = true;
  void show();
});
addEventListener("redraw", () => void show());
// 지운 사람이 마지막이었으면 hash가 같아도 첫 화면으로 간다.
addEventListener("profiles-empty", () => void show());
// 켜 둔 채 날짜가 바뀌면 새 날의 운세로 다시 그린다.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  applyPendingUpdate();
  if (state.profiles.length && shownDate !== localDate()) void show();
});
// 새 파일이 자리를 잡으면 같은 화면에서 자동으로 한 번만 다시 열어 예전 화면을 오래 보여주지 않는다.
function saveForOffline(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker;
  let had = !!sw.controller;
  sw.addEventListener("controllerchange", () => {
    if (had) {
      if (usingScreen()) {
        pendingUpdate = true;
        toast("새 화면을 준비했어요. 지금 쓰는 일을 마친 뒤 다른 메뉴로 가면 바꿉니다.");
      } else location.reload();
    }
    had = true;
  });
  void sw.register("./sw.js").then((reg) => {
    void reg.update();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) void reg.update().catch(() => {});
    });
  });
}
addEventListener("storage-error", () => toast("저장 공간이 부족해 변경한 내용이 휴대폰에 남지 않았어요. 저장 공간을 확인해 주세요."));
void start();
