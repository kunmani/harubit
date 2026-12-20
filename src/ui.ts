/** 화면 조각 — 사용자 입력은 항상 글자(textContent)로만 넣는다. */
import { icon, withIcon, type IconName } from "./icons";
import { share } from "./share";
import { save, state } from "./store";

type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) node.className = cls;
  Object.assign(node, rest);
  node.append(...children.filter((c): c is Node | string => typeof c === "string" || !!c));
  return node;
}

export const button = (label: string, onclick: () => void, cls = "btn") =>
  h("button", { type: "button", class: cls, onclick }, label);

/** 시작 화면의 작은 버튼 — 동그란 그림 아래에 짧은 글자. name은 화면 낭독기가 읽는 전체 이름. */
export function tile(picture: IconName, label: string, name: string, onclick: () => void, cls = ""): HTMLButtonElement {
  const circle = h("span", { class: "tile-picture" }, icon(picture));
  circle.setAttribute("aria-hidden", "true");
  const b = h("button", { type: "button", class: `mini-tile ${cls}`, onclick }, circle, label);
  b.setAttribute("aria-label", name);
  return b;
}

/** 아래에서 올라오는 창. 바깥을 누르거나 「닫기」로 닫는다. 돌려주는 함수로도 닫을 수 있다. */
export function sheet(title: string, ...children: Child[]): () => void {
  const box = h("dialog", { class: "sheet" });
  const close = () => box.close();
  const behind = [...document.querySelectorAll<HTMLDialogElement>("dialog.sheet[open]")].at(-1);
  if (behind) {
    behind.setAttribute("aria-hidden", "true");
    behind.inert = true;
  }
  box.append(h("div", { class: "sheet-body" }, h("h2", {}, title), ...children.filter((c): c is Node | string => typeof c === "string" || !!c), button("닫기", close, "btn big outline")));
  box.setAttribute("aria-label", title);
  // 카드 제목이 팝업 제목과 같은 말이면(첫 낱말 또는 끝 낱말이 같을 때) 한 번만 보이게 감춘다.
  const words = title.split(/\s+/);
  box.querySelectorAll<HTMLElement>(".sheet-body > .card > h2:first-child").forEach((t) => {
    const w = (t.textContent ?? "").trim().split(/\s+/);
    if (w[0] === words[0] || w.at(-1) === words.at(-1)) t.hidden = true;
  });
  const heading = box.querySelector<HTMLElement>(".sheet-body h2")!;
  heading.tabIndex = -1;
  box.onclick = (e) => { if (e.target === box) close(); };
  box.onclose = () => {
    stopSpeaking();
    box.remove();
    const front = [...document.querySelectorAll<HTMLDialogElement>("dialog.sheet[open]")].at(-1);
    if (front) {
      front.removeAttribute("aria-hidden");
      front.inert = false;
    }
  };
  // 내용이 창보다 길면 아래쪽에 「아래에 더 있어요」 안내를 띄우고, 끝까지 내리면 사라진다.
  const more = button("아래에 더 있어요 ↓", () => box.scrollTo({ top: box.scrollHeight, behavior: "smooth" }), "sheet-more");
  more.hidden = true;
  const edge = h("div", { class: "sheet-edge" }, more);
  box.append(edge);
  const checkMore = () => { more.hidden = box.scrollHeight - box.scrollTop - box.clientHeight < 24; };
  box.addEventListener("scroll", checkMore, { passive: true });
  document.body.append(box);
  box.showModal();
  checkMore();
  requestAnimationFrame(checkMore);
  setTimeout(checkMore, 400);
  box.scrollTop = 0;
  box.querySelector<HTMLElement>(".sheet-body")?.scrollTo?.(0, 0);
  heading.focus({ preventScroll: true });
  return close;
}

export const card = (title: string, ...children: Child[]) => h("section", { class: "card" }, h("h2", {}, title), ...children);

/** 여러 개 중 하나 고르기 — 드롭다운보다 누르기 쉽다. */
export function choices<T extends string | number>(
  label: string,
  options: [T, string][],
  value: T,
  onpick: (v: T) => void,
): HTMLElement {
  const group = h("div", { class: "choices" });
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  const buttons: HTMLButtonElement[] = options.map(([v, text]) => {
    const b: HTMLButtonElement = button(text, () => {
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === b));
      onpick(v);
    }, "choice");
    b.setAttribute("aria-pressed", String(v === value));
    return b;
  });
  group.append(...buttons);
  return group;
}

/** 여러 칸이 한 줄로 붙은 선택 막대 */
export function segmented<T extends string | number>(label: string, options: [T, string][], value: T, onpick: (v: T) => void): HTMLElement {
  const group = choices(label, options, value, onpick);
  group.classList.add("seg");
  return group;
}

/** 앞뒤로 넘기는 화살표. 가운데에 제목이 있는 줄에서는 그림만, 없으면 글자를 함께 쓴다. */
export function arrowButton(dir: "prev" | "next", label: string, onclick: () => void, text = false): HTMLButtonElement {
  const b = button(text ? label : "", onclick, text ? "btn secondary" : "btn secondary arrow");
  if (dir === "prev") b.prepend(icon(dir));
  else b.append(icon(dir));
  if (!text) b.setAttribute("aria-label", label);
  return b;
}

/** 화면 오른쪽 위의 설정 버튼 */
export const calendarLink = (): HTMLAnchorElement => h("a", { href: "#calendar", class: "gear cal-link" }, icon("calendar"), "달력");

export const settingsLink = (): HTMLAnchorElement => h("a", { href: "#settings", class: "gear" }, icon("settings"), "설정");

/** 위쪽 막대의 「○○님」 — 누르면 다른 가족으로 바꾸거나 가족 관리로 간다. */
export function whoPicker(): HTMLSelectElement | null {
  const current = state.profiles.find((p) => p.id === state.activeId) ?? state.profiles[0];
  if (!current) return null;
  const manage = "+";
  const el = select([...state.profiles.map((p): [string, string] => [p.id, `${p.name}님`]), [manage, "가족 추가·관리"]], current.id, (id) => {
    if (id === manage) {
      el.value = current.id;
      location.hash = "#settings";
      return;
    }
    state.activeId = id;
    save();
    dispatchEvent(new Event("redraw"));
  });
  el.className = "who";
  el.setAttribute("aria-label", "누구의 운세");
  return el;
}

export function select(options: [string, string][], value: string, onchange: (v: string) => void): HTMLSelectElement {
  const el = h("select", {}, ...options.map(([v, text]) => h("option", { value: v }, text)));
  el.value = value;
  el.onchange = () => onchange(el.value);
  return el;
}

export function field(label: string, control: HTMLElement): HTMLLabelElement {
  control.setAttribute("aria-label", label);
  return h("label", { class: "field" }, h("span", {}, label), control);
}

let toastTimer = 0;
export function toast(message: string): void {
  const box = document.getElementById("toast")!;
  box.dataset.kind = message.length > 70 ? "long" : "short";
  const hide = () => {
    clearTimeout(toastTimer);
    box.classList.remove("show");
    box.setAttribute("aria-hidden", "true");
    box.setAttribute("inert", "");
  };
  const close = button("×", hide, "toast-close");
  close.setAttribute("aria-label", "알림 숨기기");
  box.replaceChildren(h("span", {}, message), close);
  box.removeAttribute("aria-hidden");
  box.removeAttribute("inert");
  box.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(hide, 3000);
}

export const stopSpeaking = (): void => window.speechSynthesis?.cancel();

/** 「읽어 주기」 — 휴대폰의 음성 합성을 쓴다. 다시 누르면 멈춘다. */
export function speakButton(text: () => string): HTMLElement | null {
  if (!("speechSynthesis" in window)) return null;
  let remaining = 0;
  const reset = (b: HTMLButtonElement) => {
    b.replaceChildren(icon("speak"), "읽어 주기");
    b.classList.remove("is-speaking");
    b.setAttribute("aria-pressed", "false");
  };
  const b = withIcon(button("읽어 주기", () => {
    if (speechSynthesis.speaking || b.classList.contains("is-speaking")) {
      stopSpeaking();
      reset(b);
      return;
    }
    // 긴 글은 중간에 끊기는 휴대폰이 있어 문장 단위로 나눠 읽는다.
    // 예전 아이폰은 (?<=…) 식을 몰라 앱이 아예 안 열리므로 쓰지 않는다.
    const sentences = text().split(/\n+/).flatMap((line) => line.match(/.+?(?:[.!?](?=\s|$)|$)/g) ?? []).map((s) => s.trim()).filter(Boolean);
    b.replaceChildren(icon("speak"), "읽기 멈추기");
    b.classList.add("is-speaking");
    b.setAttribute("aria-pressed", "true");
    remaining = sentences.length;
    for (const sentence of sentences) {
      const u = new SpeechSynthesisUtterance(sentence);
      u.lang = "ko-KR";
      u.rate = state.speechRate;
      u.onend = u.onerror = () => {
        remaining--;
        if (remaining <= 0) reset(b);
      };
      speechSynthesis.speak(u);
    }
    if (!sentences.length) reset(b);
  }, "btn secondary talk"), "speak");
  b.setAttribute("aria-pressed", "false");
  return b;
}

export function shareButton(text: () => string): HTMLElement {
  return withIcon(button("가족에게 보내기", () => void share(text()), "btn secondary talk"), "share");
}

/** 「읽어 주기」와 「가족에게 보내기」를 반반 나눈 한 줄. 읽어 주기가 안 되는 휴대폰에서는 보내기가 한 줄을 다 쓴다. */
export function talkButtons(text: () => string, send: HTMLElement = shareButton(text)): HTMLElement {
  return h("div", { class: "actions talk-pair" }, speakButton(text), send);
}

export const FOCUS: [typeof state.focus, string][] = [["", "점수순"], ["money", "금전"], ["health", "건강"], ["family", "가족"], ["love", "애정"], ["friend", "친구"], ["work", "일"]];
