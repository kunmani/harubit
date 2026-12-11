/** 행운의 색·숫자·방향·음식 — 내 사주에 필요한 기운(오행)의 전통적인 짝을 보여준다. */
export type Lucky = { element: string; color: string; swatch: string; numbers: string; direction: string; food: string; habit: string };

const TABLE: Record<string, Omit<Lucky, "element">> = {
  목: { color: "초록·청록", swatch: "#22a06b", numbers: "3, 8", direction: "동쪽", food: "푸른 나물, 새콤한 과일", habit: "화분에 물 주기, 공원 걷기" },
  화: { color: "빨강·분홍", swatch: "#e5484d", numbers: "2, 7", direction: "남쪽", food: "토마토, 따뜻한 차", habit: "햇볕 쬐기, 밝게 인사하기" },
  토: { color: "노랑·베이지", swatch: "#e0a100", numbers: "5, 10", direction: "집 가까운 곳", food: "호박, 고구마, 잡곡", habit: "방 한 곳 정리하기, 흙길 걷기" },
  금: { color: "흰색·은색", swatch: "#b8bfcc", numbers: "4, 9", direction: "서쪽", food: "배, 무, 두부", habit: "안 쓰는 물건 비우기, 심호흡하기" },
  수: { color: "검정·남색", swatch: "#2b3a67", numbers: "1, 6", direction: "북쪽", food: "미역, 검은콩, 생선", habit: "물 자주 마시기, 조용히 생각하기" },
};

export function luckyOf(element: string): Lucky | null {
  return TABLE[element] ? { element, ...TABLE[element] } : null;
}
