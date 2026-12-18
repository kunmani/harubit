/** 작은 정보 칸과 점수대 색 — 여러 화면이 함께 쓴다. */
import type { DayRow } from "./chart";
import { CAUTION_MIN, GOOD_MIN, GREAT_MIN, NEUTRAL_MIN } from "./grade";
import { h } from "./ui";

/** 88 / 75 / 58 / 45점에서 색이 바뀐다. 색만으로 알리지 않고 말도 함께 쓴다. */
export const band = (score: number) => (score >= GREAT_MIN ? "s5" : score >= GOOD_MIN ? "s4" : score >= NEUTRAL_MIN ? "s3" : score >= CAUTION_MIN ? "s2" : "s1");

export const monthDay = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8))}일`;

/** 2026-12-22 → 12월 22일 (화). 올해가 아니면 연도를 붙인다. */
export const niceDate = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  const year = d.getFullYear() === new Date().getFullYear() ? "" : `${d.getFullYear()}년 `;
  return `${year}${monthDay(iso)} (${"일월화수목금토"[d.getDay()]})`;
};

export const fact = (label: string, value: string, sub = "", on = false): HTMLElement =>
  h("div", { class: `fact${on ? " on" : ""}` }, h("small", {}, label), h("b", {}, value), sub ? h("small", {}, sub) : null);

const PURPOSE: [string, string][] = [["contract", "계약·큰 결정"], ["meeting", "만남·상의"], ["present", "부탁·말하기"], ["rest", "휴식·정리"]];

/** 하루 쉬어도 어색하지 않도록 낮은 날은 「다음에」로 말한다. */
const word = (score: number) => (score >= GOOD_MIN ? "좋아요" : score >= NEUTRAL_MIN ? "보통" : "다음에");

/** 하루의 목적별 좋고 나쁨 */
export const purposeFacts = (day: DayRow, ...extra: HTMLElement[]): HTMLElement =>
  h("div", { class: "facts" },
    ...PURPOSE.map(([key, label]) => {
      const score = day.purposes[key].score;
      return fact(label, word(score), "", score >= GOOD_MIN);
    }),
    ...extra);
