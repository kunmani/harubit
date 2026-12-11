/**
 * 삼성 인터넷의 다크 모드는 앱 색을 어둡게 바꾸고 앱에서는 막을 수 없다.
 * 크롬은 「밝게」를 지키므로 크롬으로 여는 길을 안내한다.
 */
import { exportBackup } from "./backup";
import { state } from "./store";
import { button, h, sheet } from "./ui";

export const inSamsung = (ua = navigator.userAgent): boolean => /SamsungBrowser/.test(ua);

function openSheet(): void {
  const url = new URL("./", document.baseURI).href;
  const family = state.profiles.length > 0;
  sheet("크롬으로 열면 밝게 보여요",
    h("p", {}, "삼성 인터넷의 다크 모드는 앱 색을 어둡게 바꿔요. 크롬에서는 원래 색으로 보여요."),
    family ? h("p", {}, "넣어 둔 가족 정보는 저절로 옮겨지지 않아요. 먼저 파일로 저장하고, 크롬의 첫 화면에서 「저장한 정보 가져오기」를 누르세요.") : null,
    family ? button("① 가족 정보 파일로 저장", exportBackup, "btn big secondary") : null,
    button(family ? "② 크롬으로 열기" : "크롬으로 열기", () => {
      location.href = `intent://${url.replace(/^https?:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;end`;
    }, "btn big"),
    h("p", { class: "note" }, `안 열리면 크롬 앱의 주소창에 ${url.replace(/^https?:\/\//, "")} 를 넣어 주세요.`));
}

/** 삼성 인터넷이 아니면 아무것도 만들지 않는다. */
export const chromeButton = (cls: string): HTMLButtonElement | null =>
  inSamsung() ? button("화면이 어둡게 보이나요? 크롬으로 열기", openSheet, cls) : null;
