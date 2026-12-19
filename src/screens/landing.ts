/** 시작 화면 — 별빛이 지평선에 선 캐릭터에게 내려오는 첫 장. 누를 것은 크게 두세 개만. */
import { mascotOf } from "../character";
import { leaveButton } from "../handoff";
import { icon } from "../icons";
import { installBox } from "../install";
import { recommendedTab } from "../navigation";
import { starsPaint } from "../paint";
import { activeProfile } from "../store";
import { button, h } from "../ui";
import { lightScreen } from "./light";

/** 별 → 이름 → 문구 → 지평선에 선 캐릭터. 처음 쓰는 사람에게 보여 준다. */
function hero(): HTMLElement {
  const mascot = mascotOf("화");
  const img = h("img", { class: "landing-char", src: new URL(mascot.image.replace("/mascots/", "/mascots/cut/")).href, alt: "" });
  const stars = h("div", { class: "landing-stars" }, starsPaint());
  stars.setAttribute("role", "img");
  stars.setAttribute("aria-label", "내일빛 별");
  const twinkles = h("div", { class: "landing-twinkles" }, ...Array.from({ length: 7 }, () => h("i", {})));
  twinkles.setAttribute("aria-hidden", "true");
  return h("div", { class: "landing-main" },
    twinkles,
    stars,
    h("p", { class: "brand" }, "내일빛"),
    h("h1", {}, "미래의 ", h("em", {}, "내"), "가", h("br"), "보낸 ", h("em", {}, "빛")),
    h("p", { class: "sub" }, "내일의 내가 오늘의 나에게"),
    h("div", { class: "landing-stage" }, h("i", { class: "landing-pool" }), img));
}

/** auto: 아무것도 누르지 않으면 저절로 넘어갈지. target이 있으면 그 탭으로 연다. */
export function landing(onStart: (target?: string) => void, auto = false): HTMLElement {
  let done = false;
  let letter: HTMLElement | null = null;
  const profile = activeProfile();
  const finish = (target?: string) => {
    if (done) return;
    done = true;
    onStart(target);
  };
  // 처음 쓰는 사람에게는 빛이 편지처럼 열리고, 편지의 버튼으로 생일 입력에 들어간다.
  const start = () => {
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
  const install = installBox(true);
  const privacy = () => h("p", { class: "privacy" }, icon("lock"), "입력한 정보는 이 휴대폰에만 저장돼요.");
  // 다시 온 사람에게는 「빛 받기」와 오늘의 빛 카드를 보여 준다.
  if (profile) {
    const recommended = recommendedTab();
    return lightScreen(profile, () => finish(), auto, [
      recommended ? button(`자주 본 「${recommended.label}」 바로 열기`, () => finish(recommended.key), "btn text recommended-tab") : null,
      install ? h("div", { class: "more" }, install) : null,
      leaveButton("btn text to-chrome"),
      privacy(),
    ]);
  }
  const screen = h("section", { class: "landing" },
    hero(),
    button("빛 받기", () => start(), "btn big start"),
    install ? h("div", { class: "more" }, install) : null,
    leaveButton("btn text to-chrome"),
    privacy());
  // 버튼과 설치 안내를 뺀 빈 곳은 어디를 눌러도 시작한다.
  screen.addEventListener("click", (e) => {
    if (!(e.target as Element).closest("button, a, .more, .install-guide, .install-status, .landing-letter")) start();
  });
  return screen;
}
