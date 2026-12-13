import { h } from "./ui";

export const ZODIAC_ANIMALS = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"] as const;
const BRANCHES = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"] as const;
const STEMS = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"] as const;

type ZodiacInfo = { animal: string; symbol: string; origin: string; trait: string; friends: string };
export const ZODIAC_INFO: ZodiacInfo[] = [
  { animal: "쥐", symbol: "새로 길을 찾아 알리는 시작", origin: "열두 동물 이야기에 빠르게 달려가 첫 자리를 지켰다는 전승으로 알려져 있어요.", trait: "살피고 준비하며 기회를 찾는 성향의 상징으로 읽습니다.", friends: "용띠·원숭이띠와 삼합, 소띠와 육합" },
  { animal: "소", symbol: "묵묵함과 꾸준함", origin: "밭일과 살아가는 힘을 맡은 짐승으로 오래 나타나, 성실함의 상징이 됐어요.", trait: "맡은 일을 끝내고 기반을 튼튼히 하는 성향으로 봅니다.", friends: "뱀띠·닭띠와 삼합, 쥐띠와 육합" },
  { animal: "호랑이", symbol: "용기와 변화", origin: "산과 숲을 지키는 동물로 여겨져 위험을 물리치는 힘의 상징이 됐어요.", trait: "앞장서고 새로운 판을 여는 성향의 상징으로 읽습니다.", friends: "말띠·개띠와 삼합, 돼지띠와 육합" },
  { animal: "토끼", symbol: "세심함과 밝은 관계", origin: "밤하늘과 달의 이미지와 함께 언급되며 섬세함과 평온함을 나타내요.", trait: "분위기를 살피고 조화롭게 관계를 잇는 성향으로 봅니다.", friends: "돼지띠·양띠와 삼합, 개띠와 육합" },
  { animal: "용", symbol: "크게 펼치는 기운", origin: "비와 농사, 왕을 둘러싼 상상 속 동물로 성장과 변화를 상징했어요.", trait: "목표를 키우고 분위기를 바꾸려는 힘으로 읽습니다.", friends: "쥐띠·원숭이띠와 삼합, 닭띠와 육합" },
  { animal: "뱀", symbol: "가늠하고 감추는 지혜", origin: "껍질을 벗는 모습에서 새로워짐과 오래 쌓인 지혜가 연결됐어요.", trait: "안팎을 살피고 중요한 때를 고르는 성향의 상징입니다.", friends: "닭띠·소띠와 삼합, 원숭이띠와 육합" },
  { animal: "말", symbol: "움직임과 자유", origin: "사람과 물자를 나르는 동물로 빠른 소식과 활기찬 움직임을 상징했어요.", trait: "현장을 움직이고 자유롭게 길을 찾는 성향으로 봅니다.", friends: "호랑이띠·개띠와 삼합, 양띠와 육합" },
  { animal: "양", symbol: "다정함과 함께하는 마음", origin: "무리를 이루는 모습과 부드러운 기운에서 평화와 배려의 상징으로 읽혀요.", trait: "관계를 보듬고 편안한 분위기를 만드는 성향입니다.", friends: "돼지띠·토끼띠와 삼합, 말띠와 육합" },
  { animal: "원숭이", symbol: "재치와 길 찾기", origin: "재빠르고 궁리 깊은 동물로 여겨져 영리함과 변화의 상징이 됐어요.", trait: "낯선 문제를 재치 있게 풀어 가는 성향으로 봅니다.", friends: "쥐띠·용띠와 삼합, 뱀띠와 육합" },
  { animal: "닭", symbol: "밝혀 알리고 정돈하기", origin: "아침을 알리는 울음에서 하루의 시작과 질서, 알림의 상징이 생겼어요.", trait: "흐린 부분을 바로잡고 약속을 지키려는 성향입니다.", friends: "소띠·뱀띠와 삼합, 용띠와 육합" },
  { animal: "개", symbol: "지킴과 믿음", origin: "집과 사람을 지키는 관계에서 신의와 보살핌의 상징으로 이어졌어요.", trait: "가까운 사람을 챙기고 책임을 지는 성향으로 읽습니다.", friends: "호랑이띠·말띠와 삼합, 토끼띠와 육합" },
  { animal: "돼지", symbol: "풍요와 나누는 마음", origin: "살림과 풍족함, 함께 먹고 나누는 마음에 오래 연결돼 왔어요.", trait: "소중한 것을 채우고 남과 편안히 나누는 성향으로 봅니다.", friends: "토끼띠·양띠와 삼합, 호랑이띠와 육합" },
];

const COLOR: Record<string, { color: string; meaning: string }> = {
  갑: { color: "푸른", meaning: "처음 싹이 트고 새 길을 여는 나무의 기운" },
  을: { color: "푸른", meaning: "유연하게 자라며 관계를 살피는 나무의 기운" },
  병: { color: "붉은", meaning: "밝게 드러내고 주변을 움직이는 불의 기운" },
  정: { color: "붉은", meaning: "따뜻하게 비추며 마음을 살피는 불의 기운" },
  무: { color: "노란", meaning: "중심을 잡고 책임을 품는 흙의 기운" },
  기: { color: "노란", meaning: "차분히 기르며 현실을 다듬는 흙의 기운" },
  경: { color: "하얀", meaning: "불필요한 것을 정리하고 결단하는 쇠의 기운" },
  신: { color: "하얀", meaning: "세밀하게 다듬고 본질을 가려내는 쇠의 기운" },
  임: { color: "검은", meaning: "넓게 흐르고 경험을 이어 주는 물의 기운" },
  계: { color: "검은", meaning: "작은 변화에 고르게 스며드는 물의 기운" },
};

export type YearLore = { year: number; color: string; animal: string; ganji: string; meaning: string; stem: string; branch: string };
export function yearLore(year: number): YearLore {
  const index = year - 4;
  const stem = STEMS[((index % 10) + 10) % 10];
  const branch = BRANCHES[((index % 12) + 12) % 12];
  const animal = ZODIAC_ANIMALS[BRANCHES.indexOf(branch)];
  const color = COLOR[stem];
  return { year, stem, branch, color: color.color, animal, ganji: `${stem}${branch}년`, meaning: color.meaning };
}

const SAMJAE_GROUPS = [
  { mine: [8, 0, 4], years: [2, 3, 4] },
  { mine: [5, 9, 1], years: [11, 0, 1] },
  { mine: [2, 6, 10], years: [8, 9, 10] },
  { mine: [11, 3, 7], years: [5, 6, 7] },
];
export const SAMJAE_LABELS = ["들삼재", "눌삼재", "날삼재"] as const;
export function samjaeOf(animal: string, year: number): { stage: number | null; start: number } {
  const mine = ZODIAC_ANIMALS.findIndex((item) => item === animal);
  const group = SAMJAE_GROUPS.find((item) => item.mine.includes(mine))!;
  const branch = ((year - 4) % 12 + 12) % 12;
  const stage = group.years.indexOf(branch);
  let start = year;
  while (stage >= 0 ? (((start - 4) % 12 + 12) % 12) !== group.years[0] : false) start--;
  if (stage < 0) while ((((start - 4) % 12 + 12) % 12) !== group.years[0]) start++;
  return { stage: stage < 0 ? null : stage, start };
}

export function yearBanner(year: number): HTMLElement {
  const lore = yearLore(year);
  return h("section", { class: "year-lore" },
    h("span", { class: "year-lore-label" }, `${year}년의 해`),
    h("strong", {}, `${lore.color} ${lore.animal}의 해 · ${lore.ganji}`),
    h("p", {}, lore.meaning),
    h("small", {}, "띠의 해는 입춘 무렵부터 바뀌어요."));
}
