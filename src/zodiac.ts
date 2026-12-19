import { h } from "./ui";

export const ZODIAC_ANIMALS = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"] as const;
const ZODIAC_PICTURES = ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "sheep", "monkey", "rooster", "dog", "pig"];

export function zodiacPicture(animal: string, className = ""): HTMLImageElement {
  const index = ZODIAC_ANIMALS.findIndex((item) => item === animal);
  if (index < 0) throw new Error(`알 수 없는 띠예요: ${animal}`);
  return h("img", { class: `zodiac-picture ${className}`, src: new URL(`./zodiac/${ZODIAC_PICTURES[index]}.svg`, document.baseURI).href, alt: "" });
}

const BRANCHES = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"] as const;
const STEMS = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"] as const;

type ZodiacAnimal = typeof ZODIAC_ANIMALS[number];
type ZodiacInfo = { animal: ZodiacAnimal; symbol: string; origin: string; trait: string; friends: string };
export const ZODIAC_INFO: ZodiacInfo[] = [
  { animal: "쥐", symbol: "새로 길을 찾아 알리는 시작", origin: "열두 동물이 달리기를 했을 때 쥐가 소의 등에 올라탔다가 먼저 도착했다는 이야기가 전해져요. 전승마다 내용은 다르지만, 작은 몸으로 지혜를 썼다는 장면이 오래 사랑받았어요.", trait: "살피고 준비하며 기회를 찾는 성향의 상징으로 읽어요.", friends: "용띠·원숭이띠와 삼합, 소띠와 육합" },
  { animal: "소", symbol: "묵묵함과 꾸준함", origin: "열두 동물 경주 이야기에서 소는 부지런히 길을 나선 동물로 등장해요. 농사와 살림을 함께한 소의 모습은 느려도 꾸준히 나아가는 마음으로 이어졌어요.", trait: "맡은 일을 끝내고 기반을 튼튼히 하는 성향으로 봐요.", friends: "뱀띠·닭띠와 삼합, 쥐띠와 육합" },
  { animal: "호랑이", symbol: "용기와 변화", origin: "옛이야기 속 호랑이는 무섭기도 하고, 곶감을 두려워하는 모습처럼 익살스럽게 나오기도 해요. 집을 지키고 나쁜 기운을 물리치는 그림에도 자주 등장했어요.", trait: "앞장서고 새로운 판을 여는 성향의 상징으로 읽어요.", friends: "말띠·개띠와 삼합, 돼지띠와 육합" },
  { animal: "토끼", symbol: "세심함과 밝은 관계", origin: "달에 토끼가 살며 절구질을 한다는 이야기가 전해져요. 우리 옛이야기에서는 꾀를 내어 위기를 벗어나는 토끼의 모습도 만날 수 있어요.", trait: "분위기를 살피고 조화롭게 관계를 잇는 성향으로 봐요.", friends: "돼지띠·양띠와 삼합, 개띠와 육합" },
  { animal: "용", symbol: "크게 펼치는 기운", origin: "옛사람들은 용이 비를 내리고 물을 다스린다고 상상했어요. 농사에 비가 중요했던 만큼 용은 풍요와 새로운 변화에 대한 바람을 담은 존재였어요.", trait: "목표를 키우고 분위기를 바꾸려는 힘으로 읽어요.", friends: "쥐띠·원숭이띠와 삼합, 닭띠와 육합" },
  { animal: "뱀", symbol: "가늠하고 감추는 지혜", origin: "뱀이 묵은 껍질을 벗고 자라는 모습은 새로워짐을 떠올리게 해요. 전해지는 이야기에서는 뱀을 지혜롭고 신비로운 존재로 그리기도 했어요.", trait: "안팎을 살피고 중요한 때를 고르는 성향의 상징이에요.", friends: "닭띠·소띠와 삼합, 원숭이띠와 육합" },
  { animal: "말", symbol: "움직임과 자유", origin: "말은 먼 길을 오가며 사람과 소식을 이어 주었어요. 옛 그림과 이야기에는 힘차게 달리는 말에 자유와 앞날을 향한 바람을 담곤 했어요.", trait: "현장을 움직이고 자유롭게 길을 찾는 성향으로 봐요.", friends: "호랑이띠·개띠와 삼합, 양띠와 육합" },
  { animal: "양", symbol: "다정함과 함께하는 마음", origin: "양은 무리를 지어 살아가는 부드러운 동물로 이야기와 그림에 등장해요. 사람들은 그 모습에서 평온함과 함께 어울리는 마음을 떠올렸어요.", trait: "관계를 보듬고 편안한 분위기를 만드는 성향이에요.", friends: "돼지띠·토끼띠와 삼합, 말띠와 육합" },
  { animal: "원숭이", symbol: "재치와 길 찾기", origin: "옛이야기 속 원숭이는 재빠르고 재치 있게 어려움을 풀어 가는 모습으로 자주 그려져요. 낯선 상황에서도 새로운 길을 찾아보자는 뜻을 떠올리게 해요.", trait: "낯선 문제를 재치 있게 풀어 가는 성향으로 봐요.", friends: "쥐띠·용띠와 삼합, 뱀띠와 육합" },
  { animal: "닭", symbol: "밝혀 알리고 정돈하기", origin: "닭이 새벽을 알리면 사람들은 하루를 시작할 채비를 했어요. 옛 그림에서는 어둠을 물리치고 밝은 아침을 맞는 상징으로도 닭을 그렸어요.", trait: "흐린 부분을 바로잡고 약속을 지키려는 성향이에요.", friends: "소띠·뱀띠와 삼합, 용띠와 육합" },
  { animal: "개", symbol: "지킴과 믿음", origin: "개는 오래전부터 사람 곁에서 집을 지키고 함께 지냈어요. 옛이야기에는 주인을 아끼고 위험을 알리는 개가 등장해 믿음과 우정을 전해요.", trait: "가까운 사람을 챙기고 책임을 지는 성향으로 읽어요.", friends: "호랑이띠·말띠와 삼합, 토끼띠와 육합" },
  { animal: "돼지", symbol: "풍요와 나누는 마음", origin: "돼지는 넉넉한 살림과 먹거리를 떠올리게 하는 동물이었어요. 복을 바라는 그림이나 꿈 이야기에도 등장하며 풍요와 나눔을 상징해요.", trait: "소중한 것을 채우고 남과 편안히 나누는 성향으로 봐요.", friends: "토끼띠·양띠와 삼합, 호랑이띠와 육합" },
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

/** 그해의 색(푸른·붉은·노란·하얀·검은)에 맞춘 바탕 색 */
export const YEAR_TONE: Record<string, string> = { 푸른: "#2f9f7a", 붉은: "#e5484d", 노란: "#d9a000", 하얀: "#8b95a8", 검은: "#3f5a8f" };
export function yearTone(year: number): string { return YEAR_TONE[yearLore(year).color]; }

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
  const banner = h("section", { class: "year-lore" },
    zodiacPicture(lore.animal),
    h("div", {},
      h("span", { class: "year-lore-label" }, `${year}년의 해`),
      h("strong", {}, `${lore.color} ${lore.animal}의 해 · ${lore.ganji}`),
      h("p", {}, lore.meaning),
      h("small", {}, "띠의 해는 입춘 무렵부터 바뀌어요.")));
  banner.style.setProperty("--tone", yearTone(year));
  return banner;
}
