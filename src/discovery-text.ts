/** 관상·손금 풀이 문장. 전통 관상·수상의 표현을 생활 말투로 옮긴 재미용이며 전문가 감수 전이다. */
import type { ElementKey } from "./character";
import type { FaceShape, HandShape } from "./vision";

export type Trait = { label: string; trait: string; text: string; part: string };
export type Reading = { title: string; element: ElementKey; traits: Trait[]; tip: string };
export type Levels = Record<string, number | boolean>;

type Option = [trait: string, text: string, vote: ElementKey | null];
type Part = { key: string; part: string; label: string; options: Option[] };

const FACE: Part[] = [
  { key: "shape", part: "shape", label: "얼굴형", options: [
    ["갸름한 편", "생각이 섬세하고 새로운 것을 배우는 데 마음이 열려 있다고 풀어요.", "목"],
    ["균형 잡힌 편", "이쪽저쪽을 고르게 살펴 치우치지 않는다고 풀어요.", "금"],
    ["둥근 편", "품이 넉넉해 사람들이 편하게 다가온다고 풀어요.", "토"],
  ] },
  { key: "eyes", part: "eyes", label: "눈매", options: [
    ["가늘고 긴 편", "속을 깊이 헤아리고 서두르지 않는 눈매라고 해요.", "수"],
    ["부드러운 편", "상대의 이야기를 차분히 들어 주는 눈매라고 해요.", null],
    ["크고 또렷한 편", "마음이 잘 드러나고 호기심이 많은 눈매라고 해요.", "화"],
  ] },
  { key: "gap", part: "eyes", label: "눈 사이", options: [
    ["가까운 편", "한 가지에 집중하는 힘이 좋다고 풀어요.", "목"],
    ["알맞은 편", "가까운 일과 먼 일을 함께 살필 줄 안다고 풀어요.", null],
    ["넓은 편", "마음이 느긋해 작은 일에 덜 흔들린다고 풀어요.", "토"],
  ] },
  { key: "nose", part: "nose", label: "코", options: [
    ["아담한 편", "생각이 들면 가볍게 먼저 해 보는 쪽이라고 해요.", "화"],
    ["알맞은 편", "살림과 약속을 무리 없이 챙기는 쪽이라고 해요.", null],
    ["긴 편", "원칙을 지키며 끝까지 책임지는 쪽이라고 해요.", "금"],
  ] },
  { key: "mouth", part: "mouth", label: "입", options: [
    ["아담한 편", "말을 아끼고 한마디를 골라서 하는 편이라고 풀어요.", "금"],
    ["알맞은 편", "할 말과 들을 말의 때를 잘 맞춘다고 풀어요.", null],
    ["시원한 편", "표현이 넉넉하고 사람을 모으는 힘이 있다고 풀어요.", "화"],
  ] },
  { key: "brow", part: "brow", label: "눈썹과 눈 사이", options: [
    ["가까운 편", "마음먹으면 곧바로 움직이는 추진력이 있다고 해요.", "수"],
    ["알맞은 편", "생각하고 움직이는 속도가 잘 맞는다고 해요.", null],
    ["넓은 편", "여유를 두고 결정해 실수가 적다고 해요.", "토"],
  ] },
];

const HAND: Part[] = [
  { key: "spread", part: "outline", label: "손 벌림", options: [
    ["모아 편 손", "조심스럽게 살핀 뒤 움직이는 편이라고 풀어요.", null],
    ["활짝 편 손", "새로운 사람과 일에 먼저 다가가는 편이라고 풀어요.", "목"],
  ] },
  { key: "finger", part: "outline", label: "손가락 길이", options: [
    ["짧은 편", "큰 그림을 먼저 보고 시원하게 정하는 손이라고 해요.", "화"],
    ["알맞은 편", "생각과 실행이 고르게 어울리는 손이라고 해요.", null],
    ["긴 편", "작은 부분까지 꼼꼼히 챙기는 손이라고 해요.", "수"],
  ] },
  { key: "palm", part: "outline", label: "손바닥 너비", options: [
    ["좁은 편", "감각이 섬세하고 분위기를 잘 읽는다고 풀어요.", "수"],
    ["알맞은 편", "맡은 일을 꾸준히 해내는 힘이 있다고 풀어요.", null],
    ["넓은 편", "몸으로 부딪쳐 해내는 든든한 힘이 있다고 풀어요.", "토"],
  ] },
  { key: "ring", part: "outline", label: "검지와 약지", options: [
    ["검지가 긴 편", "앞에서 이끌고 책임지는 것을 마다하지 않는다고 해요.", "금"],
    ["길이가 비슷한 편", "나서기와 받쳐 주기를 상황에 맞게 한다고 해요.", null],
    ["약지가 긴 편", "멋과 재미를 알고 손재주를 살리기 좋다고 해요.", "화"],
  ] },
];

/** 손금선은 앱이 읽지 않고, 본인이 손을 보며 고른다. */
export const PALM_LINES: { key: "heart" | "head" | "life"; label: string; where: string; options: [string, string][] }[] = [
  { key: "heart", label: "감정선", where: "새끼손가락 아래에서 검지 쪽으로 가는 맨 위의 가로선이에요.", options: [
    ["길게 이어져요", "정이 깊어 한번 맺은 사람을 오래 챙긴다고 풀어요."],
    ["짧게 끝나요", "감정에 휘둘리지 않고 담백하게 사람을 대한다고 풀어요."],
    ["끊기거나 갈라져요", "마음이 섬세해 상대의 기분 변화를 잘 알아챈다고 풀어요."],
  ] },
  { key: "head", label: "두뇌선", where: "엄지와 검지 사이에서 손바닥을 가로지르는 가운데 선이에요.", options: [
    ["곧게 뻗었어요", "따져 보고 정확하게 판단하는 편이라고 해요."],
    ["아래로 휘어요", "상상력이 좋고 남다른 생각을 잘 떠올린다고 해요."],
    ["끊기거나 갈라져요", "관심이 넓어 여러 가지를 두루 해 보는 편이라고 해요."],
  ] },
  { key: "life", label: "생명선", where: "엄지 두덩을 둥글게 감싸며 손목 쪽으로 내려가는 선이에요. 오래 사는 것과는 상관없어요.", options: [
    ["크고 둥글게 감싸요", "기운을 밖으로 넉넉히 쓰고 움직이기를 즐긴다고 풀어요."],
    ["엄지에 바짝 붙었어요", "힘을 아껴 익숙한 곳에서 알차게 지낸다고 풀어요."],
    ["끊기거나 갈라져요", "살면서 새 환경을 여러 번 맞아 잘 적응해 간다고 풀어요."],
  ] },
];

const STYLE: Record<ElementKey, { face: string; hand: string; color: string; tip: string }> = {
  목: { face: "새싹처럼 뻗어 나가는 인상", hand: "먼저 손 내밀어 시작하는 손", color: "연둣빛·초록", tip: "미뤄 둔 것 한 가지를 오늘 가볍게 시작해 보세요." },
  화: { face: "햇살처럼 환하게 밝히는 인상", hand: "흥을 돋우고 솜씨를 뽐내는 손", color: "살구색·다홍", tip: "고마운 사람에게 먼저 웃으며 말을 건네 보세요." },
  토: { face: "곁에 두면 마음 놓이는 든든한 인상", hand: "묵묵히 받쳐 주는 든든한 손", color: "베이지·황토", tip: "가까운 사람의 이야기를 끝까지 들어 주세요." },
  금: { face: "맑고 또렷하게 야무진 인상", hand: "맺고 끊음이 분명한 야무진 손", color: "흰색·은빛", tip: "서랍 한 칸처럼 작은 정리를 마무리해 보세요." },
  수: { face: "물결처럼 깊고 차분한 인상", hand: "섬세하게 살피고 다듬는 손", color: "남색·검정", tip: "잠깐 혼자만의 조용한 시간을 가져 보세요." },
};

const ORDER: ElementKey[] = ["목", "화", "토", "금", "수"];

/** 저장한 값이 빠졌거나 범위를 벗어나도 화면이 멈추지 않게 한다. */
export const at = (levels: Levels, key: string, size = 3): number => Math.max(0, Math.min(size - 1, Number(levels[key] ?? 1) || 0));

function compose(parts: Part[], levels: Levels, extra: ElementKey | null) {
  const votes = new Map<ElementKey, number>(ORDER.map((e) => [e, 0]));
  const add = (e: ElementKey | null, n: number) => e && votes.set(e, votes.get(e)! + n);
  const traits: Trait[] = parts.map((part, i) => {
    const [trait, text, vote] = part.options[at(levels, part.key, part.options.length)];
    // 첫 항목(얼굴형·손 벌림)은 동점일 때 앞서도록 조금 더 준다.
    add(vote, i === 0 ? 1.5 : 1);
    return { label: part.label, trait, text, part: part.part };
  });
  add(extra, 1);
  const element = [...ORDER].sort((a, b) => votes.get(b)! - votes.get(a)!)[0];
  return { element, traits };
}

const closing = (element: ElementKey) => `${STYLE[element].tip} 어울리는 색은 ${STYLE[element].color}이에요.`;

export function faceReading(face: FaceShape | Levels): Reading {
  const levels = face as Levels;
  const { element, traits } = compose(FACE, levels, levels.smile ? "화" : null);
  traits.push(levels.smile
    ? { label: "표정", trait: "웃는 표정", text: "웃음이 보여 좋은 인연을 부르는 얼굴이라고 해요.", part: "mouth" }
    : { label: "표정", trait: "차분한 표정", text: "입꼬리를 살짝 올리면 첫인상이 한결 부드러워져요.", part: "mouth" });
  return { element, traits, title: STYLE[element].face, tip: closing(element) };
}

export function handReading(hand: HandShape | Levels, picks: (number | null)[]): Reading {
  const { element, traits } = compose(HAND, hand as Levels, null);
  PALM_LINES.forEach((line, i) => {
    const pick = picks[i];
    if (pick !== null && pick !== undefined && line.options[pick])
      traits.push({ label: line.label, trait: line.options[pick][0], text: line.options[pick][1], part: line.key });
  });
  return { element, traits, title: STYLE[element].hand, tip: closing(element) };
}

/** 삼정: 얼굴을 위·가운데·아래로 나눠 초년·중년·말년을 본다. */
const THIRDS = [
  { key: "upper", name: "상정", where: "이마", stage: "초년", ages: "30세까지", texts: [
    "일찍부터 스스로 부딪치며 배우는 초년이라고 풀어요.",
    "배움과 보살핌을 고르게 받으며 자라는 초년이라고 풀어요.",
    "어른의 도움과 배울 복이 두터운 초년이라고 풀어요.",
  ] },
  { key: "middle", name: "중정", where: "눈썹에서 코끝", stage: "중년", ages: "31~50세", texts: [
    "남과 겨루기보다 실속을 챙기며 가는 중년이라고 풀어요.",
    "일과 살림의 균형을 잡아 가는 중년이라고 풀어요.",
    "앞장서서 이루고 이름을 알리기 좋은 중년이라고 풀어요.",
  ] },
  { key: "lower", name: "하정", where: "코 아래에서 턱", stage: "말년", ages: "51세부터", texts: [
    "늦게까지 몸을 움직이며 새 일을 찾는 말년이라고 풀어요.",
    "가족과 오순도순 지내는 편안한 말년이라고 풀어요.",
    "사람이 모이고 살림이 든든한 말년이라고 풀어요.",
  ] },
];

export const stageOfAge = (age: number) => (age <= 30 ? 0 : age <= 50 ? 1 : 2);

export function lifeStages(levels: Levels, age: number) {
  const now = stageOfAge(age);
  return THIRDS.map((t, i) => ({
    title: `${t.stage} (${t.ages})`,
    where: `${t.name} · ${t.where}`,
    when: i < now ? "지나온 때" : i === now ? "지금" : "앞으로",
    now: i === now,
    text: t.texts[at(levels, t.key)],
  }));
}

type Area = { label: string; key: string; texts: string[] };
const FACE_AREAS: Area[] = [
  { label: "재물", key: "nose", texts: ["작게 자주 챙겨 모으는 살림이 잘 맞아요.", "들고 나는 것을 고르게 맞추는 살림이에요.", "멀리 보고 한 번에 크게 마련하는 힘이 있어요."] },
  { label: "일", key: "brow", texts: ["마감이 분명한 일에서 빛이 나요.", "맡은 자리를 꾸준히 지키는 일이 잘 맞아요.", "길게 보고 가르치거나 살피는 일이 잘 맞아요."] },
  { label: "사람", key: "mouth", texts: ["가까운 몇 사람과 깊게 지낼 때 편안해요.", "어느 모임에서든 무난하게 어울려요.", "새 사람을 만날수록 도움이 따라와요."] },
  { label: "인연", key: "eyes", texts: ["천천히 알아 가며 오래가는 인연이 좋아요.", "말을 잘 들어 주는 것이 인연을 지켜 줘요.", "먼저 마음을 보이면 인연이 빨리 가까워져요."] },
];
const HAND_AREAS: Area[] = [
  { label: "재물", key: "palm", texts: ["눈썰미를 살린 알뜰한 살림이 어울려요.", "꾸준히 쌓아 가는 살림이 어울려요.", "발로 뛴 만큼 거두는 살림이 어울려요."] },
  { label: "일", key: "finger", texts: ["결정을 빠르게 내리는 자리가 어울려요.", "계획과 실행을 함께 맡는 자리가 어울려요.", "손끝이 야무져야 하는 일이 어울려요."] },
  { label: "사람", key: "spread", texts: ["믿는 사람을 천천히 늘려 가는 편이에요.", "사람을 넓게 사귀며 기회를 얻는 편이에요."] },
  { label: "인연", key: "ring", texts: ["내가 챙기고 이끌 때 사이가 단단해져요.", "주고받기가 고를 때 사이가 오래가요.", "함께 즐길 거리를 만들면 사이가 깊어져요."] },
];

export const fortunes = (kind: "face" | "hand", levels: Levels) =>
  (kind === "face" ? FACE_AREAS : HAND_AREAS).map((a) => ({ label: a.label, text: a.texts[at(levels, a.key, a.texts.length)] }));

/** 왼손·오른손을 보는 법은 집안과 책마다 달라, 이 앱이 쓰는 기준을 밝혀 둔다. */
export const SIDES = {
  left: { label: "왼손", meaning: "타고난 바탕", text: "왼손은 태어날 때 받은 바탕, 곧 지나온 쪽의 나를 본다고 해요." },
  right: { label: "오른손", meaning: "만들어 가는 모습", text: "오른손은 살면서 만들어 온 모습, 곧 지금과 앞으로를 본다고 해요." },
};

export function compareHands(left: (number | null)[], right: (number | null)[]): string[] {
  return PALM_LINES.flatMap((line, i) => {
    const [l, r] = [left[i], right[i]];
    if (l === null || l === undefined || r === null || r === undefined) return [];
    return [l === r
      ? `${line.label}: 양손이 같아요(${line.options[l][0]}). 타고난 대로 이어 가는 모습이에요.`
      : `${line.label}: 왼손은 「${line.options[l][0]}」, 오른손은 「${line.options[r][0]}」. 살면서 달라진 부분이에요.`];
  });
}

export const BASICS: Record<"face" | "hand", [string, string][]> = {
  face: [
    ["관상이란", "얼굴의 생김과 표정을 보고 성품과 삶의 흐름을 가늠하던 옛 풍습이에요. 과학으로 확인된 것은 아니에요."],
    ["삼정(三停)", "얼굴을 셋으로 나눠요. 이마는 초년, 눈썹에서 코끝은 중년, 코 아래는 말년을 본다고 해요."],
    ["오관(五官)", "눈썹(보수관)은 수명과 형제, 눈(감찰관)은 마음, 코(심변관)는 재물, 입(출납관)은 말과 먹을 복, 귀(채청관)는 타고난 복을 본다고 해요. 이 앱은 귀는 재지 않아요."],
    ["가장 중요한 것", "옛 관상책도 생김보다 얼굴빛과 표정, 마음씨를 더 높이 쳤어요."],
  ],
  hand: [
    ["손금이란", "손의 모양과 선을 보고 성품과 삶의 흐름을 가늠하던 옛 풍습이에요. 과학으로 확인된 것은 아니에요."],
    ["세 가지 큰 선", "맨 위 감정선은 마음과 정, 가운데 두뇌선은 생각하는 법, 엄지를 감싸는 생명선은 기운과 활동을 본다고 해요."],
    ["왼손과 오른손", "흔히 왼손은 타고난 것, 오른손은 만들어 가는 것으로 봐요. 남자는 왼손, 여자는 오른손을 보는 방식도 있어 정답은 없어요."],
    ["선은 바뀌어요", "손금은 살면서 조금씩 달라질 수 있어요. 몇 달 뒤에 다시 견주어 보세요."],
  ],
};

/** 내 사주 기운과 이번 결과 기운의 사이를 한 줄로. 목→화→토→금→수 순서로 서로 북돋운다. */
export function withMine(mine: ElementKey, result: ElementKey): string {
  const step = (ORDER.indexOf(result) - ORDER.indexOf(mine) + 5) % 5;
  if (step === 0) return "타고난 기운이 겉모습에도 그대로 드러나요.";
  if (step === 1) return "타고난 힘을 밖으로 시원하게 펼치는 모습이에요.";
  if (step === 4) return "타고난 힘을 곁에서 채워 주는 모습이에요.";
  return "타고난 모습과는 또 다른 새로운 면이 보여요.";
}
