/** 사주 일간(나를 뜻하는 오행)에 따라 배정되는 캐릭터. 그림은 public/mascots/*.webp. */
export type ElementKey = "목" | "화" | "토" | "금" | "수";

const STEM_ELEMENT: Record<string, ElementKey> = {
  갑: "목", 을: "목", 병: "화", 정: "화", 무: "토", 기: "토", 경: "금", 신: "금", 임: "수", 계: "수",
};

const FILE: Record<ElementKey, string> = { 목: "wood", 화: "fire", 토: "earth", 금: "metal", 수: "water" };

const PROFILE: Record<ElementKey, { name: string; tagline: string }> = {
  목: { name: "새싹이", tagline: "쑥쑥 자라나는 기운이에요" },
  화: { name: "해랑이", tagline: "밝고 따뜻한 기운이에요" },
  토: { name: "든든이", tagline: "묵직하고 믿음직한 기운이에요" },
  금: { name: "반짝이", tagline: "맑고 야무진 기운이에요" },
  수: { name: "또르르", tagline: "유연하고 지혜로운 기운이에요" },
};

/** 캐릭터 소개 창에서 쓰는 설명. nature는 비유, stems는 이 캐릭터가 되는 태어난 날의 첫 글자. */
export const ELEMENT_ABOUT: Record<ElementKey, { nature: string; stems: string; text: string }> = {
  목: { nature: "나무(목)", stems: "「갑」이나 「을」", text: "자라고 뻗어 가는 모습이에요. 새로 배우고 시작하는 데 힘이 나요." },
  화: { nature: "불(화)", stems: "「병」이나 「정」", text: "밝고 뜨거운 모습이에요. 마음을 표현하고 사람들과 어울리는 데 힘이 나요." },
  토: { nature: "흙(토)", stems: "「무」나 「기」", text: "품고 받쳐 주는 모습이에요. 중심을 잡고 믿음을 쌓는 데 힘이 나요." },
  금: { nature: "쇠(금)", stems: "「경」이나 「신」", text: "단단하고 깔끔한 모습이에요. 정리하고 결정하는 데 힘이 나요." },
  수: { nature: "물(수)", stems: "「임」이나 「계」", text: "스며들고 흘러가는 모습이에요. 깊이 생각하고 상황에 맞게 움직이는 데 힘이 나요." },
};

export type Mascot = { element: ElementKey; name: string; tagline: string; image: string };

/** 순서대로 보여줄 다섯 오행 캐릭터 목록 */
export const ELEMENTS: ElementKey[] = ["목", "화", "토", "금", "수"];

/** 일주의 글자(예: "경진"의 "경")에서 오행을 가려낸다. */
export const elementOf = (dayStem: string): ElementKey => STEM_ELEMENT[dayStem] ?? "토";

export function mascotOf(element: ElementKey): Mascot {
  return { element, ...PROFILE[element], image: new URL(`./mascots/${FILE[element]}.webp`, document.baseURI).href };
}

export function mascotFor(dayPillarHangul: string): Mascot {
  return mascotOf(elementOf(dayPillarHangul[0] ?? ""));
}

/** 시작 화면에 보여줄 다섯 캐릭터 전체 미리보기 */
export const allMascots = (): Mascot[] => ELEMENTS.map(mascotOf);
