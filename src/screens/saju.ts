/** 내 사주 — 네 기둥, 기둥별 의미, 오행, 합·충, 신살, 용어 풀이. */
import type { Chart } from "../chart";
import { GROUPS } from "../glossary";
import { elementBars } from "../graphics";
import { card, h } from "../ui";

const HAPCHUNG: Record<string, string> = {
  천간합: "겉으로 드러나는 기운이 서로 손잡는 자리예요.", 합: "서로 끌려 어울리는 자리예요.", 반합: "절반쯤 뜻이 모이는 자리예요.", 육합: "짝처럼 잘 어울리는 자리예요.", 삼합: "셋이 힘을 모으는 자리예요.",
  충: "마주 보며 움직임과 변화가 생기기 쉬운 자리예요.", 형: "서로 맞춰 가는 조정이 필요한 자리예요.", 파: "한 번 더 살피면 좋은 자리예요.", 해: "서운함이 생기기 쉬워 말을 아끼면 좋은 자리예요.",
};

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
    card("내 사주 네 기둥",
      h("div", { class: "pillars" }, ...pillars),
      h("p", { class: "note" }, `양력 ${c.input.solar.slice(0, 10)} · 음력 ${c.input.lunar}`)),
    card("나는 어떤 사람", h("p", {}, c.readings.ilgan)),
    card("기둥마다의 뜻", ...c.readings.pillar_notes.map((p) =>
      h("details", {},
        h("summary", {}, `${p.title} · ${p.meaning}`),
        ...p.items.map((i) => h("p", {}, h("b", {}, `${i.label} · ${i.term}: `), i.text))))),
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
