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

const app = document.getElementById("app")!;
const tabs = document.getElementById("tabs")!;
let turn = 0;
let started = false;
/** 설정에서 「처음 화면 보기」를 누른 상태 */
let revisit = false;
let shownDate = localDate();

const route = (): Route => {
  const key = location.hash.slice(1);
  return key in ROUTES ? (key as Route) : "today";
};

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
  const { title, render } = ROUTES[key];
  // 설정은 앱 공용 화면이라 사람 고르기를 붙이지 않는다.
  const heading = key === "today" ? h("h1", { class: "sr-only" }, title)
    : h("header", { class: "appbar" }, h("h1", {}, title),
      // 가족·설정 화면은 모두의 화면이라 사람 고르기를 붙이지 않는다.
      key === "settings" ? null : h("div", { class: "appbar-tools" }, key === "family" ? null : whoPicker(), settingsLink()));
  tabs.hidden = false;
  // 설정은 아래 메뉴 대신 화면 오른쪽 위에 둔다.
  tabs.replaceChildren(...(Object.keys(ROUTES) as Route[]).filter((k) => k !== "settings" && k !== "calendar").map((k) => {
    const a = h("a", { href: `#${k}` }, h("span", { class: "tab-icon" }, icon(ROUTES[k].icon)), ROUTES[k].label);
    // 좋은 날은 운세에서 이어지는 화면이라 「운세」를 켜 둔다.
    if (k === (key === "calendar" ? "reading" : key)) a.setAttribute("aria-current", "page");
    return a;
  }));
  app.replaceChildren(heading, skeleton());
  try {
    const nodes = await render();
    if (mine !== turn) return;
    app.dataset.route = key;
    app.replaceChildren(heading, ...nodes);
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
  if (!document.hidden && state.profiles.length && shownDate !== localDate()) void show();
});
// 새 버전 안내: 새 서비스워커가 자리를 잡으면 눌러서 바꿀 수 있게 알린다.
function saveForOffline(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker;
  let had = !!sw.controller; // 처음 설치할 때는 알리지 않는다.
  sw.addEventListener("controllerchange", () => {
    if (had && !document.querySelector(".update")) document.body.append(button("새 내용이 있어요 · 눌러서 바꾸기", () => location.reload(), "btn update"));
    had = true;
  });
  void sw.register("./sw.js").then((reg) => document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void reg.update().catch(() => {});
  }));
}
addEventListener("storage-error", () => toast("저장 공간이 부족해 변경한 내용이 휴대폰에 남지 않았어요. 저장 공간을 확인해 주세요."));
void start();
