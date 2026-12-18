/** 내 사주 — 네 기둥, 기둥별 의미, 오행, 합·충, 신살, 용어 풀이. */
import type { Chart } from "../chart";
import { GROUPS } from "../glossary";
import { elementBars } from "../graphics";
import { luckyOf } from "../lucky";
import { card, h } from "../ui";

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
    card("나는 어떤 사람",
      h("details", {}, h("summary", {}, "옛 사주 말로 자세히 보기"), h("p", {}, c.readings.ilgan))),
    card("기둥마다의 뜻", ...c.readings.pillar_notes.map((p) =>
      h("details", {},
        h("summary", {}, `${p.title} · ${p.meaning}`),
        ...mergeSame(p.items).map((i) => h("p", {}, h("b", {}, `${i.label} · ${i.term}: `), i.text))))),
    card("다섯 기운의 균형", elementBars(c.ohaeng_balance.items), ...c.ohaeng_balance.tips.map((t) => h("p", {}, t))),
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
