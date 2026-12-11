/**
 * 카카오톡 공유. 앱 키가 없으면 버튼이 나오지 않는다.
 * 보내는 내용(제목·설명)은 카카오를 거치므로 생년월일 같은 정보는 넣지 않는다.
 */
import { withIcon } from "./icons";
import { share } from "./share";
import { button, h, tile } from "./ui";

/** Kakao Developers의 JavaScript 키. 웹에 공개되는 값이며 등록한 도메인에서만 동작한다. REST·Admin 키는 넣지 않는다. */
const KEY: string = import.meta.env.VITE_KAKAO_KEY || "215d6d99784ccae11b482c81ddbc65f7";
const SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js";
const INTEGRITY = "sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj";

type Kakao = {
  init: (key: string) => void;
  isInitialized: () => boolean;
  Share: { sendDefault: (settings: object) => void };
};
declare global {
  interface Window { Kakao?: Kakao }
}

let loading = false;

/** 누른 순간 바로 카카오톡을 열 수 있도록 버튼이 보일 때 미리 받아 둔다. 실패하면 다음에 다시 시도한다. */
function load(): void {
  if (window.Kakao || loading || !navigator.onLine) return;
  loading = true;
  const script = h("script", { src: SDK, integrity: INTEGRITY, crossOrigin: "anonymous" });
  script.onerror = () => {
    loading = false;
    script.remove();
  };
  document.head.append(script);
}

export type KakaoMessage = { title: string; description: string };

function send(message: KakaoMessage): void {
  const url = new URL("./", document.baseURI).href;
  const link = { mobileWebUrl: url, webUrl: url };
  // 인터넷이 없거나 아직 준비 전이면 휴대폰의 공유 창으로 보낸다.
  const fallback = () => void share(`${message.title}\n${message.description}`, url);
  const kakao = window.Kakao;
  if (!kakao) {
    load();
    return fallback();
  }
  try {
    if (!kakao.isInitialized()) kakao.init(KEY);
    kakao.Share.sendDefault({
      objectType: "feed",
      content: { ...message, imageUrl: new URL("./share-v2.png", url).href, imageWidth: 800, imageHeight: 400, link },
      buttons: [{ title: "하루빛 열기", link }],
    });
  } catch {
    fallback();
  }
}

/** 버튼과 안내 한 줄. 앱 키가 없으면 아무것도 만들지 않는다. */
export function kakaoShare(message: () => KakaoMessage, note = true): HTMLElement | null {
  if (!KEY) return null;
  load();
  return h("div", { class: "kakao" },
    withIcon(button("카카오톡으로 보내기", () => send(message()), "btn big kakao-btn"), "chat"),
    note ? h("p", { class: "note" }, "보내는 내용은 카카오를 거칩니다. 생년월일은 보내지 않아요.") : null);
}

const appMessage = (): KakaoMessage => ({ title: "하루빛 · 당신의 하루를 밝혀 드려요", description: "사주 · 운세 · 좋은 날 · 타로" });

export const kakaoApp = () => kakaoShare(appMessage, false);

/** 시작 화면의 작은 카카오톡 버튼 */
export function kakaoTile(): HTMLElement | null {
  if (!KEY) return null;
  load();
  return tile("chat", "카카오톡", "카카오톡으로 보내기", () => send(appMessage()), "kakao-tile");
}
