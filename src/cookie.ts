/** 오늘의 포춘쿠키 — 사람마다 하루 한 번 열어 보는 한마디. 점수와 상관없는 재미다. */
import { sendCookieCard } from "./card-image";
import { withIcon } from "./icons";
import { localDate, save, state, type Profile } from "./store";
import { button, card, h } from "./ui";

export const LINES = [
  "오늘 먼저 건넨 인사가 좋은 소식으로 돌아와요.", "미뤄 둔 전화 한 통이 하루를 따뜻하게 해요.",
  "서두르지 않아도 제때 도착해요.", "오늘의 작은 친절은 오래 기억돼요.",
  "잃어버린 줄 알았던 것이 가까이에 있어요.", "맛있는 한 끼가 걱정 하나를 덜어 줘요.",
  "웃을 일이 생각보다 가까이에 있어요.", "한 번 더 들어 주면 마음이 열려요.",
  "오늘은 나에게도 수고했다고 말해 주세요.", "창문을 열면 좋은 기운이 들어와요.",
  "오래된 사진 속에 반가운 이야기가 있어요.", "천천히 걷는 길에서 좋은 것을 발견해요.",
  "고맙다는 한마디가 큰 선물이 돼요.", "버리려던 고민은 오늘 버려도 괜찮아요.",
  "기다리던 일이 조금씩 가까워지고 있어요.", "따뜻한 차 한 잔에 답이 떠올라요.",
  "당신이 잘 지내는 것만으로 기쁜 사람이 있어요.", "작게 시작한 일이 든든한 습관이 돼요.",
  "오늘 들은 칭찬은 사양하지 말고 받으세요.", "뜻밖의 사람에게서 좋은 말을 들어요.",
  "정리한 서랍만큼 마음도 가벼워져요.", "한 걸음 물러서면 더 잘 보여요.",
  "좋아하는 노래가 기분을 바꿔 줘요.", "지금 떠오른 그 사람에게 안부를 전해 보세요.",
  "무리하지 않은 하루가 내일의 힘이 돼요.", "햇볕을 쬐면 마음에도 볕이 들어요.",
  "실수해도 괜찮아요. 웃고 넘길 수 있어요.", "나눠 먹으면 복도 함께 늘어나요.",
  "오래 해 온 일이 드디어 빛을 봐요.", "솔직한 말 한마디가 오해를 풀어요.",
  "오늘 심은 마음은 봄에 꽃이 돼요.", "가까운 곳에서 작은 행운을 만나요.",
  "편안한 잠이 가장 좋은 보약이에요.", "당신의 경험이 누군가에게 길이 돼요.",
  "새로운 길로 한 번 돌아가 보세요.", "걱정한 것보다 일이 쉽게 풀려요.",
  "함께 웃은 시간이 가장 큰 재산이에요.", "오늘은 좋은 쪽으로 생각해도 되는 날이에요.",
  "기분 좋은 소식이 오고 있어요.", "당신은 이미 잘하고 있어요.",
];

/** 같은 사람은 같은 날 같은 말, 날이 바뀌면 다음 말 */
export function cookieLine(id: string, date: string): string {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  const person = [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return LINES[(day + person) % LINES.length];
}

export function cookieCard(profile: Profile): HTMLElement {
  const today = localDate();
  const line = cookieLine(profile.id, today);
  const body = h("div", { class: "cookie" });
  body.setAttribute("aria-live", "polite");
  const opened = (fresh: boolean) => body.replaceChildren(
    h("p", { class: `cookie-line${fresh ? " fresh" : ""}` }, line),
    withIcon(button("이 한마디 보내기", () => void sendCookieCard({ name: profile.name, line }), "btn big secondary"), "share"),
    h("p", { class: "note" }, "내일 새 쿠키가 도착해요."));
  if (state.cookies[profile.id] === today) opened(false);
  else {
    const open = button("", () => {
      state.cookies[profile.id] = today;
      save();
      opened(true);
    }, "cookie-button");
    const picture = h("span", { class: "cookie-picture" }, "🥠");
    picture.setAttribute("aria-hidden", "true");
    open.append(picture, h("b", {}, "톡 눌러 열어 보세요"));
    body.append(open);
  }
  return card("오늘의 포춘쿠키", body);
}
