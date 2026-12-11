/** 작은 정보 칸과 점수대 색 — 여러 화면이 함께 쓴다. */
import type { DayRow } from "./chart";
import { softLevel } from "./text";
import { h } from "./ui";

/** 80 / 70 / 54 / 43점에서 색이 바뀐다. 색만으로 알리지 않고 말도 함께 쓴다. */
export const band = (score: number) => (score >= 80 ? "s5" : score >= 70 ? "s4" : score >= 54 ? "s3" : score >= 43 ? "s2" : "s1");

export const monthDay = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8))}일`;

export const fact = (label: string, value: string, sub = "", on = false): HTMLElement =>
  h("div", { class: `fact${on ? " on" : ""}` }, h("small", {}, label), h("b", {}, value), sub ? h("small", {}, sub) : null);

const PURPOSE: [string, string][] = [["contract", "계약·큰 결정"], ["meeting", "만남·상의"], ["present", "부탁·말하기"], ["rest", "휴식·정리"]];

const mark = (score: number) => (score >= 80 ? "◎" : score >= 70 ? "○" : score >= 54 ? "△" : "✕");

/** 하루의 목적별 좋고 나쁨 */
export const purposeFacts = (day: DayRow, ...extra: HTMLElement[]): HTMLElement =>
  h("div", { class: "facts" },
    ...PURPOSE.map(([key, label]) => {
      const score = day.purposes[key].score;
      return fact(label, `${mark(score)} ${softLevel(score)}`, "", score >= 70);
    }),
    ...extra);
