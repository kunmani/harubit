/** 재미 탭 — 타로, 궁합, 띠·삼재, 꿈해몽. */
import { birthOf } from "../chart";
import { call } from "../engine";
import { scoreRing } from "../graphics";
import { sendMatchCard } from "../card-image";
import { icon, withIcon, type IconName } from "../icons";
import { dreamView } from "./dream";
import { activeProfile, localDate, state } from "../store";
import { button, card, choices, field, h, select, shareButton, speakButton, stopSpeaking, toast } from "../ui";
import { renderTarot } from "./tarot";

type Tab = "tarot" | "match" | "zodiac" | "dream";
let tab: Tab = "tarot";
const MENU: [Tab, IconName, string][] = [["tarot", "tarot", "타로"], ["match", "match", "궁합"], ["zodiac", "zodiac", "띠·삼재"], ["dream", "dream", "꿈해몽"]];

const actions = (text: () => string) =>
  h("div", { class: "actions" }, speakButton(text), shareButton(text));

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
  const run = button("궁합 보기", async () => {
    if (a === b) return toast("서로 다른 두 분을 골라 주세요.");
    const [one, two] = [a, b].map((id) => state.profiles.find((p) => p.id === id)!);
    try {
      const r = await call<{ score: number; reasons: string[]; sections: { title: string; text: string }[] }>("match", { a: birthOf(one), b: birthOf(two) });
      const level = r.score >= 80 ? "찰떡궁합" : r.score >= 68 ? "잘 어울려요" : "맞춰 가는 사이";
      const text = () => `${one.name}님과 ${two.name}님의 궁합: ${r.score}점, ${level}.\n${r.reasons.join("\n")}\n${r.sections.map((x) => `${x.title}. ${x.text}`).join("\n")}`;
      result.replaceChildren(
        h("section", { class: "hero" }, scoreRing(r.score),
          h("div", {}, h("p", { class: "hero-title" }, `${one.name} ♥ ${two.name}`), h("p", { class: "hero-level" }, level))),
        actions(text),
        withIcon(button("궁합 결과 그림으로 보내기", () => void sendMatchCard({ names: [one.name, two.name], score: r.score, level, reasons: [...r.reasons, ...r.sections.map((x) => x.text)] }), "btn big"), "spark"),
        card("두 분의 사이", ...r.reasons.map((x) => h("p", {}, x))),
        ...r.sections.map((x) => card(x.title, h("p", {}, x.text))),
        h("p", { class: "note" }, "일주·띠·다섯 기운을 견준 이 앱의 간단한 재미용 점수입니다."));
    } catch (error) {
      toast((error as Error).message);
    }
  }, "btn big");
  return [card("누구와 누구의 궁합일까요?",
    field("첫 번째", select(options, a, (v) => { a = v; result.replaceChildren(); })),
    field("두 번째", select(options, b, (v) => { b = v; result.replaceChildren(); })),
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
  const rows = await Promise.all([now, now + 1].map((year) => call<Zodiac>("zodiac", { birth: birthOf(profile), year })));
  const lines = rows.map((r) => ({
    title: `${r.year}년 ${r.year_animal}의 해${r.year === now ? " (지금)" : ""}`,
    flow: r.relation ? RELATION[r.relation] : "무난하게 내 흐름을 지키기 좋아요.",
    samjae: r.samjae ? `${r.samjae}에 해당해요. ${SAMJAE[r.samjae]}` : `삼재가 아니에요. 다음 삼재는 ${r.next_samjae}년부터예요. 평소처럼 생활하고, 중요한 일은 사실을 확인해 천천히 진행하세요.`,
  }));
  const text = () => [`${profile.name}님은 ${rows[0].animal}띠.`, ...lines.map((l) => `${l.title}. ${l.flow} ${l.samjae}`)].join("\n");
  return [
    h("section", { class: "hero" }, h("p", { class: "hero-title" }, `${profile.name}님은`), h("p", { class: "hero-level" }, `${rows[0].animal}띠`)),
    actions(text),
    ...(beforeSpring ? [h("p", { class: "note" }, `띠의 해는 입춘(2월 4일 무렵)에 바뀌어요. 아직은 ${now}년 ${rows[0].year_animal}의 해예요.`)] : []),
    ...lines.map((l) => card(l.title, h("p", {}, l.flow), h("p", {}, l.samjae))),
    h("p", { class: "note" }, "띠는 사주 방식(입춘 기준)으로 정합니다. 삼재는 민속 풍습이며 참고로만 보세요."),
  ];
}

export async function renderFun(): Promise<HTMLElement[]> {
  const content = h("div", { class: "fun-content" });
  let turn = 0;
  const draw = async () => {
    const mine = ++turn;
    try {
      const nodes = tab === "tarot" ? await renderTarot() : tab === "match" ? matchView() : tab === "zodiac" ? await zodiacView() : dreamView();
      if (mine === turn) content.replaceChildren(...nodes);
    } catch (error) {
      if (mine === turn) content.replaceChildren(h("p", { class: "error" }, (error as Error).message));
    }
  };
  await draw();
  const picker = choices<Tab>("재미 메뉴", MENU.map(([v, , label]): [Tab, string] => [v, label]), tab, (v) => {
    tab = v;
    stopSpeaking();
    content.replaceChildren(h("p", { class: "loading" }, "잠시만 기다려 주세요…"));
    void draw();
  });
  picker.querySelectorAll("button").forEach((b, i) => {
    b.prepend(icon(MENU[i][1]));
  });
  return [picker, content];
}
