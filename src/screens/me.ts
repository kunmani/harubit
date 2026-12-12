import { sendDiscoveryCard } from "../card-image";
import { mascotFor, type Mascot } from "../character";
import { chartFor } from "../chart";
import { faceReading, handReading, PALM_LINES, withMine, type Reading } from "../discovery-text";
import { icon, withIcon } from "../icons";
import { activeProfile, localDate, newId, save, state, type Discovery } from "../store";
import { button, card, choices, h, shareButton, toast } from "../ui";
import { track } from "../usage";
import { readFace, readHand, type HandShape } from "../vision";
import { openReading } from "./reading";

/** 화면 하나에서 공통으로 쓰는 것들 */
type Ctx = { body: HTMLElement; home: () => void; mine: Mascot; owner: string; name: string };

const KIND_LABEL: Record<Discovery["kind"], string> = { face: "관상", hand: "손금", quiz: "간단 질문" };
const ELEMENT_WORD: Record<string, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };

/** capture가 있으면 카메라가 바로 열리고, 없으면 앨범에서 고를 수 있다. */
function input(onFile: (file: File) => void, capture?: "user" | "environment"): HTMLInputElement {
  const file = h("input", { type: "file", accept: "image/*", hidden: true });
  if (capture) file.setAttribute("capture", capture);
  file.onchange = () => {
    const picked = file.files?.[0];
    if (picked) onFile(picked);
    file.value = "";
  };
  return file;
}

function privacy(): HTMLElement {
  return h("p", { class: "privacy-note" }, icon("lock"), "사진은 이 휴대폰에서만 살펴보고, 결과를 만든 뒤 원본은 바로 없앱니다.");
}

const asText = (r: Reading) => [...r.traits.map((t) => `${t.label}(${t.trait}): ${t.text}`), `오늘의 한마디: ${r.tip}`].join("\n");

function actions(ctx: Ctx, label: string, title: string, text: string): HTMLElement {
  return h("div", { class: "actions discovery-result-actions" },
    shareButton(() => `${title}\n${text}\n하루빛에서 재미로 살펴본 ${label} 결과예요.`),
    withIcon(button("그림으로 보내기", () => void sendDiscoveryCard({
      profileName: ctx.name, title, text, mascotImage: ctx.mine.image, mascotName: ctx.mine.name, label,
    }), "btn secondary"), "spark"));
}

/** 결과를 저장하고 화면에 보여 준다. */
function showResult(ctx: Ctx, kind: Discovery["kind"], r: Reading, again: () => void, note: string): void {
  const list = state.discoveries[ctx.owner] ?? [];
  const before = list.find((x) => x.kind === kind);
  const text = asText(r);
  state.discoveries[ctx.owner] = [{ id: newId(), kind, title: r.title, text, date: localDate(), element: r.element }, ...list].slice(0, 6);
  save();
  track(`${KIND_LABEL[kind]} 결과`);
  ctx.body.replaceChildren(
    card(r.title,
      h("p", { class: "lead" }, `${ELEMENT_WORD[r.element]} 기운이 돋보여요.`),
      h("ul", { class: "traits" }, ...r.traits.map((t) =>
        h("li", {}, h("small", {}, t.label), h("b", {}, t.trait), h("p", {}, t.text)))),
      h("p", { class: "answer" }, r.tip),
      h("div", { class: "discovery-mascot" },
        h("img", { src: ctx.mine.image, alt: `${ctx.mine.name} 캐릭터` }),
        h("p", {}, h("b", {}, `${ctx.mine.name}의 한마디 `), withMine(ctx.mine.element, r.element))),
      before ? h("p", { class: "note" }, `지난번(${before.date})에는 「${before.title}」이었어요.`) : null,
      h("p", { class: "note" }, note),
      actions(ctx, KIND_LABEL[kind], r.title, text)),
    button(kind === "quiz" ? "다시 골라 보기" : "다시 해 보기", again, "btn big secondary"),
    button("처음으로", ctx.home, "btn big ghost"),
    ...(kind === "quiz" ? [] : [privacy()]));
  scrollTo(0, 0);
}

function loading(ctx: Ctx, title: string): void {
  ctx.body.replaceChildren(card(title, h("p", {}, "사진은 휴대폰 안에서만 살펴봐요. 처음에는 조금 걸려요.")));
}

const failed = (ctx: Ctx, error: unknown, back: () => void) =>
  ctx.body.replaceChildren(card("다시 찍어 볼까요?", h("p", {}, (error as Error).message), button("다른 사진 고르기", back, "btn big")), privacy());

function faceResult(ctx: Ctx, file: File): void {
  loading(ctx, "얼굴을 살펴보는 중");
  const again = () => chooser(ctx, "face");
  void readFace(file).then((shape) => {
    // 기다리는 동안 다른 화면으로 갔으면 남기지 않는다.
    if (!ctx.body.isConnected) return;
    showResult(ctx, "face", faceReading(shape), again, "표정·각도·조명에 따라 결과가 달라질 수 있어요. 재미로만 봐 주세요.");
  }).catch((error) => failed(ctx, error, again));
}

/** 어느 선을 말하는지 보여주는 손 그림 */
const PALM_PATHS = ["M106 62 C88 72 66 72 52 56", "M34 78 C58 78 84 86 100 102", "M34 78 C56 90 62 116 56 140"];
function palmGuide(line: number): SVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 140 150");
  svg.setAttribute("class", "palm-guide");
  svg.setAttribute("aria-hidden", "true");
  const path = (d: string, cls: string) => {
    const el = document.createElementNS(NS, "path");
    el.setAttribute("d", d);
    el.setAttribute("class", cls);
    svg.append(el);
  };
  path("M40 148 L36 118 L12 86 C6 76 18 68 26 76 L36 88 L36 26 C36 16 50 16 50 26 L52 56 L56 14 C56 4 70 4 70 14 L72 54 L80 18 C82 8 96 12 94 22 L88 58 L102 34 C108 26 120 32 114 42 L106 70 C114 100 106 124 92 148", "palm-hand");
  PALM_PATHS.forEach((d, i) => path(d, i === line ? "palm-line on" : "palm-line"));
  return svg;
}

/** 선 세 개의 모양을 하나씩 고른다. 사진을 크게 보면서 고를 수 있다. */
function pickLines(ctx: Ctx, shape: HandShape, photo: string, release: () => void): void {
  const picks: (number | null)[] = [];
  const again = () => chooser(ctx, "hand");
  const step = () => {
    const line = PALM_LINES[picks.length];
    const next = (value: number | null) => {
      picks.push(value);
      if (picks.length < PALM_LINES.length) return step();
      release();
      showResult(ctx, "hand", handReading(shape, picks), again,
        "손 모양은 앱이 사진에서 재고, 손금선은 직접 고른 것으로 풀었어요. 앱이 손금선을 읽지는 않아요.");
    };
    ctx.body.replaceChildren(
      card(`${picks.length + 1}. ${line.label}은 어떤 모양인가요?`,
        h("div", { class: "palm-help" }, palmGuide(picks.length), h("p", {}, line.where)),
        h("img", { class: "palm-photo", src: photo, alt: "방금 찍은 손바닥 사진" }),
        h("div", { class: "palm-options" },
          ...line.options.map(([label], i) => button(label, () => next(i), "btn big secondary")),
          button("잘 모르겠어요", () => next(null), "btn big ghost"))),
      picks.length
        ? button("앞 질문으로", () => { picks.pop(); step(); }, "btn big ghost")
        : button("다른 사진 고르기", () => { release(); again(); }, "btn big ghost"),
      privacy());
    scrollTo(0, 0);
  };
  step();
}

function handResult(ctx: Ctx, file: File): void {
  loading(ctx, "손바닥을 살펴보는 중");
  const url = URL.createObjectURL(file);
  const release = () => URL.revokeObjectURL(url);
  addEventListener("hashchange", release, { once: true });
  void readHand(file).then((shape) => {
    if (!ctx.body.isConnected) return release();
    pickLines(ctx, shape, url, release);
  }).catch((error) => {
    release();
    failed(ctx, error, () => chooser(ctx, "hand"));
  });
}

function chooser(ctx: Ctx, kind: "face" | "hand"): void {
  const isFace = kind === "face";
  const picked = (file: File) => (isFace ? faceResult(ctx, file) : handResult(ctx, file));
  const camera = input(picked, isFace ? "user" : "environment");
  const album = input(picked);
  ctx.body.replaceChildren(
    card(isFace ? "얼굴로 알아보기" : "손금으로 알아보기",
      h("p", { class: "lead" }, isFace
        ? "얼굴형·눈매·코·입 등 여섯 곳의 비율과 표정을 보고 옛 관상 말로 풀어 드려요."
        : "손 모양은 앱이 재고, 손금선 세 개는 내 손을 보며 골라 주시면 함께 풀어 드려요."),
      h("ul", { class: "shoot-guide" },
        h("li", {}, isFace ? "한 사람의 얼굴만 정면으로 보여 주세요." : "손가락을 쭉 펴고 손바닥 전체와 손목이 보이게 해 주세요."),
        h("li", {}, "밝고 그림자가 적은 곳에서 찍어 주세요."),
        h("li", {}, "처음 한 번은 분석 도구를 받느라 인터넷이 필요하고 조금 걸려요.")),
      withIcon(button(isFace ? "얼굴 사진 찍기" : "손바닥 사진 찍기", () => camera.click(), "btn big"), "camera"),
      button("앨범에서 고르기", () => album.click(), "btn big secondary"),
      camera, album, privacy()),
    button("처음으로", ctx.home, "btn big ghost"));
  scrollTo(0, 0);
}

function quiz(ctx: Ctx): void {
  // -1은 아직 고르지 않은 상태
  const answers = { pace: -1, people: -1, plan: -1 };
  const question = (key: keyof typeof answers, title: string, first: string, second: string) =>
    h("section", { class: "quick-question" }, h("h3", {}, title),
      choices<number>(title, [[0, first], [1, second]], answers[key], (v) => (answers[key] = v)));
  const finish = button("내 모습 풀어 보기", () => {
    if (Object.values(answers).includes(-1)) return toast("세 가지를 모두 골라 주세요.");
    const warm = answers.people === 0;
    const bold = answers.pace === 0;
    const flexible = answers.plan === 0;
    showResult(ctx, "quiz", {
      element: warm ? (bold ? "화" : "토") : bold ? "목" : "수",
      title: warm ? "따뜻하게 이어 주는 모습" : "차분하게 해내는 모습",
      traits: [
        { label: "새 일", trait: bold ? "크게 살펴보기" : "작게 확인하기", text: bold ? "전체를 먼저 그려 보고 시원하게 시작해요." : "하나씩 확인하며 탈 없이 나아가요." },
        { label: "사람", trait: warm ? "먼저 말 건네기" : "듣고 말하기", text: warm ? "어색한 자리도 부드럽게 풀어 주는 힘이 있어요." : "충분히 듣고 나서 하는 말이라 믿음을 줘요." },
        { label: "계획", trait: flexible ? "길 바꾸기" : "끝까지 지키기", text: flexible ? "형편이 달라지면 다른 길을 금방 찾아요." : "한 번 정한 일은 마무리를 보는 편이에요." },
      ],
      tip: warm ? "가까운 사람에게 먼저 안부를 건네 보세요." : "하고 싶은 일을 한 가지 골라 바로 시작해 보세요.",
    }, () => quiz(ctx), "고른 답을 바탕으로 가볍게 정리한 결과예요.");
  }, "btn big");
  ctx.body.replaceChildren(
    card("사진 없이 알아보기",
      h("p", { class: "lead" }, "세 가지만 골라 주세요. 찍기 어렵거나 사진을 남기기 싫을 때 편하게 사용해요."),
      question("pace", "새로운 일을 시작할 때", "먼저 크게 살펴보고 시작해요", "작게 확인하며 천천히 시작해요"),
      question("people", "여럿이 모였을 때", "말을 먼저 건네는 편이에요", "듣고 생각한 뒤 말해요"),
      question("plan", "계획한 일이 바뀌면", "다른 길도 다시 살펴봐요", "원래 계획을 끝내고 싶어요"),
      finish),
    button("처음으로", ctx.home, "btn big ghost"));
  scrollTo(0, 0);
}

function history(ctx: Ctx): HTMLElement | null {
  const items = state.discoveries[ctx.owner] ?? [];
  if (!items.length) return null;
  return card("이전 결과", ...items.map((item) =>
    h("details", { class: "discovery-history" },
      h("summary", {}, `${KIND_LABEL[item.kind]} · ${item.date} · ${item.title}`),
      h("p", {}, item.text),
      actions(ctx, KIND_LABEL[item.kind], item.title, item.text),
      button("이 기록 지우기", () => {
        if (!confirm("이 결과를 지울까요?")) return;
        state.discoveries[ctx.owner] = items.filter((x) => x.id !== item.id);
        save();
        ctx.home();
      }, "btn big ghost"))));
}

export async function renderMe(): Promise<HTMLElement[]> {
  const profile = activeProfile()!;
  const chart = await chartFor(profile);
  const ctx: Ctx = {
    body: h("div", { class: "me-body" }),
    mine: mascotFor(chart.pillars.day!.hangul),
    owner: profile.id,
    name: profile.name,
    home: () => {
      const past = history(ctx);
      ctx.body.replaceChildren(
        h("section", { class: "me-hero card" },
          h("img", { src: ctx.mine.image, alt: `${ctx.mine.name} 캐릭터` }),
          h("h2", {}, `${ctx.name}님의 캐릭터 ${ctx.mine.name}`),
          h("p", {}, `사주에서 나온 ${ctx.mine.tagline}. 얼굴과 손도 재미로 살펴볼까요?`)),
        h("div", { class: "me-actions" },
          withIcon(button("얼굴로 알아보기", () => chooser(ctx, "face"), "btn big"), "scan"),
          withIcon(button("손금으로 알아보기", () => chooser(ctx, "hand"), "btn big secondary"), "hand")),
        button("사진 없이 알아보기", () => quiz(ctx), "btn big secondary"),
        h("div", { class: "me-links" },
          withIcon(button("내 사주 보기", () => openReading("saju"), "btn secondary"), "reading"),
          withIcon(button("좋은 날 보기", () => (location.hash = "#calendar"), "btn secondary"), "calendar")),
        ...(past ? [past] : []),
        privacy(),
        h("p", { class: "note" }, "관상과 손금은 민속적인 재미 풀이입니다. 건강·성격·수명이나 중요한 결정을 대신하지 않아요."));
    },
  };
  ctx.home();
  return [ctx.body];
}
