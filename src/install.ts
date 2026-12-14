/** 「휴대폰에 설치하기」 — 기종과 브라우저를 알아보고, 할 수 있는 방법을 알려 준다. */
import { leave } from "./handoff";
import { share } from "./share";
import { withIcon } from "./icons";
import { button, h, tile } from "./ui";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let installEvent: InstallEvent | null = null;
/** 설치한 적이 있는지. 안드로이드는 설치한 앱과 브라우저가 저장소를 함께 써서 알 수 있다. */
const MARK = "harubit2.installed";
const UPDATED = "harubit2.updated";
const mark = (on: boolean) => (on ? localStorage.setItem(MARK, "1") : localStorage.removeItem(MARK));
const marked = () => localStorage.getItem(MARK) === "1";
let refresh = () => {};

addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e as InstallEvent;
  mark(false); // 다시 설치할 수 있다고 알려 오면 지운 것이다.
  refresh();
});
addEventListener("appinstalled", () => {
  mark(true);
  installEvent = null;
  refresh();
});

export type Device = { os: "ios" | "android" | "other"; inApp: "kakao" | "other" | null };

export function device(ua = navigator.userAgent, touches = navigator.maxTouchPoints): Device {
  // 아이패드는 자신을 맥이라고 알리므로 손가락 입력으로 가린다.
  const os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touches > 1) ? "ios" : /Android/.test(ua) ? "android" : "other";
  const inApp = /KAKAOTALK/i.test(ua) ? "kakao" : /NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|; wv\)/i.test(ua) ? "other" : null;
  return { os, inApp };
}

const installed = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

if (installed()) mark(true);

const appUrl = () => new URL("./", document.baseURI).href;

/** 카카오톡 같은 앱 안의 화면에서는 설치할 수 없어 바깥 브라우저로 연다. */
function openOutside({ os, inApp }: Device): void {
  const url = appUrl();
  if (inApp === "kakao" || os === "android") leave();
  else void share("Safari에서 열어 주세요.", url);
}

const steps = (...lines: string[]) => lines.map((line, i) => h("p", {}, h("strong", {}, `${i + 1}. `), line));

/** compact: 시작 화면의 작은 버튼. 상태 문구는 누른 뒤에만 보여 준다. */
export function installBox(compact = false): HTMLElement {
  const phone = device();
  const { os, inApp } = phone;
  const name = os === "ios" ? "아이폰·아이패드" : os === "android" ? "안드로이드폰" : "이 기기";
  const status = h("p", { class: "install-status" });
  status.setAttribute("role", "status");
  const guide = h("div", { class: "install-guide", hidden: true });

  const show = (...nodes: HTMLElement[]) => {
    guide.replaceChildren(...nodes);
    guide.hidden = false;
    guide.scrollIntoView({ block: "nearest" });
  };

  const press = async () => {
    status.hidden = false;
    if (inApp) {
      openOutside(phone);
      return show(h("p", {}, marked() || installed()
        ? "밖의 브라우저에서 열리면 「업데이트하기」를 눌러 주세요. 이미 저장한 가족 정보는 그대로 남아요."
        : "밖의 브라우저에서 열리면 「설치하기」를 눌러 주세요."),
        ...steps("화면이 넘어가지 않으면 오른쪽 위나 아래의 메뉴를 누르세요.",
          os === "ios" ? "「Safari로 열기」를 누르세요." : "「다른 브라우저로 열기」를 누르세요."));
    }
    // 삼성 인터넷으로 설치한 앱은 열 때마다 크롬으로 넘어가므로, 처음부터 크롬에서 설치하게 한다.
    // 「stay」는 크롬이 없어 되돌아온 주소라 그대로 설치한다.
    if (os === "android" && /SamsungBrowser/.test(navigator.userAgent) && !marked() && !installed() && !new URLSearchParams(location.search).has("stay")) {
      leave();
      return show(h("p", {}, "크롬에서 열리면 「설치하기」를 눌러 주세요. 그래야 밝은 색 그대로 보여요."));
    }
    if (marked() || installed()) {
      status.textContent = "최신 화면을 확인하는 중이에요. 잠시만 기다려 주세요…";
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        await reg?.update();
        sessionStorage.setItem(UPDATED, "1");
        const url = new URL(appUrl());
        url.searchParams.set("updated", String(Date.now()));
        location.replace(url);
      } catch {
        status.textContent = "지금은 최신 화면을 확인하지 못했어요. 인터넷 연결을 살핀 뒤 다시 눌러 주세요.";
      }
      return;
    }
    if (installEvent) {
      const event = installEvent;
      installEvent = null; // 한 번만 쓸 수 있다.
      await event.prompt();
      if ((await event.userChoice).outcome === "accepted") mark(true);
      return refresh();
    }
    if (os === "ios")
      return show(...steps("공유 버튼(네모에서 화살표가 위로 나가는 모양)을 누르세요. 안 보이면 「…」을 먼저 누르세요.",
        "목록을 올려 「홈 화면에 추가」를 누르세요.", "오른쪽 위 「추가」를 누르면 끝납니다."),
        h("p", {}, "이미 추가했다면 홈 화면에서 내일빛을 찾아 여세요."),
        h("p", {}, "가족 정보는 설치한 앱에서 입력하세요. 여기에 이미 넣었다면 설정의 「백업·옮기기」로 옮길 수 있어요."));
    if (os === "android")
      return show(...steps("브라우저의 메뉴(⋮ 또는 ≡)를 누르세요.", "「앱 설치」 또는 「홈 화면에 추가」를 누르세요.",
        "이미 설치했다면 홈 화면에서 내일빛을 찾아 여세요."));
    show(h("p", {}, "휴대폰에서 이 주소를 열어 설치해 주세요."), h("p", {}, appUrl()));
  };
  status.hidden = compact;
  const main = compact ? tile("phone", "설치하기", "휴대폰에 설치하기", () => void press()) : withIcon(button("휴대폰에 설치하기", () => void press(), "btn big secondary"), "phone");

  refresh = () => {
    const known = marked() || installed();
    const updated = sessionStorage.getItem(UPDATED) === "1";
    const label = known ? (os === "ios" ? "최신 화면 열기" : "업데이트하기") : "설치하기";
    main.lastChild!.textContent = known ? label : compact ? "설치하기" : "휴대폰에 설치하기";
    main.setAttribute("aria-label", known ? label : "휴대폰에 설치하기");
    status.hidden = compact && !updated;
    status.textContent = updated ? "업데이트를 확인했어요. 지금 보이는 화면이 최신입니다. 가족 정보도 그대로 남아 있어요."
      : known ? (os === "ios"
      ? "이미 설치한 내일빛이에요. 눌러도 가족 정보는 지워지지 않아요."
      : "이미 설치한 내일빛이에요. 홈 화면 아이콘과 가족 정보는 그대로 두고 최신 화면으로 엽니다.")
      : !isSecureContext ? "지금 주소(http)에서는 설치할 수 없어요."
      : inApp ? `${name} · 앱 안의 화면이라 바로 설치할 수 없어요. 누르면 브라우저로 엽니다.`
      : installEvent ? `${name} · 바로 설치할 수 있어요.`
      : os === "ios" ? `${name} · 설치할 수 있어요. 누르면 방법을 알려 드려요.`
      : os === "android" ? `${name} · 누르면 설치 방법을 알려 드려요.`
      : "휴대폰에서 열면 설치할 수 있어요.";
  };
  refresh();
  return h("div", { class: "install" }, main, status, guide);
}
