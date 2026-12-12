/** 시작 화면 — 해가 떠오르는 색의 첫 장. 누를 것은 크게 두세 개만. */
import { allMascots, ELEMENTS, mascotOf, type ElementKey } from "../character";
import { chromeButton } from "../chrome";
import { leaveButton } from "../handoff";
import { icon } from "../icons";
import { installBox } from "../install";
import { recommendedTab } from "../navigation";
import { activeProfile, state } from "../store";
import { brandMark, button, h } from "../ui";

/** 저장된 가족이 있으면 이만큼 지나 저절로 넘어간다. */
const AUTO_MS = 6000;

/** 전에 썼던 사람이면, 저장해 둔 캐릭터로 바로 인사를 건넨다. */
function returningHero(name: string, element: ElementKey): HTMLElement {
  const mascot = mascotOf(element);
  const img = h("img", { class: "landing-hero-img", src: mascot.image, alt: `${mascot.name} 캐릭터` });
  return h("div", { class: "landing-main" },
    img,
    h("p", { class: "brand" }, "하루빛"),
    h("h1", {}, `${name}님,`, h("br"), "어서 오세요"),
    h("p", { class: "sub" }, "오늘은 어떤 하루가 기다리고 있을까요?"));
}

/** 처음 쓰는 사람에게는 다섯 캐릭터를 미리 보여 준다. */
function firstHero(): HTMLElement {
  const chars = h("div", { class: "landing-chars" },
    ...allMascots().map((m) => h("img", { class: "landing-char", src: m.image, alt: "" })));
  chars.setAttribute("aria-hidden", "true");
  return h("div", { class: "landing-main" },
    brandMark(),
    h("p", { class: "brand" }, "하루빛"),
    h("h1", {}, "오늘 하루,", h("br"), "미리 밝혀 드려요"),
    chars,
    h("p", { class: "sub" }, "사주로 보는 나만의 캐릭터"));
}

/** auto: 아무것도 누르지 않으면 저절로 넘어갈지. target이 있으면 그 탭으로 연다. */
export function landing(onStart: (target?: string) => void, auto = false): HTMLElement {
  let done = false;
  let timer = 0;
  const start = (target?: string) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    onStart(target);
  };
  const profile = activeProfile();
  const cached = profile ? state.mascotCache[profile.id] : undefined;
  const element = cached && (ELEMENTS as string[]).includes(cached) ? (cached as ElementKey) : null;
  const hero = profile && element ? returningHero(profile.name, element) : firstHero();
  const install = installBox(true);
  const recommended = profile ? recommendedTab() : null;
  const screen = h("section", { class: "landing" },
    hero,
    button("시작하기", () => start(), "btn big start"),
    recommended ? button(`자주 본 「${recommended.label}」 바로 열기`, () => start(recommended.key), "btn text recommended-tab") : null,
    install ? h("div", { class: "more" }, install) : null,
    leaveButton("btn text to-chrome") ?? chromeButton("btn text to-chrome"),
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
