/** 연도별 운세(신년 리포트) — 총평, 분야별 좋은 달, 열두 달(분야별 풀이 포함), 한 번에 저장·공유. */
import { sendYearCard } from "../card-image";
import { chartFor, homeAreas } from "../chart";
import { longReading } from "../detail-text";
import { band } from "../facts";
import { barChart } from "../graphics";
import { icon, withIcon, type IconName } from "../icons";
import { activeProfile } from "../store";
import { bandOf, homeReading, softLevel } from "../text";
import { button, card, h, shareButton, speakButton } from "../ui";
import { advice, areaCards, scoreHero, whyScore } from "./today";
import { yearBanner, yearLore } from "../zodiac";

/** 가을부터는 다음 해를, 그 전에는 올해를 보여준다. */
export const reportYear = (today = new Date()): number => today.getFullYear() + (today.getMonth() >= 9 ? 1 : 0);

const list = (picked: number[]) => picked.map((m) => `${m}월`).join(", ") || "없음";

/** 인쇄 창에서 「PDF로 저장」을 고를 수 있다. 접힌 내용은 모두 펼쳐서 찍는다. */
function printReport(): void {
  const closed = [...document.querySelectorAll<HTMLDetailsElement>("#app details:not([open])")];
  for (const d of closed) d.open = true;
  addEventListener("afterprint", () => closed.forEach((d) => (d.open = false)), { once: true });
  print();
}

export async function yearView(year: number): Promise<HTMLElement[]> {
  const profile = activeProfile()!;
  const today = new Date();
  const charts = await Promise.all(Array.from({ length: 12 }, (_, i) => chartFor(profile, year, i + 1)));
  const chart = charts[0];
  const y = chart.year_un;
  const months = y.months.map((m) => {
    const un = charts[m.month - 1].month_un;
    return {
      ...m,
      reading: homeReading("overall", m.stem_shipsin.hangul, m.score, year + m.month),
      areas: homeAreas(un.areas).map((a) => {
        const score = un.advanced.areas.find((x) => x.key === a.key)?.score ?? m.score;
        return { key: a.key, label: a.label, shipsin: a.shipsin, score, reading: homeReading(a.key, a.shipsin, score, year + m.month) };
      }),
    };
  });
  const overall = y.areas.find((a) => a.key === "overall")!;
  const half = (from: number) => Math.round(months.slice(from, from + 6).reduce((sum, m) => sum + m.score, 0) / 6);

  // 분야마다 점수가 가장 높은 달과 가장 낮은 달
  const peaks = months[0].areas.map(({ key, label }) => {
    const rows = months.map((m) => ({ month: m.month, score: m.areas.find((a) => a.key === key)!.score }));
    const sorted = [...rows].sort((a, b) => b.score - a.score || a.month - b.month);
    // 한 달에 몰리기 쉬워 좋은 달은 두 달을 함께 보여준다.
    const best = list(sorted.slice(0, 2).map((r) => r.month).sort((a, b) => a - b));
    return { key, label, best, low: sorted[sorted.length - 1].month };
  });

  const lore = yearLore(year);
  const loreText = `${lore.color} ${lore.animal}의 해 · ${lore.ganji}`;
  const text = () => [
    `${year}년은 ${loreText}.`,
    `${profile.name}님의 ${year}년: ${y.advanced.score}점, ${y.advanced.level}.`,
    `${overall.summary} ${overall.advice}`,
    `힘이 실리는 달: ${list(y.highlights.best_months)}`,
    `천천히 갈 달: ${list(y.highlights.caution_months)}`,
    ...peaks.map((p) => `${p.label}: 좋은 달 ${p.best}, 조심할 달 ${p.low}월`),
    ...months.map((m) => `${m.month}월, ${m.level}. ${m.reading.advice}`),
  ].join("\n");
  const picture = () => void sendYearCard({
    title: `${profile.name}님의 ${year}년`, lore: loreText, score: y.advanced.score, level: y.advanced.level,
    months: months.map((m) => m.score), peaks,
  });

  return [
    yearBanner(year),
    scoreHero(`${profile.name}님의 ${year}년`, y.advanced.score, y.advanced.level),
    h("div", { class: "actions" }, speakButton(text), shareButton(text)),
    card("쉽게 풀면",
      h("p", { class: "lead" }, y.insight.tone_text),
      y.insight.branch_text ? h("p", {}, y.insight.branch_text) : null),
    card(`${year}년 총평`, h("p", { class: "lead" }, overall.summary),
      ...longReading("overall", overall.shipsin, bandOf(y.advanced.score)).map((t) => h("p", {}, t)), advice(overall.advice),
      h("p", { class: "careful" }, h("b", {}, "조심 "), overall.caution)),
    card("분야별 좋은 달",
      h("ul", { class: "peaks" }, ...peaks.map((p) => h("li", { class: `area-${p.key}` },
        h("span", { class: "badge" }, icon(p.key as IconName)),
        h("b", {}, p.label),
        h("span", { class: "peak-good" }, h("small", {}, "좋은 달"), p.best),
        h("span", { class: "peak-care" }, h("small", {}, "조심"), `${p.low}월`))))),
    card("열두 달 한눈에",
      barChart(months.map((m) => ({ label: String(m.month), value: m.score, current: year === today.getFullYear() && m.month === today.getMonth() + 1, text: `${m.month}월 ${m.score}점 ${m.level}`, detail: [m.reading.summary, m.reading.advice] }))),
      h("p", {}, h("b", {}, "힘이 실리는 달: "), list(y.highlights.best_months)),
      h("p", {}, h("b", {}, "천천히 갈 달: "), list(y.highlights.caution_months)),
      h("p", { class: "note" }, "열두 달 점수는 사주 규칙상 5년마다 같은 모양으로 돌아와요. 해끼리는 한 해 총점으로 견줘 보세요.")),
    card("상반기와 하반기",
      h("p", {}, h("b", {}, "1~6월: "), `${half(0)}점 · ${softLevel(half(0))}`),
      h("p", {}, h("b", {}, "7~12월: "), `${half(6)}점 · ${softLevel(half(6))}`)),
    card("달마다 자세히", ...months.map((m) =>
      h("details", { class: "month-report" },
        h("summary", {}, `${m.month}월 · ${m.level} (${m.score}점)`),
        h("p", { class: "lead" }, m.reading.summary),
        ...longReading("overall", m.stem_shipsin.hangul, bandOf(m.score)).map((t) => h("p", {}, t)),
        advice(m.reading.advice),
        h("p", { class: "careful" }, h("b", {}, "조심 "), m.reading.caution),
        ...m.areas.map((a) => h("section", { class: `month-area area-${a.key}` },
          h("h3", {}, h("span", { class: "badge" }, icon(a.key as IconName)), a.label,
            h("span", { class: `area-score ${band(a.score)}` }, `${a.score}점`)),
          ...longReading(a.key, a.shipsin, null).map((t) => h("p", {}, t)),
          h("p", { class: "tip-line" }, h("b", {}, "해 보세요 "), a.reading.advice)))))),
    whyScore(y.advanced.factors, y.advanced.score),
    ...areaCards(y.areas, y.advanced.areas, true),
    h("section", { class: "card keep" },
      h("h2", {}, "리포트 간직하기"),
      withIcon(button("한 장 그림으로 보내기", picture, "btn big"), "spark"),
      withIcon(button("전체 리포트 PDF로 저장", printReport, "btn big secondary"), "reading"),
      h("p", { class: "note" }, "PDF는 인쇄 창에서 「PDF로 저장」을 고르세요. 카카오톡 안에서 열었다면 인터넷 앱(크롬·삼성 인터넷)에서 열어 주세요.")),
    h("p", { class: "note" }, `${chart.disclaimer} 해는 입춘, 달은 절기를 기준으로 봅니다.`),
  ];
}
