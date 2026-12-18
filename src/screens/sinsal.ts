/** 내 사주 — 신살 카드: 무엇인지, 내게 해당하는지, 왜 해당하는지, 어떻게 쓰면 좋은지. */
import type { Chart, RelationRow, SinsalNow, SinsalRow } from "../chart";
import { card, h } from "../ui";

const TONE: Record<SinsalRow["tone"], { title: string; short: string; lead: string }> = {
  help: { title: "도움 쪽으로 보는 신살", short: "도움", lead: "옛 사주에서 복이나 재능으로 보는 이름이에요." },
  both: { title: "힘과 주의가 함께 있는 신살", short: "양면", lead: "강한 힘이 있다고 보는 이름이에요. 힘을 잘 쓰면 장점이고, 한쪽으로 쏠리면 조심할 점이 돼요." },
  care: { title: "살펴 두면 좋은 신살", short: "살핌", lead: "겁낼 일이 아니라, 미리 알고 있으면 도움이 되는 마음가짐이에요." },
};
const ORDER: SinsalRow["tone"][] = ["help", "both", "care"];
const PILLARS = [["hour", "시"], ["day", "일"], ["month", "월"], ["year", "연"]] as const;

/** 내 네 기둥 위에 신살 이름을 얹어 「어디에 있는지」 한눈에 */
function whereTable(c: Chart, rows: SinsalRow[]): HTMLElement {
  const at = (pillar: string, part: string) =>
    rows.filter((r) => r.spots.some((s) => s.pillar === pillar && s.part === part));
  const cell = (key: (typeof PILLARS)[number][0], part: "stem" | "branch") => {
    const found = at(key, part);
    const shown = found.slice(0, 3);
    return h("div", { class: "sinsal-spot" },
      ...shown.map((r) => h("span", { class: `sinsal-chip ${r.tone}` }, r.hangul)),
      found.length > 3 ? h("span", { class: "note" }, `외 ${found.length - 3}개`) : null);
  };
  const cols = PILLARS.map(([key, label]) => {
    const p = c.pillars[key];
    return h("div", { class: "sinsal-col" },
      h("b", {}, `${label}주`),
      cell(key, "stem"),
      h("strong", {}, p ? p.hangul[0] : "—"),
      h("strong", {}, p ? p.hangul[1] : "—"),
      cell(key, "branch"));
  });
  return h("div", { class: "sinsal-where" },
    h("p", {}, h("b", {}, "내 사주의 어느 글자에 있나요?")),
    h("div", { class: "sinsal-grid" }, ...cols),
    h("p", { class: "note" }, "위 글자(천간)와 아래 글자(지지) 칸에 해당하는 신살 이름을 붙였어요. 시간을 모르면 시주는 비어 있어요."));
}

/** 많이 알려진 신살 10가지가 내 사주에 있는지 없는지 한눈에 */
const FAMOUS: [string, SinsalRow["tone"]][] = [
  ["천을귀인", "help"], ["문창귀인", "help"], ["학당귀인", "help"], ["암록", "help"], ["천주귀인", "help"],
  ["홍염살", "both"], ["양인살", "both"], ["괴강살", "both"], ["백호대살", "both"], ["귀문관살", "both"],
];
function famousTable(rows: SinsalRow[]): HTMLElement {
  const have = new Set(rows.map((r) => r.hangul));
  return h("div", { class: "sinsal-famous" },
    h("p", {}, h("b", {}, "많이 알려진 신살 10가지, 내게는?")),
    h("div", { class: "sinsal-famous-grid" }, ...FAMOUS.map(([name, tone]) => {
      const on = have.has(name);
      return h("span", { class: `sinsal-tag ${on ? tone : "none"}` }, name, h("small", {}, on ? "✓ 있어요" : "없음"));
    })),
    h("p", { class: "note" }, "없다고 부족한 것이 아니에요. 사람마다 가진 이름이 다를 뿐이에요."));
}

/** 올해·이번 달에 들어오는 글자와 연결 */
function nowBlock(c: Chart): HTMLElement {
  const part = (p: { label: string; items: SinsalNow[] }) => h("div", { class: "sinsal-now-part" },
    h("p", {}, h("b", {}, `${p.label}`)),
    ...(p.items.length ? p.items.map((i) => h("details", { class: `sinsal-item ${i.tone}` },
      h("summary", {}, h("span", { class: `sinsal-chip ${i.tone}` }, TONE[i.tone].short), h("b", {}, ` ${i.hangul}`), h("span", { class: "sinsal-nick" }, ` · ${i.nick}`)),
      h("p", {}, i.line),
      i.natal ? h("p", { class: "note" }, "내 사주에도 이미 있는 신살이라 이 시기에 더 짙게 느껴질 수 있어요.") : null,
      h("p", {}, h("b", {}, "이렇게 쓰면 좋아요 "), i.tip)))
      : [h("p", { class: "note" }, "이 시기에 새로 들어오는 신살은 없어요.")]));
  return h("div", { class: "sinsal-now" },
    h("p", {}, h("b", {}, "올해와 이번 달에는?")),
    h("p", { class: "note" }, "해마다·달마다 바뀌는 글자가 내 신살 글자와 만나면 그 기운이 잠깐 들어온다고 봐요. 지나가는 흐름이라 걱정보다 참고로만 보세요."),
    part(c.sinsal_now.year), part(c.sinsal_now.month));
}

function item(r: SinsalRow): HTMLElement {
  return h("details", { class: `sinsal-item ${r.tone}` },
    h("summary", {},
      h("span", { class: `sinsal-chip ${r.tone}` }, TONE[r.tone].short),
      h("b", {}, ` ${r.hangul}`),
      h("span", { class: "sinsal-nick" }, ` · ${r.nick}`)),
    h("p", {}, h("b", {}, "어떤 뜻이에요? "), `${r.hanja} · ${r.desc}`),
    h("div", { class: "sinsal-why" },
      h("p", {}, h("b", {}, "왜 내게 해당되나요?")),
      ...r.why.map((line) => h("p", {}, line))),
    h("p", {}, h("b", {}, "이렇게 쓰면 좋아요 "), r.tip));
}

/** 글자끼리의 관계(합·충·형·파·해): 어느 글자끼리 그런지와 그렇게 보는 이유 */
const REL_TONE: Record<RelationRow["tone"], string> = { help: "어울림", both: "변화", care: "살핌" };
export function relationCard(c: Chart): HTMLElement {
  const rows = c.relations;
  const intro = h("p", {}, "합·충·형·파·해는 사주의 글자끼리 서로 어떻게 만나는지를 보는 옛 방식이에요. 끌려서 어울리면 ‘합’, 마주 보며 부딪히면 ‘충’처럼 이름을 붙여요. 좋고 나쁨이 아니라 서로 주고받는 기운의 모양이에요.");
  if (!rows.length) return card("글자끼리의 관계 (합·충)", intro, h("p", {}, "내 사주에는 눈에 띄는 합이나 충이 없어요. 글자들이 각자 조용히 자리를 지키는 모양이에요."));
  return card("글자끼리의 관계 (합·충)", intro,
    h("p", {}, h("b", {}, `내 사주에서 ${rows.length}가지를 찾았어요.`)),
    ...rows.map((r) => h("details", { class: `sinsal-item ${r.tone}` },
      h("summary", {}, h("span", { class: `sinsal-chip ${r.tone}` }, REL_TONE[r.tone]), h("b", {}, ` ${r.kind}`), h("span", { class: "sinsal-nick" }, ` · ${r.nick}`)),
      h("p", {}, h("b", {}, "어느 글자끼리? "), r.where),
      h("p", {}, r.meaning),
      h("div", { class: "sinsal-why" }, h("p", {}, h("b", {}, "왜 그렇게 보나요?")), ...r.why.map((line) => h("p", {}, line))),
      h("p", {}, h("b", {}, "이렇게 쓰면 좋아요 "), r.tip))),
    h("p", { class: "note" }, "글자가 같은 자리에서 여러 번 만나면 한 가지 관계로 묶이지 않고 각각 따로 나올 수 있어요. 시간을 모르면 시주 글자는 빠져요."));
}

/** 내게 없는 것까지 모든 신살 이름을 뜻과 함께 */
function dictionary(c: Chart): HTMLElement {
  return h("details", { class: "sinsal-dict" },
    h("summary", {}, "신살 이름 전체 보기 (28가지)"),
    ...c.sinsal_dict.map((d) => h("p", {}, h("span", { class: `sinsal-chip ${d.tone}` }, TONE[d.tone].short), h("b", {}, ` ${d.hangul}(${d.hanja})`), ` · ${d.nick}. ${d.desc}`)));
}

export function sinsalCard(c: Chart): HTMLElement {
  const rows = c.sinsal;
  const count = (t: SinsalRow["tone"]) => rows.filter((r) => r.tone === t).length;
  const intro = h("p", {}, "신살은 옛 사주에서 특정한 글자 조합에 붙여 온 ‘별명’이에요. 태어난 해·달·날·시의 글자를 정해진 표와 맞춰 보고, 맞으면 ‘해당된다’고 해요. 좋고 나쁨을 정하는 점수가 아니라 타고난 성향을 보는 참고예요.");
  const missing = c.sinsal_unchecked.length
    ? h("p", { class: "note" }, `태어난 시간을 몰라 ${c.sinsal_unchecked.join("·")}은 확인하지 못했어요. 시간을 알면 더 나올 수 있어요.`)
    : null;
  if (!rows.length) {
    return card("신살 (옛 이름으로 본 특징)", intro,
      h("p", {}, "내 사주에서는 눈에 띄는 신살이 나오지 않았어요. 없다고 부족한 것이 아니라, 옛 이름이 붙을 만한 특별한 글자 짝이 없다는 뜻이에요."),
      famousTable(rows), nowBlock(c), dictionary(c), missing);
  }
  const groups = ORDER.filter((t) => count(t) > 0).map((t) =>
    h("div", { class: "sinsal-group" },
      h("h3", {}, `${TONE[t].title} ${count(t)}개`),
      h("p", { class: "note" }, TONE[t].lead),
      ...rows.filter((r) => r.tone === t).map(item)));
  return card("신살 (옛 이름으로 본 특징)", intro,
    h("p", {}, h("b", {}, `내 사주에서 ${rows.length}개를 찾았어요. `),
      `도움 쪽 ${count("help")}개 · 힘과 주의가 함께 ${count("both")}개 · 살펴 두면 좋은 쪽 ${count("care")}개`),
    whereTable(c, rows), ...groups, famousTable(rows), nowBlock(c), dictionary(c), missing,
    h("p", { class: "note" }, "이름이 무섭게 들려도 겁먹을 필요는 없어요. 같은 이름이라도 사람마다 쓰임이 달라서, 하나씩 눌러 ‘왜 해당되는지’와 ‘잘 쓰는 법’을 확인해 보세요."));
}
