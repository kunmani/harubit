/** 내 사주 — 네 기둥, 기둥별 의미, 오행, 합·충, 신살, 용어 풀이. */
import type { Chart } from "../chart";
import { GROUPS } from "../glossary";
import { elementBars, elementRadar } from "../graphics";
import { ELEMENT_MEANING, ohaengSentence, todayLink } from "../ohaeng";
import { mascotFor } from "../character";
import { sendElementCard } from "../card-image";
import { withIcon } from "../icons";
import { activeProfile } from "../store";
import { luckyOf } from "../lucky";
import { fillCard } from "./fill";
import { button, card, h } from "../ui";

const HAPCHUNG: Record<string, string> = {
  천간합: "겉으로 드러나는 기운이 서로 손잡는 자리예요.", 합: "서로 끌려 어울리는 자리예요.", 반합: "절반쯤 뜻이 모이는 자리예요.", 육합: "짝처럼 잘 어울리는 자리예요.", 삼합: "셋이 힘을 모으는 자리예요.",
  충: "마주 보며 움직임과 변화가 생기기 쉬운 자리예요.", 형: "서로 맞춰 가는 조정이 필요한 자리예요.", 파: "한 번 더 살피면 좋은 자리예요.", 해: "서운함이 생기기 쉬워 말을 아끼면 좋은 자리예요.",
};

/** 태어난 날의 첫 글자(일간)로 본 타고난 모습 */
const NATURE: Record<string, string> = {
  갑: "큰 나무처럼 곧고, 앞장서서 시작하는 사람이에요.",
  을: "풀꽃처럼 부드럽고, 어디서든 잘 적응하는 사람이에요.",
  병: "해처럼 밝고, 마음을 시원하게 드러내는 사람이에요.",
  정: "촛불처럼 따뜻하고, 곁을 세심하게 살피는 사람이에요.",
  무: "큰 산처럼 듬직하고, 쉽게 흔들리지 않는 사람이에요.",
  기: "밭처럼 품이 넓고, 알뜰하게 가꾸는 사람이에요.",
  경: "무쇠처럼 굳세고, 맺고 끊음이 분명한 사람이에요.",
  신: "보석처럼 섬세하고, 깔끔한 것을 좋아하는 사람이에요.",
  임: "큰 강처럼 생각이 넓고, 흐름을 잘 읽는 사람이에요.",
  계: "봄비처럼 차분하고, 눈치와 지혜가 밝은 사람이에요.",
};
/** 다섯 기운 중 가장 많은 것이 드러나는 모습 */
const PLENTY: Record<string, string> = {
  목: "새로 배우고 키우는 일에 힘이 나요.",
  화: "표현이 시원하고 활기가 있어요.",
  토: "믿음직하고 중심을 잘 잡아요.",
  금: "정리하고 결정하는 힘이 있어요.",
  수: "깊이 생각하고 유연하게 움직여요.",
};

/** 비어 있는 기운: 차분히 보는 모습 + 채우는 방법 */
const LACK_GIFT: Record<string, string> = {
  목: "일을 벌이기보다 차근차근 살피는 편이에요.",
  화: "감정이 앞서 들뜨기보다 차분하게 다루는 편이에요.",
  토: "한곳에 매이지 않고 가볍게 움직이는 편이에요.",
  금: "딱 잘라 말하기보다 부드럽게 어울리는 편이에요.",
  수: "생각에 빠지기보다 바로 몸을 움직이는 편이에요.",
};
const LACK_TIP: Record<string, string> = {
  목: "새로운 계획을 세우거나 아침에 가볍게 몸을 움직여보면 도움이 돼요.",
  화: "사람들과 대화를 늘리거나 밝은 곳에서 활동해보세요.",
  토: "정해 둔 생활 습관을 지키고 일을 끝마치는 데 집중해 보세요.",
  금: "불필요한 것들을 정리하고 우선순위를 딱 정해보세요.",
  수: "충분히 쉬고 생각을 정리하는 시간을 가져보세요.",
};
const EXCESS_TIP: Record<string, string> = {
  목: "욕심이 앞서 무리하지 않도록 속도를 조절해보세요.",
  화: "감정이 앞서지 않도록 한 박자 쉬고 말해보세요.",
  토: "고집을 조금 내려놓고 변화를 열어두면 좋아요.",
  금: "너무 딱딱하게 굴지 말고 융통성을 가져보세요.",
  수: "생각만 많아지지 않도록 일단 행동으로 옮겨보세요.",
};

/** 「다섯 기운이 뭐예요?」 펼침 칸의 기운별 소개: [비유, 계절·색, 닮은 모습] */
const ELEMENT_GUIDE: [string, string, string, string][] = [
  ["목", "나무·새싹", "봄 · 초록", "자라고 뻗어 가는 모습. 새로 배우고 시작하는 데 힘이 나요."],
  ["화", "불·햇빛", "여름 · 빨강", "밝고 뜨거운 모습. 마음을 표현하고 사람들과 어울리는 데 힘이 나요."],
  ["토", "흙·땅", "계절이 바뀌는 때 · 노랑", "품고 받쳐 주는 모습. 중심을 잡고 믿음을 쌓는 데 힘이 나요."],
  ["금", "쇠·보석", "가을 · 하양", "단단하고 깔끔한 모습. 정리하고 결정하는 데 힘이 나요."],
  ["수", "물·비", "겨울 · 검정", "스며들고 흘러가는 모습. 깊이 생각하고 상황에 맞게 움직이는 데 힘이 나요."],
];

function ohaengGuide(): HTMLElement {
  return h("details", {},
    h("summary", {}, "다섯 기운이 뭐예요?"),
    h("p", {}, "세상 모든 것을 나무·불·흙·쇠·물, 다섯 가지 성질로 나눠 보는 옛 방식이에요. 사람마다 이 다섯 가지가 얼마나 들어 있는지를 보는 거예요."),
    ...ELEMENT_GUIDE.map(([e, nature, time, text]) => h("p", {}, h("b", {}, `${e} · ${nature} (${time}): `), text)),
    h("p", {}, h("b", {}, "서로 돕는 순서: "), "목 → 화 → 토 → 금 → 수 → 다시 목. 나무가 불을 키우고, 불이 타고 남은 재가 흙이 되고, 흙 속에서 쇠가 나오고, 쇠 표면에 물이 맺히고, 물이 나무를 키워요."),
    h("p", {}, h("b", {}, "서로 눌러 주는 관계: "), "물은 불을 끄고, 불은 쇠를 녹이는 식으로 한쪽이 너무 커지지 않게 균형을 잡아 줘요."),
    h("p", { class: "note" }, "많고 적음이 좋고 나쁨을 뜻하지는 않아요. 내 사주의 모양을 알아보는 참고예요."));
}

/** 카드 맨 위 한 줄 요약 */
function ohaengSummary(items: { element: string; count: number }[]): HTMLElement {
  return h("p", {}, h("b", {}, ohaengSentence(items)));
}

/** 다섯 기운의 균형: 없는 기운은 「채워 가는 기운」으로, 센 말 없이 부드럽게 */
function ohaengCard(c: Chart): HTMLElement {
  const items = c.ohaeng_balance.items;
  const min = Math.min(...items.map((i) => i.count));
  const max = Math.max(...items.map((i) => i.count));
  const lack = items.filter((i) => i.count === 0).map((i) => i.element);
  const notes: (HTMLElement | null)[] = [];
  if (lack.length) {
    notes.push(h("p", { class: "note" }, "기운이 비어 있는 건 흔한 일이에요. 약점이 아니라, 살면서 더 의식해서 채워 가면 좋은 부분이에요."));
    const names = lack.join("·");
    notes.push(h("p", {}, h("b", {}, `${names} 기운은 채워 가는 기운이에요. `),
      lack.length === 1 ? `${LACK_GIFT[lack[0]]} ${LACK_TIP[lack[0]]}` : "타고난 글자에는 없지만 생활 속에서 얼마든지 채울 수 있어요."));
    if (lack.length > 1) for (const e of lack) notes.push(h("p", {}, h("b", {}, `${e}: `), `${LACK_GIFT[e]} ${LACK_TIP[e]}`));
    if (c.pillars.hour === null) notes.push(h("p", { class: "note" }, "태어난 시간을 모르면 글자가 6개만 보여서 기운이 더 비어 보일 수 있어요. 시간을 알면 달라질 수 있어요."));
  } else if (min < max) {
    const weak = items.find((i) => i.count === min)!.element;
    notes.push(h("p", {}, h("b", {}, `${weak} 기운은 조금 조용한 편이에요. `), LACK_TIP[weak]));
  }
  if (max >= 4 && max !== min) {
    const strong = items.find((i) => i.count === max)!.element;
    notes.push(h("p", {}, h("b", {}, `${strong} 기운이 든든한 편이에요. `), EXCESS_TIP[strong]));
  }
  if (!notes.length) notes.push(h("p", {}, "다섯 기운이 고르게 있어 특별히 채울 기운은 없어요. 지금 페이스를 유지하면 됩니다."));
  const link = todayLink(c);
  return card("다섯 기운의 균형", ohaengSummary(items), elementRadar(items, link?.element),
    link ? h("p", { class: link.match ? "today-link" : "note" }, link.text) : null,
    elementBars(items, ELEMENT_MEANING), ...notes, ohaengGuide());
}

/** 어려운 말 없이 세 줄로 */
type PillarItem = Chart["readings"]["pillar_notes"][number]["items"][number];

/** 겉과 바탕이 같은 기운이면 같은 문장을 두 번 보이지 않고 하나로 합쳐 「더 짙다」고 알려 준다. */
function mergeSame(items: PillarItem[]): PillarItem[] {
  const out: PillarItem[] = [];
  for (const item of items) {
    const same = out.find((o) => o.term === item.term && o.text === item.text);
    if (!same) { out.push({ ...item }); continue; }
    same.label = `${same.label.replace(/\(.*\)/, "")}과 바탕`.replace("겉과 바탕", "겉과 바탕이 모두");
    same.text = `${same.text} 겉과 바탕에 같은 기운이 겹쳐 있어 더 짙게 나타납니다.`;
  }
  return out;
}

function summaryCard(c: Chart): HTMLElement {
  const most = Math.max(...c.ohaeng_balance.items.map((i) => i.count));
  const strong = c.ohaeng_balance.items.filter((i) => i.count === most).map((i) => i.element);
  const lucky = luckyOf(c.yong);
  const line = (title: string, text: string) => h("p", {}, h("b", {}, `${title} `), text);
  return card("세 줄로 보는 나",
    line("타고난 모습:", NATURE[c.pillars.day!.hangul[0]] ?? ""),
    line(`많은 기운(${strong.join("·")}):`, strong.map((e) => PLENTY[e]).join(" ")),
    lucky ? line(`힘이 되는 기운(${c.yong}):`, `색은 ${lucky.color}, 방향은 ${lucky.direction}. ${lucky.habit}도 좋아요.`) : null);
}

/** 일간(태어난 날 첫 글자)을 한마디 별명으로 */
const STEM_NICK: Record<string, string> = {
  갑: "큰 나무", 을: "풀꽃", 병: "햇살", 정: "촛불", 무: "큰 산", 기: "너른 밭", 경: "무쇠", 신: "보석", 임: "큰 강", 계: "봄비",
};

/** 내 기운을 캐릭터와 한 장으로 — 눌러서 그림으로 보낸다. */
function elementCard(c: Chart): HTMLElement {
  const stem = c.pillars.day!.hangul[0];
  const mascot = mascotFor(c.pillars.day!.hangul);
  const name = activeProfile()?.name ?? "나";
  const title = `${STEM_NICK[stem] ?? "나"} 같은 사람`;
  const sentence = ohaengSentence(c.ohaeng_balance.items);
  const lucky = luckyOf(c.yong);
  const img = h("img", { src: mascot.image, alt: "", class: "mytype-img" });
  img.setAttribute("aria-hidden", "true");
  return card("나의 기운 카드",
    h("div", { class: "mytype" }, img,
      h("p", { class: "mytype-title" }, title),
      h("p", {}, sentence),
      h("p", { class: "note" }, `${mascot.name} · ${mascot.tagline}`)),
    withIcon(button("그림으로 보내기", () => void sendElementCard({
      profileName: name, title, sentence, nature: NATURE[stem] ?? "",
      help: lucky ? `힘이 되는 기운은 ${c.yong}. ${lucky.habit}도 좋아요.` : "",
      items: c.ohaeng_balance.items, mascotImage: mascot.image, mascotName: mascot.name,
    }), "btn big secondary"), "spark"));
}

/** 10년마다 운이 바뀌는 나이. 지금 지나는 시기는 색으로 보인다. */
function ageStrip(c: Chart): HTMLElement | null {
  const decades = c.life_graph;
  if (!decades.length) return null;
  const age = new Date().getFullYear() - Number(c.input.solar.slice(0, 4));
  const now = decades.findIndex((d) => age >= d.age && age < d.age + 10);
  const cell = (d: (typeof decades)[number], i: number) =>
    h("div", { class: i === now ? "on" : "" }, h("i", {}, String(d.age)), "세");
  return h("div", { class: "age-strip-box" },
    h("p", {}, h("b", {}, "10년마다 운이 바뀌는 나이")),
    h("div", { class: "age-strip" }, ...decades.map(cell)),
    now >= 0 ? h("p", { class: "note" }, `지금은 ${decades[now].age}~${decades[now].age + 9}세 흐름을 지나고 있어요.`) : null);
}

export function sajuView(c: Chart): HTMLElement[] {
  const pillars = ([["hour", "시"], ["day", "일"], ["month", "월"], ["year", "연"]] as const).map(([key, label]) => {
    const p = c.pillars[key];
    return h("div", { class: "pillar" },
      h("span", {}, `${label}주`),
      h("strong", {}, p ? p.hanja : "—"),
      h("span", {}, p ? p.hangul : "모름"));
  });
  const relations = [...c.hapchung.hap, ...c.hapchung.chung_hyung];
  return [
    card("내 만세력 (네 기둥)",
      h("div", { class: "pillars" }, ...pillars),
      h("p", { class: "note" }, `양력 ${c.input.solar.slice(0, 10)} · 음력 ${c.input.lunar}`),
      ageStrip(c)),
    summaryCard(c),
    elementCard(c),
    card("나는 어떤 사람",
      h("details", {}, h("summary", {}, "옛 사주 말로 자세히 보기"), h("p", {}, c.readings.ilgan))),
    card("기둥마다의 뜻", ...c.readings.pillar_notes.map((p) =>
      h("details", {},
        h("summary", {}, `${p.title} · ${p.meaning}`),
        ...mergeSame(p.items).map((i) => h("p", {}, h("b", {}, `${i.label} · ${i.term}: `), i.text))))),
    ohaengCard(c),
    ...[fillCard(c)].filter((n): n is HTMLElement => !!n),
    card("글자끼리의 관계 (합·충)", ...(relations.length
      ? relations.map((r) => h("p", {}, h("b", {}, `${r.members} ${r.kind.hangul}: `), HAPCHUNG[r.kind.hangul] ?? "특별히 눈여겨보는 짝이에요."))
      : [h("p", {}, "눈에 띄는 합이나 충이 없어요.")])),
    card("신살 (옛 이름으로 본 특징)",
      ...(c.sinsal.length ? c.sinsal.map((s) => h("details", {}, h("summary", {}, `${s.hangul} · ${s.locations.join(", ")}`), h("p", {}, s.desc))) : [h("p", {}, "해당하는 신살이 없어요.")]),
      h("p", { class: "note" }, "신살은 전통적으로 붙인 이름이며 좋고 나쁨을 정해 주지 않습니다.")),
    card("용어 풀이", ...GROUPS.map(([title, terms]) =>
      h("details", {},
        h("summary", {}, title),
        ...terms.map(([term, meaning]) => h("p", {}, h("b", {}, `${term}: `), meaning))))),
  ];
}
