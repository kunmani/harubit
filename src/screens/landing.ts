/** 시작 화면 — 별빛이 지평선에 선 캐릭터에게 내려오는 첫 장. 누를 것은 크게 두세 개만. */
import { ELEMENTS, mascotOf, type ElementKey } from "../character";
import { leaveButton } from "../handoff";
import { icon } from "../icons";
import { installBox } from "../install";
import { recommendedTab } from "../navigation";
import { starsPaint } from "../paint";
import { activeProfile, state } from "../store";
import { button, h } from "../ui";
import { lightScreen } from "./light";

/** 저장된 가족이 있으면 이만큼 지나 저절로 넘어간다. */
const AUTO_MS = 6000;

/** 별 → 이름 → 문구 → 지평선에 선 캐릭터. 전에 쓴 사람은 저장해 둔 자기 캐릭터와 이름으로 맞는다. */
function hero(name: string | null, element: ElementKey | null): HTMLElement {
  const mascot = mascotOf(element ?? "화");
  const img = h("img", {
    class: element ? "landing-hero-img" : "landing-char",
    src: new URL(mascot.image.replace("/mascots/", "/mascots/cut/")).href,
    alt: element ? `${mascot.name} 캐릭터` : "",
  });
  const stars = h("div", { class: "landing-stars" }, starsPaint());
  stars.setAttribute("role", "img");
  stars.setAttribute("aria-label", "내일빛 별");
  const twinkles = h("div", { class: "landing-twinkles" }, ...Array.from({ length: 7 }, () => h("i", {})));
  twinkles.setAttribute("aria-hidden", "true");
  return h("div", { class: "landing-main" },
    twinkles,
    stars,
    h("p", { class: "brand" }, "내일빛"),
    name && element
      ? h("h1", {}, `${name}님,`, h("br"), "어서 오세요")
      : h("h1", {}, "미래의 ", h("em", {}, "내"), "가", h("br"), "보낸 ", h("em", {}, "빛")),
    h("p", { class: "sub" }, name && element ? "내일의 내가 보낸 빛이 기다려요" : "내일의 내가 오늘의 나에게"),
    h("div", { class: "landing-stage" }, h("i", { class: "landing-pool" }), img));
}

/**
 * auto: 아무것도 누르지 않으면 저절로 넘어갈지. target이 있으면 그 탭으로 연다.
 * 가족 정보가 있고 설정이 「빛 받기 카드」면 새 화면을, 아니면 이전 화면을 보여 준다.
 */
export function landing(onStart: (target?: string) => void, auto = false): HTMLElement {
  let done = false;
  let timer = 0;
  let letter: HTMLElement | null = null;
  const profile = activeProfile();
  const finish = (target?: string) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    onStart(target);
  };
  // 처음 쓰는 사람에게는 빛이 편지처럼 열리고, 편지의 버튼으로 생일 입력에 들어간다.
  const start = (target?: string) => {
    if (profile) return finish(target);
    if (letter) return;
    const open = button("알려주기", () => finish(), "btn big");
    letter = h("div", { class: "landing-letter" },
      h("div", {},
        h("img", { src: new URL("./mascots/cut/fire.webp", document.baseURI).href, alt: "" }),
        h("h2", {}, "내일의 내가 보낸 빛이", h("br"), "도착했어요"),
        h("p", {}, "빛을 열려면 태어난 날을 알려주세요."),
        open));
    letter.setAttribute("role", "dialog");
    letter.setAttribute("aria-label", "도착한 빛");
    screen.append(letter);
    open.focus();
  };
  if (profile && state.startStyle === "light") {
    const install = installBox(true);
    const recommended = recommendedTab();
    return lightScreen(profile, () => finish(), auto, [
      recommended ? button(`자주 본 「${recommended.label}」 바로 열기`, () => finish(recommended.key), "btn text recommended-tab") : null,
      install ? h("div", { class: "more" }, install) : null,
      leaveButton("btn text to-chrome"),
      h("p", { class: "privacy" }, icon("lock"), "입력한 정보는 이 휴대폰에만 저장돼요."),
    ]);
  }
  const cached = profile ? state.mascotCache[profile.id] : undefined;
  const element = cached && (ELEMENTS as string[]).includes(cached) ? (cached as ElementKey) : null;
  const install = installBox(true);
  const recommended = profile ? recommendedTab() : null;
  const screen = h("section", { class: "landing" },
    hero(profile?.name ?? null, profile ? element : null),
    button("빛 받기", () => start(), "btn big start"),
    recommended ? button(`자주 본 「${recommended.label}」 바로 열기`, () => start(recommended.key), "btn text recommended-tab") : null,
    install ? h("div", { class: "more" }, install) : null,
    leaveButton("btn text to-chrome"),
    h("p", { class: "privacy" }, icon("lock"), "입력한 정보는 이 휴대폰에만 저장돼요."));
  // 버튼과 설치 안내를 뺀 빈 곳은 어디를 눌러도 시작한다.
  screen.addEventListener("click", (e) => {
    if (!(e.target as Element).closest("button, a, .more, .install-guide, .install-status, .landing-letter")) start();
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
