/** 시작 화면 — 해가 떠오르는 색의 첫 장. 누를 것은 크게 두세 개만. */
import { icon } from "../icons";
import { installBox } from "../install";
import { smsApp } from "../share";
import { kakaoTile } from "../kakao";
import { state } from "../store";
import { brandMark, brightenButton, button, h, tile } from "../ui";
import { applyAppearance } from "./settings";

/** 저장된 가족이 있으면 이만큼 지나 저절로 넘어간다. */
const AUTO_MS = 6000;

/** auto: 아무것도 누르지 않으면 저절로 넘어갈지 */
export function landing(onStart: () => void, auto = false): HTMLElement {
  let done = false;
  let timer = 0;
  const start = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    onStart();
  };
  const screen = h("section", { class: "landing" },
    h("div", { class: "landing-main" },
      brandMark(),
      h("p", { class: "brand" }, "하루빛"),
      h("h1", {}, "오늘 하루,", h("br"), "미리 밝혀 드려요"),
      h("p", { class: "sub" }, "사주 · 좋은 날 · 타로")),
    button("시작하기", start, "btn big start"),
    h("div", { class: "more" },
      kakaoTile(),
      tile("mail", "문자", "문자로 보내기", smsApp),
      installBox(true)),
    // 색을 억지로 바꾸는 일은 삼성 인터넷에서 생겨, 거기에서만 처음 화면에 보여준다.
    state.brighten || /SamsungBrowser/.test(navigator.userAgent) ? brightenButton(applyAppearance, "btn link brighten") : null,
    h("p", { class: "privacy" }, icon("lock"), "입력한 정보는 이 휴대폰에만 저장됩니다."));
  // 버튼과 설치 안내를 뺀 빈 곳은 어디를 눌러도 시작한다.
  screen.addEventListener("click", (e) => {
    if (!(e.target as Element).closest("button, a, .more, .install-guide, .install-status")) start();
  });
  if (auto) {
    // 보내기·설치하기를 만지거나 화면을 움직이면 저절로 넘어가지 않는다.
    const stay = () => clearTimeout(timer);
    for (const type of ["pointerdown", "keydown", "wheel", "touchmove"]) screen.addEventListener(type, stay, { passive: true });
    timer = window.setTimeout(() => {
      if (screen.isConnected && !document.hidden) start();
    }, AUTO_MS);
  }
  return screen;
}
