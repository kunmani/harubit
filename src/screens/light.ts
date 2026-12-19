/** 다시 온 사람의 시작 화면 — 「빛 받기」를 누르면 해가 떠오르고 오늘의 빛 카드가 열린다. */
import { mascotOf, type ElementKey } from "../character";
import { isEvening, lightSlot, loadCard, moonPath, newYearDue, type LightCard } from "../light-card";
import { bell, buzz, startFx, wakeSound } from "../light-fx";
import { localDate, save, state, type Profile } from "../store";
import { button, h } from "../ui";

/** 아무것도 누르지 않으면 넘어가는 때: 첫 장면 / 오늘 이미 받은 카드 */
const AUTO_MS = 6000;
const AUTO_CARD_MS = 10000;
const FULL_MS = 1500;
const SAY = ["간지러워요!", "오늘도 반가워요", "빛 잘 받았죠?"];

const cut = (element: ElementKey) => mascotOf(element).image.replace("/mascots/", "/mascots/cut/");

export function lightScreen(profile: Profile, finish: () => void, auto: boolean, extras: (Node | null)[]): HTMLElement {
  const today = localDate();
  const slot = lightSlot(profile.id);
  const when = isEvening() ? "내일" : "오늘";
  const birth = !state.nightSeen.includes(profile.id);
  const newYear = !birth && newYearDue(profile.id);
  // 「처음 화면 보기」로 다시 연 때는 처음 장면부터 보여 준다.
  const again = auto && !birth && state.lightDay[slot] === today;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cached = state.mascotCache[profile.id] as ElementKey | undefined;
  const element = cached ?? "화";
  // 계산은 누르는 동안 미리 해 둔다.
  const data = loadCard(profile, birth);
  data.catch(() => {});

  let timer = 0;
  let held = false, filling = false, done = false, pokes = 0;

  const canvas = h("canvas", { class: "light-fx" });
  canvas.setAttribute("aria-hidden", "true");
  const gold = h("div", { class: "light-gold" });
  const sky = h("div", { class: "light-stars" });
  sky.setAttribute("role", "img");
  sky.setAttribute("aria-label", "내일빛 별");
  const mascot = h("img", { class: "landing-hero-img light-mascot", src: cut(element), alt: cached ? `${mascotOf(element).name} 캐릭터` : "", draggable: false });
  // 처음 여는 사람은 계산이 끝나는 대로 자기 캐릭터로 바꾼다.
  data.then((card) => {
    if (cached === card.element) return;
    mascot.src = cut(card.element);
    mascot.alt = `${mascotOf(card.element).name} 캐릭터`;
  }, () => {});
  const title = h("h1", {}, `${profile.name}님,`, h("br"), "어서 오세요");
  const fill = h("i", {});
  const hint = h("p", { class: "light-hint" }, "꾹 눌러 주세요");
  hint.setAttribute("aria-hidden", "true");
  const hold = h("button", { type: "button", class: "btn big start light-hold" }, fill, h("b", {}, "빛 받기"));
  hold.setAttribute("aria-label", "빛 받기");
  const stage = h("div", { class: "light-stage" }, h("div", { class: "light-hill" }), mascot);
  const home = h("div", { class: "light-home" },
    h("p", { class: "brand" }, "내일빛"), sky, title, h("p", { class: "sub" }, `${isEvening() ? "달과 별" : "별 셋"}에 ${newYear ? "새해 첫" : `${when}의`} 빛을 담아 보냈어요`),
    stage, hint, hold, ...extras);
  const screen = h("section", { class: isEvening() ? "landing light evening" : "landing light" }, gold, home, canvas);

  const leave = () => {
    clearTimeout(timer);
    finish();
  };
  const stay = () => clearTimeout(timer);
  const wait = (ms: number) => {
    if (!auto) return;
    timer = window.setTimeout(() => {
      if (screen.isConnected && !document.hidden) leave();
    }, ms);
  };

  const fx = startFx(canvas, () => {
    const m = mascot.getBoundingClientRect();
    return m.width ? { stars: sky.getBoundingClientRect(), heart: { x: m.left + m.width / 2, y: m.top + m.height / 2 } } : null;
  }, (dt) => {
    if (done) return;
    fx.moon = isEvening();
    const before = Math.floor(fx.charge * 3 + 0.02);
    fx.charge = held || filling ? Math.min(1, fx.charge + dt / (filling ? 900 : FULL_MS)) : Math.max(0, fx.charge - dt / 600);
    const lit = Math.floor(fx.charge * 3 + 0.02);
    if (lit > before && lit <= 3) {
      bell([659, 784, 988][lit - 1]);
    }
    gold.style.opacity = String(fx.charge);
    fill.style.width = `${fx.charge * 100}%`;
    hold.classList.toggle("busy", fx.charge > 0);
    hint.textContent = fx.charge >= 1 && held ? "이제 손을 떼 보세요" : fx.charge > 0 ? "빛이 모이고 있어요" : "꾹 눌러 주세요";
    mascot.style.translate = fx.charge ? `${Math.sin(performance.now() / 40) * fx.charge * 1.5}px ${-fx.charge * 14}px` : "";
    mascot.style.filter = fx.charge ? `drop-shadow(0 0 ${fx.charge * 28}px #ffc24d)` : "";
    if (filling && fx.charge >= 1) burst();
  });

  function burst(): void {
    if (done) return;
    done = true;
    held = filling = false;
    stay();
    fx.done = true;
    if (!calm) {
      const m = mascot.getBoundingClientRect();
      fx.burst({ x: m.left + m.width / 2, y: m.top + m.height / 2 });
      [523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.1));
      buzz(60);
    }
    mascot.style.translate = mascot.style.filter = "";
    mascot.classList.add("hop");
    title.textContent = "빛을 받았어요!";
    window.setTimeout(() => void reveal(), calm ? 0 : 900);
  }

  async function reveal(): Promise<void> {
    if (!screen.isConnected) return;
    const waiting = h("div", { class: "light-result" },
      h("p", { class: "light-wait", role: "status" }, "빛을 담고 있어요…"),
      button("시작하기", leave, "btn big start"));
    const slow = window.setTimeout(() => {
      home.hidden = true;
      screen.insertBefore(waiting, canvas);
    }, 400);
    try {
      const card = await data;
      clearTimeout(slow);
      waiting.remove();
      if (screen.isConnected) show(card);
    } catch {
      // 계산에 실패하면 오늘 화면이 까닭과 「다시 해 보기」를 보여 준다.
      clearTimeout(slow);
      if (screen.isConnected) leave();
    }
  }

  function show(card: LightCard): void {
    done = true;
    fx.done = true;
    fx.fall = calm ? null : card.fall;
    state.mascotCache[profile.id] = card.element;
    if (card.kind === "birth") {
      if (!state.nightSeen.includes(profile.id)) state.nightSeen.push(profile.id);
    } else {
      state.lightDay[slot] = today;
      // 오늘의 빛을 받았으면 같은 말인 덕담은 저절로 띄우지 않는다.
      state.greetingShown = today;
    }
    if (card.word) state.newLight[profile.id] = today;
    save();

    const friend = h("img", { class: "light-friend", src: cut(card.element), alt: `${mascotOf(card.element).name} 캐릭터`, draggable: false });
    const say = h("span", { class: "light-say" });
    say.hidden = true;
    const poke = h("button", { type: "button", class: "light-poke" }, friend);
    poke.setAttribute("aria-label", "캐릭터 인사 듣기");
    let quiet = 0;
    poke.onclick = () => {
      wakeSound();
      bell(988 + (pokes % 3) * 160, 0, 0.1);
      friend.classList.remove("hop");
      void friend.offsetWidth;
      friend.classList.add("hop");
      say.textContent = SAY[pokes++ % SAY.length];
      say.hidden = false;
      clearTimeout(quiet);
      quiet = window.setTimeout(() => (say.hidden = true), 1400);
    };

    const motif = h("span", { class: "light-motif" }, card.motif);
    motif.setAttribute("aria-hidden", "true");
    const moon = card.moonAge === undefined ? null : h("div", { class: "light-moon" });
    if (moon) {
      moon.innerHTML = `<svg viewBox="0 0 140 140" role="img" aria-label="태어난 밤의 달"><circle cx="70" cy="70" r="66" fill="#4a427d"/><path d="${moonPath(card.moonAge!)}" fill="#ffd36b"/></svg>`;
    }
    const sunrise = card.word ? h("div", { class: "light-sunrise" },
      h("div", { class: "light-sun" }, h("b", {}, card.word)),
      h("small", {}, "올해의 한 글자")) : null;
    const paper = h("article", { class: "light-card" },
      motif,
      card.ribbon ? h("p", { class: "light-ribbon" }, card.ribbon) : null,
      h("p", { class: "light-date" }, card.date),
      moon,
      sunrise,
      h("h2", {}, card.lines[0], h("br"), card.lines[1]),
      card.pills.length ? h("div", { class: "light-pills" }, ...card.pills.map((p) => {
        const swatch = p.swatch ? h("i", {}) : null;
        if (swatch) swatch.style.background = p.swatch!;
        return h("div", {}, h("small", {}, p.label), h("b", {}, swatch, p.value));
      })) : null,
      h("p", { class: "light-todo" }, card.todo));
    const result = h("div", { class: "light-result" },
      h("div", { class: "light-crown" }, poke, say),
      paper,
      button("시작하기", () => {
        if (calm) return leave();
        result.classList.add("leaving");
        window.setTimeout(leave, 260);
      }, "btn big start"));
    screen.style.setProperty("--tone", card.tone);
    screen.style.setProperty("--day-sky", `linear-gradient(${card.sky[0]}, ${card.sky[1]} 48%, ${card.sky[2]})`);
    screen.classList.add("received");
    gold.style.opacity = "1";
    home.remove();
    screen.insertBefore(result, canvas);
    scrollTo(0, 0);
  }

  const press = () => {
    if (done || filling) return;
    stay();
    wakeSound();
    if (calm) return burst();
    held = true;
    buzz(FULL_MS);
  };
  // 일찍 떼거나 짧게 눌러도 나머지는 저절로 차오른다.
  const release = () => {
    if (done || !held) return;
    held = false;
    buzz(0);
    wakeSound();
    if (fx.charge >= 1) burst();
    else filling = true;
  };
  const tap = () => {
    if (done) return;
    stay();
    wakeSound();
    if (calm) burst();
    else filling = true;
  };
  hold.addEventListener("pointerdown", (e) => {
    hold.setPointerCapture(e.pointerId);
    press();
  });
  hold.addEventListener("pointerup", release);
  hold.addEventListener("pointercancel", () => {
    held = false;
    buzz(0);
  });
  hold.addEventListener("contextmenu", (e) => e.preventDefault());
  // 키보드·화면 낭독기로 누른 경우
  hold.addEventListener("click", (e) => {
    if (e.detail === 0) tap();
  });
  // 버튼과 설치 안내를 뺀 빈 곳은 어디를 눌러도 빛을 받는다.
  screen.addEventListener("click", (e) => {
    if (!(e.target as Element).closest("button, a, .more, .install-guide, .install-status, .light-result")) tap();
  });
  for (const type of ["pointerdown", "keydown", "wheel", "touchmove"]) screen.addEventListener(type, stay, { passive: true });

  if (again) {
    // 오늘 이미 받았으면 기다림 없이 카드를 바로 연다.
    done = true;
    fx.done = true;
    home.hidden = true;
    const waiting = h("div", { class: "light-result" },
      h("p", { class: "light-wait", role: "status" }, `${when}의 빛을 다시 여는 중이에요…`),
      button("시작하기", leave, "btn big start"));
    screen.insertBefore(waiting, canvas);
    data.then((card) => {
      waiting.remove();
      if (!screen.isConnected) return;
      show(card);
      wait(AUTO_CARD_MS);
    }, () => {
      if (screen.isConnected) leave();
    });
  } else wait(AUTO_MS);
  return screen;
}
