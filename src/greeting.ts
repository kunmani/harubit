/** 오늘의 덕담 — 절기·명절, 계절, 그날의 기운을 엮은 두세 문장. 날씨는 가져오지 않는다. */
import type { ElementKey } from "./character";

export type Season = { kind: string; name: string; date: string; dday: number };

/** 그날 천간의 오행. py/extras.py의 ganji_of와 같은 날 세기(갑자일=0)를 쓴다. */
export function dayElement(date: string): ElementKey {
  const days = Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000) + 2440588;
  return "목목화화토토금금수수"[((days + 49) % 60) % 10] as ElementKey;
}

const SEASON_LINES: string[][] = [
  // 봄
  ["창밖에 새순이 올라오는 때예요.", "볕이 한결 부드러워진 봄날이에요.", "꽃 소식이 들려오는 요즘이에요.", "바람 끝이 순해진 봄이에요."],
  // 여름
  ["해가 길고 더운 때예요.", "매미 소리가 어울리는 여름날이에요.", "한낮 볕이 뜨거운 요즘이에요.", "시원한 그늘이 반가운 때예요."],
  // 가을
  ["하늘이 높아지는 가을이에요.", "아침저녁으로 선선한 바람이 불어요.", "들판이 익어 가는 때예요.", "낙엽 밟는 소리가 좋은 요즘이에요."],
  // 겨울
  ["아침 공기가 제법 차가운 겨울이에요.", "따뜻한 아랫목이 생각나는 때예요.", "해가 짧아진 겨울날이에요.", "옷깃을 여미게 되는 요즘이에요."],
];

const ELEMENT_WORD: Record<ElementKey, string> = { 목: "푸른 나무", 화: "따뜻한 불", 토: "넉넉한 흙", 금: "단단한 쇠", 수: "맑은 물" };

const WISHES: Record<ElementKey, string[]> = {
  목: [
    "기지개 한 번 크게 켜고 하루를 열어 보세요.",
    "화분이나 창밖 나무를 잠깐 바라보며 쉬어 가세요.",
    "미뤄 둔 작은 일 하나를 새로 시작해 보세요.",
    "반가운 사람에게 먼저 안부를 건네 보세요.",
    "가벼운 걸음으로 동네 한 바퀴 어떠세요.",
    "새로 알게 된 것 하나를 가족에게 들려주세요.",
  ],
  화: [
    "따뜻한 말 한마디가 멀리까지 닿을 거예요.",
    "좋아하는 노래 한 곡 틀어 놓고 시작해 보세요.",
    "웃을 일을 하나 찾아 마음껏 웃어 보세요.",
    "고마웠던 일을 말로 꺼내 보면 좋겠어요.",
    "환한 옷이나 소품 하나로 기분을 내 보세요.",
    "서두르는 마음만 살짝 내려놓으면 더 좋아요.",
  ],
  토: [
    "끼니 거르지 말고 든든하게 챙겨 드세요.",
    "정리 한 곳만 해 두어도 마음이 가벼워져요.",
    "약속한 일 하나를 차분히 지켜 보세요.",
    "가까운 사람 이야기를 끝까지 들어 주세요.",
    "오늘 할 일은 셋만 고르셔도 충분해요.",
    "익숙한 자리에서 편안하게 보내셔도 좋아요.",
  ],
  금: [
    "할까 말까 하던 일은 오늘 하나만 정해 보세요.",
    "안 쓰는 물건 하나를 비워 보면 개운할 거예요.",
    "돈 쓸 일은 한 번 더 살피면 든든해요.",
    "말끝을 부드럽게 하면 뜻이 더 잘 전해져요.",
    "손에 익은 일을 깔끔하게 마무리해 보세요.",
    "거울 보고 잘하고 있다고 한마디 해 주세요.",
  ],
  수: [
    "따뜻한 차 한 잔으로 천천히 시작해 보세요.",
    "물 한 컵 먼저 드시고 하루를 열어 보세요.",
    "생각이 많을 땐 적어 두면 한결 편해져요.",
    "급할 것 없어요. 흐르는 대로 두어도 괜찮아요.",
    "오래 못 본 얼굴을 떠올려 연락해 보세요.",
    "저녁엔 일찍 쉬며 마음을 가라앉혀 보세요.",
  ],
};

const COUNT_WORD = ["", "하루", "이틀", "사흘"];

/** 받침에 맞춰 「이에요/예요」를 붙인다. */
const ieyo = (word: string) => `${word}${(word.charCodeAt(word.length - 1) - 0xac00) % 28 ? "이에요" : "예요"}`;

export function greeting(name: string, today: string, seasons: Season[], needed: string): string[] {
  const [, month] = today.split("-").map(Number);
  const day = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000);
  const now = seasons.find((s) => s.dday === 0);
  const soon = seasons.filter((s) => s.dday > 0 && s.dday <= 3).sort((a, b) => a.dday - b.dday)[0];
  const lines = SEASON_LINES[Math.floor(((month + 9) % 12) / 3)];
  const when = now ? `오늘은 ${ieyo(now.name)}.`
    : soon ? `${soon.name}까지 ${COUNT_WORD[soon.dday]} 남았어요.`
      : lines[day % lines.length];
  const element = dayElement(today);
  const energy = element === needed
    ? `${name}님께 힘이 되는 ${ELEMENT_WORD[element]} 기운이 들어오는 날이에요.`
    : `오늘은 ${ELEMENT_WORD[element]} 기운이 드는 날이에요.`;
  // 같은 기운은 열흘마다 이틀씩 오므로, 여섯 문장이 한 달에 한 번씩 돌아간다.
  const wish = WISHES[element][(Math.floor(day / 10) * 2 + (day % 2)) % WISHES[element].length];
  return [`${name}님, ${when}`, energy, wish];
}
