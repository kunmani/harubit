import { BASICS } from "../discovery-text";
import { icon } from "../icons";
import { h } from "../ui";
import type { Kind } from "../vision";

/** 사진을 앨범 또는 카메라에서 고르는 숨은 입력칸. */
export function photoInput(onFile: (file: File) => void, capture?: "user" | "environment"): HTMLInputElement {
  const file = h("input", { type: "file", accept: "image/*", hidden: true });
  if (capture) file.setAttribute("capture", capture);
  file.onchange = () => {
    const picked = file.files?.[0];
    if (picked) onFile(picked);
    file.value = "";
  };
  return file;
}

export function privacyNote(): HTMLElement {
  return h("p", { class: "privacy-note" }, icon("lock"), "사진은 이 휴대폰에서만 살펴보고 저장하지 않아요. 풀이와 윤곽 점만 남겨요.");
}

export const fold = (title: string, ...body: Node[]): HTMLDetailsElement =>
  h("details", { class: "card fold" }, h("summary", {}, title), ...body);

export const basicInfo = (kind: Kind): HTMLDetailsElement =>
  fold(`${kind === "face" ? "얼굴" : "손금"} 기본 알아보기`, ...BASICS[kind].map(([title, text]) =>
    h("div", { class: "basic" }, h("h3", {}, title), h("p", {}, text))));
