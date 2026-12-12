/** 관상·손금 풀이 문장. 전통 관상·수상의 표현을 생활 말투로 옮긴 재미용이며 전문가 감수 전이다. */
import type { ElementKey } from "./character";
import type { FaceShape, HandShape } from "./vision";

export type Trait = { label: string; trait: string; text: string };
export type Reading = { title: string; element: ElementKey; traits: Trait[]; tip: string };

type Option = [trait: string, text: string, vote: ElementKey | null];
type Part<K extends string> = { key: K; label: string; options: Option[] };

const FACE: Part<Exclude<keyof FaceShape, "smile">>[] = [
  { key: "shape", label: "얼굴형", options: [
    ["갸름한 편", "생각이 섬세하고 새로운 것을 배우는 데 마음이 열려 있다고 풀어요.", "목"],
    ["균형 잡힌 편", "이쪽저쪽을 고르게 살펴 치우치지 않는다고 풀어요.", "금"],
    ["둥근 편", "품이 넉넉해 사람들이 편하게 다가온다고 풀어요.", "토"],
  ] },
  { key: "eyes", label: "눈매", options: [
    ["가늘고 긴 편", "속을 깊이 헤아리고 서두르지 않는 눈매라고 해요.", "수"],
    ["부드러운 편", "상대의 이야기를 차분히 들어 주는 눈매라고 해요.", null],
    ["크고 또렷한 편", "마음이 잘 드러나고 호기심이 많은 눈매라고 해요.", "화"],
  ] },
  { key: "gap", label: "눈 사이", options: [
    ["가까운 편", "한 가지에 집중하는 힘이 좋다고 풀어요.", "목"],
    ["알맞은 편", "가까운 일과 먼 일을 함께 살필 줄 안다고 풀어요.", null],
    ["넓은 편", "마음이 느긋해 작은 일에 덜 흔들린다고 풀어요.", "토"],
  ] },
  { key: "nose", label: "코", options: [
    ["아담한 편", "생각이 들면 가볍게 먼저 해 보는 쪽이라고 해요.", "화"],
    ["알맞은 편", "살림과 약속을 무리 없이 챙기는 쪽이라고 해요.", null],
    ["긴 편", "원칙을 지키며 끝까지 책임지는 쪽이라고 해요.", "금"],
  ] },
  { key: "mouth", label: "입", options: [
    ["아담한 편", "말을 아끼고 한마디를 골라서 하는 편이라고 풀어요.", "금"],
    ["알맞은 편", "할 말과 들을 말의 때를 잘 맞춘다고 풀어요.", null],
    ["시원한 편", "표현이 넉넉하고 사람을 모으는 힘이 있다고 풀어요.", "화"],
  ] },
  { key: "brow", label: "눈썹과 눈 사이", options: [
    ["가까운 편", "마음먹으면 곧바로 움직이는 추진력이 있다고 해요.", "수"],
    ["알맞은 편", "생각하고 움직이는 속도가 잘 맞는다고 해요.", null],
    ["넓은 편", "여유를 두고 결정해 실수가 적다고 해요.", "토"],
  ] },
];

const HAND: Part<keyof HandShape>[] = [
  { key: "spread", label: "손 벌림", options: [
    ["모아 편 손", "조심스럽게 살핀 뒤 움직이는 편이라고 풀어요.", null],
    ["활짝 편 손", "새로운 사람과 일에 먼저 다가가는 편이라고 풀어요.", "목"],
  ] },
  { key: "finger", label: "손가락 길이", options: [
    ["짧은 편", "큰 그림을 먼저 보고 시원하게 정하는 손이라고 해요.", "화"],
    ["알맞은 편", "생각과 실행이 고르게 어울리는 손이라고 해요.", null],
    ["긴 편", "작은 부분까지 꼼꼼히 챙기는 손이라고 해요.", "수"],
  ] },
  { key: "palm", label: "손바닥 너비", options: [
    ["좁은 편", "감각이 섬세하고 분위기를 잘 읽는다고 풀어요.", "수"],
    ["알맞은 편", "맡은 일을 꾸준히 해내는 힘이 있다고 풀어요.", null],
    ["넓은 편", "몸으로 부딪쳐 해내는 든든한 힘이 있다고 풀어요.", "토"],
  ] },
  { key: "ring", label: "검지와 약지", options: [
    ["검지가 긴 편", "앞에서 이끌고 책임지는 것을 마다하지 않는다고 해요.", "금"],
    ["길이가 비슷한 편", "나서기와 받쳐 주기를 상황에 맞게 한다고 해요.", null],
    ["약지가 긴 편", "멋과 재미를 알고 손재주를 살리기 좋다고 해요.", "화"],
  ] },
];

/** 손금선은 앱이 읽지 않고, 본인이 손을 보며 고른다. */
export type LineKey = "heart" | "head" | "life";
export const PALM_LINES: { key: LineKey; label: string; where: string; options: [string, string][] }[] = [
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

function compose<K extends string>(parts: Part<K>[], levels: Record<K, number>, extra: ElementKey | null) {
  const votes = new Map<ElementKey, number>(ORDER.map((e) => [e, 0]));
  const add = (e: ElementKey | null, n: number) => e && votes.set(e, votes.get(e)! + n);
  const traits = parts.map((part, i) => {
    const [trait, text, vote] = part.options[levels[part.key]];
    // 첫 항목(얼굴형·손 벌림)은 동점일 때 앞서도록 조금 더 준다.
    add(vote, i === 0 ? 1.5 : 1);
    return { label: part.label, trait, text };
  });
  add(extra, 1);
  const element = [...ORDER].sort((a, b) => votes.get(b)! - votes.get(a)!)[0];
  return { element, traits };
}

export function faceReading(face: FaceShape): Reading {
  const { smile, ...levels } = face;
  const { element, traits } = compose(FACE, levels, smile ? "화" : null);
  traits.push(smile
    ? { label: "표정", trait: "웃는 표정", text: "웃음이 보여 좋은 인연을 부르는 얼굴이라고 해요." }
    : { label: "표정", trait: "차분한 표정", text: "입꼬리를 살짝 올리면 첫인상이 한결 부드러워져요." });
  return { element, traits, title: STYLE[element].face, tip: `${STYLE[element].tip} 어울리는 색은 ${STYLE[element].color}이에요.` };
}

export function handReading(hand: HandShape, picks: (number | null)[]): Reading {
  const { element, traits } = compose(HAND, hand, null);
  PALM_LINES.forEach((line, i) => {
    const pick = picks[i];
    if (pick !== null && pick !== undefined) traits.push({ label: line.label, trait: line.options[pick][0], text: line.options[pick][1] });
  });
  return { element, traits, title: STYLE[element].hand, tip: `${STYLE[element].tip} 어울리는 색은 ${STYLE[element].color}이에요.` };
}

/** 내 사주 기운과 이번 결과 기운의 사이를 한 줄로. 목→화→토→금→수 순서로 서로 북돋운다. */
export function withMine(mine: ElementKey, result: ElementKey): string {
  const step = (ORDER.indexOf(result) - ORDER.indexOf(mine) + 5) % 5;
  if (step === 0) return "타고난 기운이 겉모습에도 그대로 드러나요.";
  if (step === 1) return "타고난 힘을 밖으로 시원하게 펼치는 모습이에요.";
  if (step === 4) return "타고난 힘을 곁에서 채워 주는 모습이에요.";
  return "타고난 모습과는 또 다른 새로운 면이 보여요.";
}
