import { liveCamera } from "../camera";
import { sendDiscoveryCard } from "../card-image";
import { mascotFor, type ElementKey, type Mascot } from "../character";
import { chartFor } from "../chart";
import {
  BASICS, compareHands, faceReading, fortunes, handReading, lifeStages, overall, PALM_LINES, SIDES, withMine,
  type Reading, type Trait,
} from "../discovery-text";
import { drawingView } from "../drawing";
import { icon, withIcon } from "../icons";
import { LINE_KEYS, smooth, suggest, warmPalm, type LineKey } from "../palm-lines";
import { activeProfile, DISCOVERY_MAX, localDate, newId, save, state, type Discovery, type Profile } from "../store";
import { button, card, choices, h, shareButton, toast } from "../ui";
import { track } from "../usage";
import { loadPhoto, readFace, readHand, warmVision, type HandScan, type Kind } from "../vision";
import { openReading } from "./reading";

type Side = "left" | "right";
/** 손금선을 고르던 중간 상태 */
type Picking = { scan: HandScan; side: Side; picks: (number | null)[] };

// 다른 화면에 다녀와도 보던 것이 남아 있도록 앱이 켜져 있는 동안 기억한다. 사진은 저장하지 않는다.
const photos = new Map<string, string>();
const viewing = new Map<string, string>(); // 사람 id → 보던 결과 id
const picking = new Map<string, Picking>();

type Ctx = { body: HTMLElement; mine: Mascot; profile: Profile };

const KIND_LABEL: Record<Discovery["kind"], string> = { face: "관상", hand: "손금", quiz: "간단 질문" };
const ELEMENT_WORD: Record<ElementKey, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };

const recordsOf = (ctx: Ctx) => state.discoveries[ctx.profile.id] ?? [];
const titleOf = (r: Discovery) => `${r.kind === "hand" && r.side ? `${SIDES[r.side].label} ` : ""}${KIND_LABEL[r.kind]}`;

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
  return h("p", { class: "privacy-note" }, icon("lock"), "사진은 이 휴대폰에서만 살펴보고 저장하지 않아요. 풀이와 윤곽 점만 남겨요.");
}

/** 접었다 펴는 칸 */
const fold = (title: string, ...body: Node[]): HTMLDetailsElement =>
  h("details", { class: "card fold" }, h("summary", {}, title), ...body);

const basics = (kind: Kind) =>
  fold(`${KIND_LABEL[kind]} 기본 알아보기`, ...BASICS[kind].map(([title, text]) => h("div", { class: "basic" }, h("h3", {}, title), h("p", {}, text))));

function place(ctx: Ctx, ...nodes: (Node | null)[]): void {
  ctx.body.replaceChildren(...nodes.filter((n): n is Node => !!n));
  scrollTo(0, 0);
}

function actions(ctx: Ctx, record: Discovery): HTMLElement {
  const label = titleOf(record);
  return h("div", { class: "actions discovery-result-actions" },
    shareButton(() => `${record.title}\n${record.text}\n하루빛에서 재미로 살펴본 ${label} 결과예요.`),
    withIcon(button("그림으로 보내기", () => void sendDiscoveryCard({
      profileName: ctx.profile.name, title: record.title, text: record.text, mascotImage: ctx.mine.image, mascotName: ctx.mine.name, label,
    }), "btn secondary"), "spark"));
}

function store(ctx: Ctx, kind: Discovery["kind"], reading: Reading, extra: Partial<Discovery>): Discovery {
  const record: Discovery = {
    id: newId(), kind, title: reading.title, element: reading.element, date: localDate(),
    text: [...reading.traits.map((t) => `${t.label}(${t.trait}): ${t.text}`), `오늘의 한마디: ${reading.tip}`].join("\n"),
    ...extra,
  };
  state.discoveries[ctx.profile.id] = [record, ...recordsOf(ctx)].slice(0, DISCOVERY_MAX);
  save();
  track(`${KIND_LABEL[kind]} 결과`);
  return record;
}

/** 저장한 값으로 풀이를 다시 만든다. 질문 결과는 저장한 글을 그대로 쓴다. */
function readingOf(r: Discovery): { traits: Trait[]; tip: string } | null {
  if (!r.levels || r.kind === "quiz") return null;
  return r.kind === "face" ? faceReading(r.levels) : handReading(r.levels, r.picks ?? []);
}

/** 결과 화면. 새로 본 것과 지난 것을 같은 모양으로 보여 준다. */
function showRecord(ctx: Ctx, r: Discovery): void {
  viewing.set(ctx.profile.id, r.id);
  const reading = readingOf(r);
  const kind: Kind | null = r.kind === "quiz" ? null : r.kind;
  const view = r.drawing ? drawingView(r.drawing, photos.get(r.id)) : null;
  const balloons = r.kind === "hand" && view && reading
    ? LINE_KEYS.flatMap((key) => reading.traits.filter((t) => t.part === key).map((t) => ({ part: key, text: `${t.label} · ${t.trait}` })))
    : [];
  view?.shine(balloons);
  const hint = h("p", { class: "note scan-hint" },
    photos.has(r.id) ? "아래 항목을 누르면 내 사진에서 그 자리를 보여 드려요." : "사진은 저장하지 않아 윤곽 그림만 보여요. 항목을 누르면 자리를 알려 드려요.");

  const trait = (t: Trait) => {
    const row = button("", () => {
      if (!view) return;
      view.light(t.part);
      view.node.closest("section")!.scrollIntoView({ block: "start", behavior: "smooth" });
      hint.textContent = `지금 표시한 곳: ${t.label}${kind === "hand" && t.part !== "outline" ? " (앱이 찾은 자리라 틀릴 수 있어요)" : ""}`;
    }, "trait");
    row.append(h("small", {}, t.label), h("b", {}, t.trait), h("span", {}, t.text), ...(t.more ? [h("span", {}, t.more)] : []));
    return row;
  };

  const sections: HTMLElement[] = [];
  if (reading && kind) sections.push(card("총평", ...overall(kind, r.element ?? "토", reading.traits).map((text) => h("p", {}, text))));
  if (r.levels && kind === "face") {
    const stages = lifeStages(r.levels, new Date().getFullYear() - ctx.profile.year);
    const now = stages.find((s) => s.now)!;
    sections.push(card(`지금 내 나이대 · ${now.title}`, h("p", { class: "lead" }, now.text),
      h("p", { class: "note" }, `얼굴에서 ${now.where} 부분을 보는 자리예요.`)));
    sections.push(fold("지나온 때와 앞으로", ...stages.map((s) =>
      h("div", { class: s.now ? "stage now" : "stage" }, h("small", {}, `${s.when} · ${s.where}`), h("b", {}, s.title), h("p", {}, s.text))),
      h("p", { class: "note" }, "이마 끝은 사진으로 정확히 잴 수 없어 어림한 값이에요.")));
  }
  if (r.levels && kind) sections.push(fold("재물·일·사람·인연", ...fortunes(kind, r.levels).map((a) =>
    h("div", { class: "basic" }, h("h3", {}, a.label), h("p", {}, a.text)))));
  if (reading) sections.push(fold(`${kind === "face" ? "부위별" : "모양·선"} 풀이 ${reading.traits.length}가지`, ...reading.traits.map(trait)));
  if (kind === "hand" && r.side) {
    const otherSide: Side = r.side === "left" ? "right" : "left";
    const other = recordsOf(ctx).find((x) => x.kind === "hand" && x.side === otherSide);
    const [left, right] = r.side === "left" ? [r, other] : [other, r];
    const lines = other ? compareHands(left?.picks ?? [], right?.picks ?? []) : [];
    sections.push(fold("왼손과 오른손 비교",
      h("p", {}, SIDES[r.side].text),
      ...(other
        ? [h("p", {}, h("b", {}, `${SIDES.left.label}: `), left!.title), h("p", {}, h("b", {}, `${SIDES.right.label}: `), right!.title),
          ...(lines.length ? lines.map((t) => h("p", {}, t)) : [h("p", {}, "선을 고른 항목이 겹치지 않아 선은 견줄 수 없어요.")])]
        : [h("p", {}, `${SIDES[otherSide].label}도 보면 두 손을 견주어 드려요.`),
          button(`${SIDES[otherSide].label}도 보기`, () => chooser(ctx, "hand", otherSide), "btn big secondary")])));
  }
  if (kind) sections.push(basics(kind));

  const before = recordsOf(ctx).filter((x) => x.kind === r.kind && x.side === r.side && x.id !== r.id && x.date <= r.date)[0];
  const element = r.element ?? "토";
  place(ctx,
    button("← 처음으로", () => home(ctx), "btn ghost back"),
    h("section", { class: "card result" },
      h("h2", {}, r.title),
      h("p", { class: "lead" }, `${titleOf(r)} · ${ELEMENT_WORD[element]} 기운이 돋보여요.`),
      view?.node ?? null,
      view ? hint : null,
      balloons.length ? button("손금선 다시 그려 보기", () => { view!.light(""); view!.shine(balloons); }, "btn secondary") : null,
      h("p", { class: "answer" }, reading?.tip ?? r.text),
      h("div", { class: "discovery-mascot" },
        h("img", { src: ctx.mine.image, alt: `${ctx.mine.name} 캐릭터` }),
        h("p", {}, h("b", {}, `${ctx.mine.name}의 한마디 `), withMine(ctx.mine.element, element))),
      before ? h("p", { class: "note" }, `지난번(${before.date})에는 「${before.title}」이었어요.`) : null,
      actions(ctx, r)),
    ...sections,
    button(r.kind === "quiz" ? "다시 골라 보기" : "새로 찍어 보기", () => (kind ? chooser(ctx, kind, r.side) : quiz(ctx)), "btn big secondary"),
    button("처음으로", () => home(ctx), "btn big ghost"),
    h("p", { class: "note" }, kind === "hand"
      ? "손 모양은 앱이 사진에서 재고, 손금선은 앱이 찾은 자리를 보고 직접 고른 것으로 풀었어요."
      : "표정·각도·조명에 따라 결과가 달라질 수 있어요. 재미로만 봐 주세요."));
}

/** 선 세 개의 모양을 하나씩 고른다. 내 사진 위의 어림 위치를 보며 고른다. */
function pickLines(ctx: Ctx): void {
  const id = ctx.profile.id;
  const state_ = picking.get(id)!;
  const { scan, side, picks } = state_;
  const line = PALM_LINES[picks.length];
  const view = drawingView(scan.drawing, scan.photo);
  view.light(line.key);
  view.node.classList.add("one");
  const key: LineKey = line.key;
  const stroke = scan.drawing.strokes.find((s) => s.part === key)!;
  let found = scan.palm.found[key];
  const status = h("p", { class: "note" });
  const guess = h("p", { class: "palm-guess" });
  guess.setAttribute("aria-live", "polite");
  const options = line.options.map(([label], i) => button(label, () => next(i), "btn big secondary"));
  /** 선 모양에 가까운 보기를 알려 준다. 어림한 자리 그대로면 말하지 않는다. */
  const describe = () => {
    const near = found === "guess" ? -1 : suggest(key, scan.palm.lines[key], scan.marks);
    options.forEach((b, i) => b.classList.toggle("suggested", i === near));
    guess.textContent = near < 0 ? "" : `앱이 보기에는 「${line.options[near][0]}」에 가까워요. 끊겨 있으면 셋째를 골라 주세요.`;
    status.textContent = found === "guess"
      ? "선을 찾지 못해 있을 만한 자리에 그렸어요. 동그란 점을 끌어 내 손금에 맞춰 주세요."
      : "앱이 찾은 선이에요. 다르면 동그란 점을 끌어 내 손금에 맞춰 주세요.";
  };
  view.edit(scan.palm.lines[key], (moved) => {
    scan.palm.lines[key] = [...moved];
    stroke.pts = smooth(moved).flatMap((p) => [Math.round(p.x), Math.round(p.y)]);
    found = scan.palm.found[key] = "crease";
    describe();
    return stroke.pts;
  });
  describe();
  const next = (value: number | null) => {
    picks.push(value);
    if (picks.length < PALM_LINES.length) return pickLines(ctx);
    picking.delete(id);
    const reading = handReading(scan.shape, picks);
    const record = store(ctx, "hand", reading, { levels: { ...scan.shape }, drawing: scan.drawing, side, picks });
    photos.set(record.id, scan.photo);
    showRecord(ctx, record);
  };
  place(ctx,
    card(`${picks.length + 1}/3 ${line.label}은 어떤 모양인가요?`,
      h("p", {}, line.where),
      view.node,
      status,
      guess,
      h("div", { class: "palm-options" },
        ...options,
        button("잘 모르겠어요", () => next(null), "btn big ghost"))),
    picks.length
      ? button("앞 질문으로", () => { picks.pop(); pickLines(ctx); }, "btn big ghost")
      : button("다시 찍기", () => { picking.delete(id); chooser(ctx, "hand", side); }, "btn big ghost"),
    privacy());
}

/** 찍은 직후: 찾은 손금선 세 개를 빛나게 그려 보여 준 뒤 모양을 고르러 간다. */
function revealLines(ctx: Ctx): void {
  const id = ctx.profile.id;
  const { scan, side } = picking.get(id)!;
  const view = drawingView(scan.drawing, scan.photo);
  // 선을 못 찾아 어림으로 그린 것은 흐리게 그리고 그렇다고 알려 준다.
  view.shine(PALM_LINES.map((line) => {
    const faint = scan.palm.found[line.key] === "guess";
    return { part: line.key, text: faint ? `${line.label} (어림)` : line.label, faint };
  }));
  place(ctx,
    card("손금선을 그려 봤어요",
      view.node,
      h("p", { class: "note" }, "앱이 찾은 자리라 틀릴 수 있어요. 다음 화면에서 손가락으로 맞출 수 있어요."),
      button("선 모양 고르기", () => pickLines(ctx), "btn big")),
    button("다시 찍기", () => { picking.delete(id); chooser(ctx, "hand", side); }, "btn big ghost"),
    privacy());
}

/** 찍은 사진을 분석한다. 기다리는 동안 다른 화면에 다녀와도 결과는 남는다. */
function analyze(ctx: Ctx, kind: Kind, source: () => Promise<HTMLCanvasElement>, side: Side): void {
  const loading = card(kind === "face" ? "얼굴을 살펴보는 중" : "손바닥을 살펴보는 중",
    h("p", {}, kind === "face" ? "사진은 휴대폰 안에서만 살펴봐요. 처음에는 조금 걸려요." : "손금선을 찾고 있어요. 사진은 휴대폰 밖으로 나가지 않아요. 처음에는 조금 걸릴 수 있어요."));
  place(ctx, loading);
  const id = ctx.profile.id;
  void (async () => {
    const photo = await source();
    if (kind === "face") {
      const scan = await readFace(photo);
      const record = store(ctx, "face", faceReading(scan.shape), { levels: { ...scan.shape }, drawing: scan.drawing });
      photos.set(record.id, scan.photo);
      viewing.set(id, record.id);
      if (loading.isConnected) showRecord(ctx, record);
    } else {
      const scan = await readHand(photo);
      const proceed = () => {
        picking.set(id, { scan, side, picks: [] });
        revealLines(ctx);
      };
      const back = side === "right" ? scan.turn > 0 : scan.turn < 0;
      if (!loading.isConnected) picking.set(id, { scan, side, picks: [] });
      else if (!back) proceed();
      // 좌우를 뒤집어 저장한 사진일 수 있어, 그래도 계속할 수 있게 둔다.
      else place(ctx, card("손바닥이 맞나요?",
        h("p", {}, `손등이 보이거나, 고르신 ${SIDES[side].label}이 아닌 것 같아요.`),
        button("다시 찍기", () => chooser(ctx, "hand", side), "btn big"),
        button(`${SIDES[side].label} 손바닥이 맞아요`, proceed, "btn big secondary")),
        privacy());
    }
  })().catch((error) => {
    if (!loading.isConnected) return;
    place(ctx, card("다시 찍어 볼까요?", h("p", {}, (error as Error).message), button("다른 사진 고르기", () => chooser(ctx, kind, side), "btn big")),
      button("처음으로", () => home(ctx), "btn big ghost"), privacy());
  });
}

function chooser(ctx: Ctx, kind: Kind, side: Side = "right"): void {
  viewing.delete(ctx.profile.id);
  picking.delete(ctx.profile.id);
  const isFace = kind === "face";
  if (!isFace) warmPalm();
  warmVision(kind);
  let hand: Side = side;
  const album = input((file) => analyze(ctx, kind, () => loadPhoto(file), hand));
  const camera = () => place(ctx, liveCamera(kind,
    (photo) => analyze(ctx, kind, async () => photo, hand),
    () => chooser(ctx, kind, hand),
    () => {
      // 카메라를 쓸 수 없으면 휴대폰의 카메라 앱으로 찍는다.
      const phone = input((file) => analyze(ctx, kind, () => loadPhoto(file), hand), isFace ? "user" : "environment");
      place(ctx, card("카메라를 열 수 없어요",
        h("p", {}, "카메라 사용을 허락하지 않았거나 이 화면에서는 열 수 없어요."),
        button("휴대폰 카메라로 찍기", () => phone.click(), "btn big"), phone),
        button("뒤로", () => chooser(ctx, kind, hand), "btn big ghost"));
    }));
  place(ctx,
    button("← 처음으로", () => home(ctx), "btn ghost back"),
    card(isFace ? "얼굴로 알아보기" : "손금으로 알아보기",
      h("p", { class: "lead" }, isFace
        ? "윤곽을 찾아 아홉 곳과 삼정을 재고, 옛 관상 말로 풀어 드려요."
        : "손 모양을 재고 손금선 세 개를 찾아 드려요. 선이 다르면 손가락으로 맞춘 뒤 골라 주세요."),
      ...(isFace ? [] : [h("p", { class: "label" }, "어느 손을 볼까요?"),
        choices<Side>("어느 손", [["left", "왼손 · 타고난 것"], ["right", "오른손 · 만들어 가는 것"]], hand, (v) => (hand = v))]),
      h("ul", { class: "shoot-guide" },
        h("li", {}, isFace ? "한 사람의 얼굴만 정면으로, 이마가 보이게 해 주세요." : "손가락을 쭉 펴고 손바닥 전체와 손목이 보이게 해 주세요."),
        h("li", {}, "밝고 그림자가 적은 곳에서 찍어 주세요.")),
      withIcon(button(isFace ? "얼굴 사진 찍기" : "손바닥 사진 찍기", camera, "btn big"), "camera"),
      button("앨범에서 고르기", () => album.click(), "btn big secondary"),
      album, privacy()),
    basics(kind));
}

function quiz(ctx: Ctx): void {
  viewing.delete(ctx.profile.id);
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
    const record = store(ctx, "quiz", {
      element: warm ? (bold ? "화" : "토") : bold ? "목" : "수",
      title: warm ? "따뜻하게 이어 주는 모습" : "차분하게 해내는 모습",
      traits: [
        { part: "", label: "새 일", trait: bold ? "크게 살펴보기" : "작게 확인하기", text: bold ? "전체를 먼저 그려 보고 시원하게 시작해요." : "하나씩 확인하며 탈 없이 나아가요." },
        { part: "", label: "사람", trait: warm ? "먼저 말 건네기" : "듣고 말하기", text: warm ? "어색한 자리도 부드럽게 풀어 주는 힘이 있어요." : "충분히 듣고 나서 하는 말이라 믿음을 줘요." },
        { part: "", label: "계획", trait: flexible ? "길 바꾸기" : "끝까지 지키기", text: flexible ? "형편이 달라지면 다른 길을 금방 찾아요." : "한 번 정한 일은 마무리를 보는 편이에요." },
      ],
      tip: warm ? "가까운 사람에게 먼저 안부를 건네 보세요." : "하고 싶은 일을 한 가지 골라 바로 시작해 보세요.",
    }, {});
    showRecord(ctx, record);
  }, "btn big");
  place(ctx,
    card("사진 없이 알아보기",
      h("p", { class: "lead" }, "세 가지만 골라 주세요. 찍기 어렵거나 사진을 남기기 싫을 때 편하게 사용해요."),
      question("pace", "새로운 일을 시작할 때", "먼저 크게 살펴보고 시작해요", "작게 확인하며 천천히 시작해요"),
      question("people", "여럿이 모였을 때", "말을 먼저 건네는 편이에요", "듣고 생각한 뒤 말해요"),
      question("plan", "계획한 일이 바뀌면", "다른 길도 다시 살펴봐요", "원래 계획을 끝내고 싶어요"),
      finish),
    button("처음으로", () => home(ctx), "btn big ghost"));
}

function history(ctx: Ctx): HTMLElement | null {
  const items = recordsOf(ctx);
  if (!items.length) return null;
  return card("지난 결과", ...items.map((item) => {
    const open = button("", () => showRecord(ctx, item), "past");
    open.append(h("span", {}, h("small", {}, `${titleOf(item)} · ${item.date}`), h("b", {}, item.title)), icon("go"));
    const remove = button("지우기", () => {
      if (!confirm("이 결과를 지울까요?")) return;
      state.discoveries[ctx.profile.id] = items.filter((x) => x.id !== item.id);
      photos.delete(item.id);
      save();
      home(ctx);
    }, "btn link");
    remove.setAttribute("aria-label", `${titleOf(item)} ${item.date} 지우기`);
    return h("div", { class: "past-row" }, open, remove);
  }));
}

function home(ctx: Ctx): void {
  viewing.delete(ctx.profile.id);
  place(ctx,
    h("section", { class: "me-hero card" },
      h("img", { src: ctx.mine.image, alt: `${ctx.mine.name} 캐릭터` }),
      h("div", {}, h("h2", {}, `${ctx.profile.name}님의 캐릭터 ${ctx.mine.name}`), h("p", {}, `사주에서 나온 ${ctx.mine.tagline}.`))),
    h("div", { class: "me-actions" },
      withIcon(button("얼굴로 알아보기", () => chooser(ctx, "face"), "btn big"), "scan"),
      withIcon(button("손금으로 알아보기", () => chooser(ctx, "hand"), "btn big secondary"), "hand")),
    picking.has(ctx.profile.id) ? button("고르던 손금 이어서 하기", () => pickLines(ctx), "btn big") : null,
    history(ctx),
    button("사진 없이 알아보기", () => quiz(ctx), "btn big secondary"),
    h("div", { class: "me-links" },
      withIcon(button("내 사주 보기", () => openReading("saju"), "btn secondary"), "reading"),
      withIcon(button("좋은 날 보기", () => (location.hash = "#calendar"), "btn secondary"), "calendar")),
    h("p", { class: "note" }, "관상과 손금은 민속적인 재미 풀이입니다. 건강·성격·수명이나 중요한 결정을 대신하지 않아요."));
}

export async function renderMe(): Promise<HTMLElement[]> {
  const profile = activeProfile()!;
  const chart = await chartFor(profile);
  const ctx: Ctx = { body: h("div", { class: "me-body" }), mine: mascotFor(chart.pillars.day!.hangul), profile };
  // 보던 결과나 고르던 손금이 있으면 그 자리로 돌아간다.
  const seen = recordsOf(ctx).find((r) => r.id === viewing.get(profile.id));
  // 화면에 붙은 뒤에 그려야 스크롤 위치가 맞는다.
  if (picking.has(profile.id)) queueMicrotask(() => pickLines(ctx));
  else if (seen) queueMicrotask(() => showRecord(ctx, seen));
  else home(ctx);
  return [ctx.body];
}
