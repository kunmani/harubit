/** 재미 탭 — 타로, 궁합, 띠·삼재, 꿈해몽. */
import { birthOf } from "../chart";
import { call } from "../engine";
import { scoreRing } from "../graphics";
import { sendMatchCard } from "../card-image";
import { withIcon } from "../icons";
import { matchFill } from "../ohaeng";
import { dreamView } from "./dream";
import { activeProfile, localDate, state } from "../store";
import { button, card, choices, field, h, segmented, select, stopSpeaking, toast, talkButtons } from "../ui";
import { renderTarot } from "./tarot";
import { SAMJAE_LABELS, samjaeOf, zodiacPicture, ZODIAC_ANIMALS, ZODIAC_INFO } from "../zodiac";

type Tab = "zodiac" | "dream" | "match" | "tarot";
let tab: Tab = "zodiac";
const MENU: [Tab, string][] = [["zodiac", "띠·삼재"], ["dream", "꿈해몽"], ["match", "궁합"], ["tarot", "타로"]];

const actions = (text: () => string) =>
  talkButtons(text);

function matchView(): HTMLElement[] {
  if (state.profiles.length < 2)
    return [card("궁합 보기", h("p", {}, "설정에서 가족을 한 분 더 추가하면 두 분의 궁합을 볼 수 있어요."),
      button("설정으로 가기", () => (location.hash = "#settings"), "btn big"))];
  const me = activeProfile()!;
  let a = me.id;
  let b = state.profiles.find((p) => p.id !== me.id)!.id;
  const options = state.profiles.map((p): [string, string] => [p.id, p.name]);
  const result = h("div", {});
  result.setAttribute("aria-live", "polite");
  let matchTurn = 0;
  const clearResult = () => {
    matchTurn++;
    result.replaceChildren();
  };
  const run = button("궁합 보기", async () => {
    if (a === b) return toast("서로 다른 두 분을 골라 주세요.");
    const turn = ++matchTurn;
    result.replaceChildren(h("p", { class: "loading" }, "궁합을 확인하고 있어요…"));
    const [one, two] = [a, b].map((id) => state.profiles.find((p) => p.id === id)!);
    try {
      const r = await call<{ score: number; animals: [string, string]; summary: { strength: string; care: string }; reasons: string[]; sections: { title: string; text: string }[]; counts: Record<string, number>[] }>("match", { a: birthOf(one), b: birthOf(two) });
      if (turn !== matchTurn) return;
      const fills = matchFill(r.counts, [one.name, two.name]);
      const level = r.score >= 80 ? "찰떡궁합" : r.score >= 68 ? "잘 어울려요" : "맞춰 가는 사이";
      const text = () => `${one.name}님과 ${two.name}님의 궁합: ${r.score}점, ${level}.\n${one.name}님 ${r.animals[0]}띠, ${two.name}님 ${r.animals[1]}띠.\n잘 맞는 점: ${r.summary.strength}\n서로 배려할 점: ${r.summary.care}\n${r.reasons.join("\n")}\n${fills.length ? `서로 채워 주는 기운. ${fills.join(" ")}\n` : ""}${r.sections.map((x) => `${x.title}. ${x.text}`).join("\n")}`;
      result.replaceChildren(
        h("section", { class: "hero" }, scoreRing(r.score),
          h("div", {}, h("p", { class: "hero-title" }, `${one.name} ♥ ${two.name}`), h("p", { class: "hero-level" }, level))),
        h("div", { class: "match-pair" }, ...[one, two].map((person, i) =>
          h("div", { class: "match-person" }, zodiacPicture(r.animals[i]),
            h("p", {}, h("strong", {}, `${person.name}님`), h("span", {}, `${r.animals[i]}띠`))))),
        card("궁합 한눈에",
          h("div", { class: "match-summary" },
            h("p", {}, h("strong", {}, "잘 맞는 점"), r.summary.strength),
            h("p", {}, h("strong", {}, "서로 배려할 점"), r.summary.care),
            fills.length ? h("p", {}, h("strong", {}, "서로 채워 주는 기운"), fills[0]) : null)),
        actions(text),
        withIcon(button("궁합 결과 그림으로 보내기", () => void sendMatchCard({ names: [one.name, two.name], score: r.score, level, strength: r.summary.strength, care: r.summary.care }), "btn big secondary"), "spark"),
        h("details", { class: "card match-details" }, h("summary", {}, "궁합 자세히 보기"),
          h("section", { class: "match-detail-section" }, h("h3", {}, "두 분의 사이"), ...r.reasons.map((x) => h("p", {}, x))),
          fills.length ? h("section", { class: "match-detail-section" }, h("h3", {}, "서로 채워 주는 기운"), ...fills.map((x) => h("p", {}, x))) : null,
          ...r.sections.map((x) => h("section", { class: "match-detail-section" }, h("h3", {}, x.title), h("p", {}, x.text)))),
        h("p", { class: "note" }, "태어난 날과 띠, 다섯 기운을 견준 이 앱의 재미용 풀이예요. 점수나 띠가 실제 관계를 결정하지는 않아요."));
    } catch (error) {
      if (turn !== matchTurn) return;
      result.replaceChildren();
      toast((error as Error).message);
    }
  }, "btn big");
  return [card("누구와 누구의 궁합일까요?",
    field("첫 번째", select(options, a, (v) => { a = v; clearResult(); })),
    field("두 번째", select(options, b, (v) => { b = v; clearResult(); })),
    run), result];
}

type Zodiac = { animal: string; year: number; year_animal: string; relation: string | null; samjae: string | null; next_samjae: number | null };
const RELATION: Record<string, string> = {
  six: "그해의 띠와 짝이 잘 맞아 도움을 받기 좋아요.", trine: "그해의 띠와 뜻이 맞아 일이 부드럽게 풀려요.",
  same: "내 띠의 해라 새 마음으로 시작하기 좋아요.", clash: "변화가 많을 수 있으니 서두르지 마세요.",
};
const SAMJAE: Record<string, string> = {
  들삼재: "새로운 일을 시작하기 전에 건강 검진과 중요한 약속을 먼저 챙겨 보세요. 큰 계약이나 이사는 서두르지 말고 한 번 더 확인하는 해예요.",
  눌삼재: "지출과 약속을 한꺼번에 늘리지 말고, 익숙한 일부터 차근차근 지키는 해예요. 길이나 운전할 때는 평소보다 여유 있게 움직여 보세요.",
  날삼재: "지나간 일을 정리하고 다음 흐름을 준비하기 좋은 마지막 삼재예요. 끝내기 전에는 건강 신호와 가족의 안부를 먼저 살펴보세요.",
};

async function zodiacView(): Promise<HTMLElement[]> {
  const profile = activeProfile()!;
  // 띠의 해는 새해 첫날이 아니라 입춘(2월 4일 무렵)에 바뀐다.
  const today = localDate();
  const [calendarYear, month, day] = today.split("-").map(Number);
  let beforeSpring = month === 1;
  if (month === 2) {
    try {
      const terms = await call<{ name: string; dday: number }[]>("seasons", { today });
      const ipchun = terms.find((s) => s.name === "입춘");
      // 입춘 당일(dday 0)부터는 새 해. 절기 목록에 없으면 날짜로만 가늠한다.
      beforeSpring = ipchun ? ipchun.dday > 0 : day < 4;
    } catch {
      beforeSpring = day < 4;
    }
  }
  const now = beforeSpring ? calendarYear - 1 : calendarYear;
  const rows = await Promise.all([now, now + 1, now + 2].map((year) => call<Zodiac>("zodiac", { birth: birthOf(profile), year })));
  // 세 해 모두 삼재가 아니면 같은 말을 해마다 되풀이하지 않고 아래에 한 번만 적는다.
  const calm = rows.every((r) => !r.samjae);
  const calmText = `앞으로 세 해는 삼재가 아니에요. 다음 삼재는 ${rows[0].next_samjae}년부터예요. 평소처럼 생활하고, 중요한 일은 사실을 확인해 천천히 진행하세요.`;
  const lines = rows.map((r) => ({
    animal: r.year_animal,
    tag: r.samjae ? ["care", r.samjae] : r.relation === "clash" ? ["mid", "천천히"] : r.relation ? ["good", "잘 맞는 해"] : ["mid", "보통"],
    title: `${r.year}년 ${r.year_animal}의 해${r.year === now ? " (지금)" : ""}`,
    flow: r.relation ? RELATION[r.relation] : "무난하게 내 흐름을 지키기 좋아요.",
    samjae: r.samjae ? `${r.samjae}에 해당해요. ${SAMJAE[r.samjae]}` : calm ? "" : "삼재가 아니에요.",
  }));
  const text = () => [`${profile.name}님은 ${rows[0].animal}띠.`, ...lines.map((l) => `${l.title}. ${l.flow} ${l.samjae}`.trim()), ...(calm ? [calmText] : [])].join("\n");
  type View = "mine" | "all" | "samjae";
  const body = h("div", { class: "zodiac-content" });
  let view: View = "mine";
  let picked = profile.id;
  const samjaeBody = h("div", {});
  let samjaeTurn = 0;
  const drawSamjae = async () => {
    const turn = ++samjaeTurn;
    const chosen = state.profiles.find((p) => p.id === picked);
    const selection = picked;
    samjaeBody.replaceChildren(h("p", { class: "loading" }, "삼재를 확인하고 있어요…"));
    let animal: string;
    try {
      animal = chosen
        ? (await call<Zodiac>("zodiac", { birth: birthOf(chosen), year: now })).animal
        : selection.replace(/^animal:/, "");
    } catch (error) {
      if (turn === samjaeTurn) samjaeBody.replaceChildren(h("p", { class: "error" }, error instanceof Error ? error.message : "삼재를 확인하지 못했어요. 다시 선택해 주세요."));
      return;
    }
    if (turn !== samjaeTurn) return;
    const cycle = samjaeOf(animal, now);
    const stageText = cycle.stage === null ? `지금은 삼재가 아닌 해예요.`
      : `${SAMJAE_LABELS[cycle.stage]}예요. ${SAMJAE[ SAMJAE_LABELS[cycle.stage] ]}`;
    samjaeBody.replaceChildren(
      card(`${animal}띠의 삼재`,
        h("p", { class: "lead" }, stageText),
        h("ul", { class: "days" },
          ...Array.from({ length: 3 }, (_, index) => {
            const year = cycle.start + index;
            return h("li", {}, h("strong", {}, `${year}년 · ${SAMJAE_LABELS[index]}`), h("span", { class: "dday" }, year === now ? "올해" : year < now ? "지남" : "앞으로"), h("p", {}, SAMJAE[SAMJAE_LABELS[index]]));
          })),
        h("p", { class: "note" }, "삼재는 지역과 전승에 따라 보는 법이 달라요. 불운 예고가 아니라 한 해의 생활을 차분히 점검하는 참고 안내예요.")));
  };
  const options: [string, string][] = [
    ...state.profiles.map((p): [string, string] => [`${p.id}`, `${p.name} · 가족`]),
    ...ZODIAC_ANIMALS.map((animal): [string, string] => [`animal:${animal}`, `${animal}띠 직접 고르기`]),
  ];
  // 세 해의 풀이가 같으면 문장은 한 번만 적는다.
  const same = new Set(lines.map((l) => `${l.flow}|${l.samjae}`)).size === 1;
  const yearsCard = () => h("section", { class: "card zodiac-years" },
    ...lines.map((l) => h("div", { class: "zodiac-year" },
      h("div", { class: "zodiac-year-head" }, zodiacPicture(l.animal), h("h2", {}, l.title), h("span", { class: `tag ${l.tag[0]}` }, l.tag[1])),
      same ? null : h("p", {}, l.flow), !same && l.samjae ? h("p", {}, l.samjae) : null)),
    same ? h("div", { class: "zodiac-year" }, h("p", {}, `세 해 모두 ${lines[0].flow}`), lines[0].samjae ? h("p", {}, lines[0].samjae) : null) : null);
  const mineView = () => [
    h("section", { class: "hero zodiac-hero" }, zodiacPicture(rows[0].animal),
      h("div", {}, h("p", { class: "hero-title" }, `${profile.name}님의 띠`), h("p", { class: "hero-level" }, `${rows[0].animal}띠`))),
    actions(text),
    yearsCard(),
    ...(calm ? [card("삼재", h("p", {}, calmText))] : []),
    h("p", { class: "note" }, "띠는 사주 방식(입춘 기준)으로 정해요. 삼재는 민속 풍습이며 참고로만 보세요."),
  ];
  const allView = () => [
    card("열두 띠 이야기",
      h("p", {}, "동물을 눌러 옛이야기와 띠 관계를 살펴보세요."),
      h("details", { class: "zodiac-intro" },
        h("summary", {}, "열두 띠와 띠 관계 알아보기"),
        h("p", {}, "옛사람들은 시간과 방향을 나타낼 때 열두 가지 이름을 차례로 썼어요. 여기에 동물을 하나씩 붙여 해를 나타내면서 띠가 되었고, 열두 해마다 같은 동물이 돌아와요."),
        h("p", {}, "동물들이 달리기 시합을 해서 순서가 정해졌다는 이야기도 전해져요. 여러 전승 가운데 하나이며, 실제 유래를 증명하는 이야기는 아니에요."),
        h("div", { class: "zodiac-guide" },
          h("p", {}, h("strong", {}, "잘 어울리는 띠"), " 전통적으로 뜻이 통한다고 보는 세 띠의 무리(삼합)와 서로 짝을 이루는 두 띠(육합)예요."),
          h("p", {}, h("strong", {}, "차이를 살펴볼 띠"), " 열두 띠에서 서로 마주 보는 띠예요. 예전에는 부딪힐 수 있다고 보았지만, 실제로 잘 맞지 않는다는 뜻은 아니에요."))),
      h("p", { class: "note" }, "띠 이야기는 전통을 즐기는 참고 자료예요. 사람의 성격이나 관계를 띠만으로 판단할 수는 없어요."),
      h("div", { class: "zodiac-list" }, ...ZODIAC_INFO.map((item, index) => h("details", { class: `zodiac-item${item.animal === rows[0].animal ? " mine" : ""}` },
        h("summary", {}, zodiacPicture(item.animal), h("span", { class: "zodiac-list-title" }, h("b", {}, `${item.animal}띠`), h("small", {}, item.symbol)), item.animal === rows[0].animal ? h("em", {}, "내 띠") : null),
        h("div", { class: "zodiac-story" }, zodiacPicture(item.animal),
          h("div", {}, h("h3", {}, `${item.animal}띠 이야기`), h("p", {}, item.origin), h("p", {}, item.trait))),
        h("div", { class: "zodiac-relations" },
          h("p", {}, h("strong", {}, "잘 어울리는 띠"), item.friends),
          h("p", {}, h("strong", {}, "차이를 살펴볼 띠"), `${ZODIAC_ANIMALS[(index + 6) % 12]}띠`)))))),
  ];
  const draw = () => {
    samjaeTurn++;
    if (view === "mine") body.replaceChildren(...mineView());
    else if (view === "all") body.replaceChildren(...allView());
    else {
      body.replaceChildren(
        card("누구의 삼재를 볼까요?",
          field("가족 또는 띠", select(options, picked, (value) => {
            picked = value;
            void drawSamjae();
          }))),
        samjaeBody);
      void drawSamjae();
    }
  };
  draw();
  return [
    segmented<View>("띠 삼재 보기", [["mine", "내 띠"], ["all", "열두 띠"], ["samjae", "삼재 확인"]], view, (next) => {
      view = next;
      draw();
    }),
    ...(beforeSpring ? [h("p", { class: "note" }, `띠의 해는 입춘(2월 4일 무렵)에 바뀌어요. 아직은 ${now}년 ${rows[0].year_animal}의 해예요.`)] : []),
    body,
  ];
}

export async function renderFun(): Promise<HTMLElement[]> {
  const content = h("div", { class: "fun-content" });
  let turn = 0;
  const draw = async () => {
    const mine = ++turn;
    content.className = `fun-content fun-${tab}`;
    try {
      const nodes = tab === "zodiac" ? await zodiacView() : tab === "dream" ? dreamView() : tab === "match" ? matchView() : await renderTarot();
      if (mine === turn) content.replaceChildren(...nodes);
    } catch (error) {
      if (mine === turn) content.replaceChildren(h("p", { class: "error" }, (error as Error).message));
    }
  };
  await draw();
  const picker = choices<Tab>("재미 메뉴", MENU, tab, (v) => {
    tab = v;
    stopSpeaking();
    content.replaceChildren(h("p", { class: "loading" }, "잠시만 기다려 주세요…"));
    void draw();
  });
  picker.querySelectorAll("button").forEach((b, i) => {
    b.prepend(h("img", { class: "fun-picture", src: new URL(`./fun/${MENU[i][0]}.svg`, document.baseURI).href, alt: "" }));
  });
  return [picker, content];
}
