import "./compat";
import "pretendard/dist/web/variable/pretendardvariable.css";
import "./styles/foundation.css";
import "./styles/reading.css";
import "./styles/navigation.css";
import "./styles/onboarding.css";
import "./styles/responsive.css";
import "./styles/screens.css";
import "./styles/light.css";
import { call } from "./engine";
import { autoLeave, receive } from "./handoff";
import { loadingBar } from "./loading-bar";
import { enableTabSwipes, enableTapFeel, recordTabVisit, renderTabs, TAB_ITEMS, type TabKey } from "./navigation";
import { renderCalendar, resetCalendar } from "./screens/calendar";
import { renderFamily } from "./screens/family";
import { profileForm } from "./screens/profile";
import { renderReading } from "./screens/reading";
import { renderMe } from "./screens/me";
import { applyAppearance, backupPicker, renderSettings, textSizePicker } from "./screens/settings";
import { renderFun } from "./screens/fun";
import { starsPaint } from "./paint";
import { landing } from "./screens/landing";
import { renderToday } from "./screens/today";
import { activeProfile, localDate, recoveredStorage, state } from "./store";
import { recordError, track, watchErrors } from "./usage";
import { button, card, h, settingsLink, stopSpeaking, toast, whoPicker } from "./ui";
import { countVisits } from "./visit";

const ROUTES = {
  today: { label: "오늘", title: "오늘의 운세", render: renderToday },
  reading: { label: "운세", title: "운세", render: renderReading },
  calendar: { label: "좋은 날", title: "달력", render: renderCalendar },
  me: { label: "관상·손금", title: "관상 손금", render: renderMe },
  fun: { label: "재미", title: "재미", render: renderFun },
  family: { label: "가족", title: "가족", render: renderFamily },
  settings: { label: "설정", title: "설정", render: renderSettings },
};
type Route = keyof typeof ROUTES;

const app = document.getElementById("app")!;
const tabs = document.getElementById("tabs")!;
let turn = 0;
let started = false;
/** 설정에서 「처음 화면 보기」를 누른 상태 */
let revisit = false;
let shownDate = localDate();
let lastPage: TabKey | null = null;
let pendingUpdate = false;
let shownRoute: Route | null = null;
/** 달력을 닫으면 돌아갈 화면. 그 화면에서 바로 왔으면 「뒤로 가기」로 닫는다. */
let calendarFrom: Route = "today";
let calendarPushed = false;

function closeCalendar(): void {
  if (calendarPushed) history.back();
  else location.replace(`#${calendarFrom}`);
}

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

const skeleton = () => {
  // 처음 준비하는 동안에는 빛이 오는 그림을, 그 뒤의 짧은 기다림에는 빈 칸을 보여 준다.
  const bar = loadingBar();
  return h("div", { class: "loading", role: "status" },
    ...(bar ? [bar] : [h("div", { class: "bone tall" }), h("div", { class: "bone" }), h("div", { class: "bone" }), h("p", {}, "잠시만 기다려 주세요…")]));
};

/** 처음 쓰는 화면에서 먼저 보기 편한 글자 크기를 고른다. */
const textSizeCard = () => card("글자 크기를 골라 주세요", textSizePicker());

/** 다른 휴대폰이나 브라우저에서 저장한 정보를 첫 화면에서 바로 가져온다. */
const restore = () => {
  const file = backupPicker(() => void show());
  return [button("저장한 정보 가져오기", () => file.click(), "btn big outline"), file];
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
    app.replaceChildren(landing((target) => {
      started = true;
      // 설정에서 다시 본 처음 화면은 오늘 화면으로 이어진다.
      if (revisit) {
        revisit = false;
        location.hash = "#today";
        return;
      }
      // 자주 본 탭으로 바로 갈 때는 주소를 먼저 맞춘 뒤 연다(이미 같으면 바로 그림).
      if (target) {
        if (location.hash === `#${target}`) void show();
        else location.hash = `#${target}`;
        return;
      }
      void show();
    }, !revisit && !!activeProfile()));
    return;
  }

  started = true;

  if (!activeProfile()) {
    tabs.hidden = true;
    app.replaceChildren(h("header", { class: "welcome" },
      h("div", { class: "welcome-stars" }, starsPaint()),
      h("h1", {}, "반가워요"),
      h("p", {}, "내일의 빛을 여는 첫걸음이에요")), textSizeCard(), ...restore(), profileForm(null, () => {
      location.hash = "#today";
      void show();
    }));
    return;
  }
  const key = route();
  if (key === "calendar" && shownRoute !== "calendar") {
    resetCalendar();
    calendarPushed = !!shownRoute && shownRoute !== "settings";
    if (calendarPushed) calendarFrom = shownRoute!;
  }
  shownRoute = key;
  // 달력은 화면 전체를 쓰는 창이라 아래 메뉴를 감춘다.
  const page = key === "calendar" ? null : key;
  const nextPage = TAB_ITEMS.map(([item]) => item).find((item) => item === page);
  const entered = !!nextPage && nextPage !== lastPage;
  let slide = "";
  delete app.dataset.slide;
  if (nextPage && lastPage && nextPage !== lastPage) {
    slide = TAB_ITEMS.findIndex(([item]) => item === nextPage) > TAB_ITEMS.findIndex(([item]) => item === lastPage) ? "next" : "previous";
  }
  if (nextPage) lastPage = nextPage;
  const { title, render } = ROUTES[key];
  // 설정은 앱 공용 화면이라 사람 고르기를 붙이지 않는다.
  const heading = key === "today" ? h("h1", { class: "sr-only" }, title)
    : h("header", { class: "appbar" }, h("h1", {}, title),
      // 가족·설정 화면은 모두의 화면이라 사람 고르기를 붙이지 않는다.
      key === "settings" ? null : h("div", { class: "appbar-tools" }, key === "family" ? null : whoPicker(),
        key === "calendar" ? button("닫기 ✕", closeCalendar, "btn outline cal-close") : settingsLink()));
  tabs.hidden = key === "calendar";
  // 설정은 아래 메뉴 대신 화면 오른쪽 위에 둔다.
  if (page) renderTabs(tabs, route, page as TabKey);
  app.replaceChildren(heading, skeleton());
  try {
    const nodes = await render();
    if (mine !== turn) return;
    app.dataset.route = key;
    app.replaceChildren(heading, ...nodes);
    if (nextPage && entered) recordTabVisit(nextPage);
    if (slide) app.dataset.slide = slide;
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
  enableTabSwipes(app, tabs, route);
  enableTapFeel();
  if (recoveredStorage()) toast("손상되거나 예전 자료 일부를 읽지 못해 기본값으로 복구했어요. 설정에서 가족 정보를 확인해 주세요.");
  // 시작 화면과 생일을 넣는 동안 계산 도구를 미리 받아 둔다.
  const warm = call("seasons", { today: localDate() }).catch(() => {});
  // 저장용 작업은 그 뒤에 시작해야 같은 파일을 두 번 받지 않는다.
  void warm.finally(saveForOffline);
  await receive();
  applyAppearance();
  void show();
  autoLeave();
  countVisits();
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
        toast("새 화면을 준비했어요. 지금 쓰는 일을 마친 뒤 다른 메뉴로 가면 바꿔요.");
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
