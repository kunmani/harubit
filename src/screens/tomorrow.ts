/** 「내일 미리 보기」 — 내일의 한 줄, 해 볼 일·조심할 일, 챙길 것. */
import type { DayRow } from "../chart";
import { call } from "../engine";
import { band, monthDay } from "../facts";
import { scoreRing } from "../graphics";
import { headline } from "../headline";
import { holidayName } from "../holidays";
import { luckyOf } from "../lucky";
import { state, type Anniversary } from "../store";
import { softLevel } from "../text";
import { h, sheet, talkButtons } from "../ui";
import type { Lunar } from "./today-detail";

/** 저녁 6시부터는 내일 이야기를 첫 화면에 크게 올린다. */
export const EVENING = 18;

export async function openTomorrow(who: string, day: DayRow, moon: Lunar, yong: string): Promise<void> {
  const say = headline(day.shipsin, day.score, day.date);
  // 가족 생신·제사를 못 가져와도 나머지는 보여 준다.
  const family = await call<(Anniversary & { dday: number })[]>("anniversaries", { items: state.anniversaries, today: day.date })
    .then((rows) => rows.filter((r) => r.dday === 0).map((r) => r.title))
    .catch(() => [] as string[]);
  const lucky = luckyOf(yong);
  const special = [...new Set([holidayName(day.date, moon.lunar_name), moon.lunar_name, moon.term].filter((n): n is string => !!n))];
  const ready = [
    ...family.map((title) => `내일은 ${title} 날이에요.`),
    ...(special.length ? [`내일은 ${special.join("·")}이에요.`] : []),
    ...(moon.sonless ? ["손 없는 날이에요. 이사나 집수리에 많이 고르는 날이에요."] : []),
    ...(lucky ? [`힘이 되는 색은 ${lucky.color}이에요. 옷이나 소품에 하나 챙겨 보세요.`] : []),
  ];
  const date = `${monthDay(day.date)} (${day.weekday})`;
  const words = () => `${who}님의 내일 ${date}. ${say.title}. ${day.score}점, ${softLevel(day.score)}. 해 보세요. ${say.todo}. 조심하세요. ${say.avoid}. ${ready.join(" ")}`;
  sheet("내일 미리 보기",
    h("div", { class: `total-hero ${band(day.score)}` },
      scoreRing(day.score, true),
      h("div", {}, h("small", {}, date), h("b", {}, softLevel(day.score)), h("p", {}, say.title))),
    h("section", { class: "total-part" }, h("h3", {}, "해 보세요"), h("p", {}, say.todo)),
    h("section", { class: "total-part" }, h("h3", {}, "조심하세요"), h("p", {}, say.avoid)),
    ready.length ? h("section", { class: "total-part" }, h("h3", {}, "챙길 것"), ...ready.map((line) => h("p", {}, line))) : null,
    talkButtons(words));
}
