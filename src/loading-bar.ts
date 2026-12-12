/** 처음 한 번 계산 도구를 받는 동안 얼마나 됐는지 보여 준다. */
import { engineProgress } from "./engine";
import { h } from "./ui";

/** 이미 준비됐으면 아무것도 만들지 않는다. */
export function loadingBar(): HTMLElement | null {
  if (engineProgress.value >= 100) return null;
  const fill = h("i", {});
  const label = h("p", {});
  const bar = h("div", { class: "load-bar" }, fill);
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", "처음 준비");
  const box = h("div", { class: "load" }, bar, label);
  const draw = (value: number) => {
    fill.style.width = `${value}%`;
    bar.setAttribute("aria-valuenow", String(value));
    label.textContent = value >= 100 ? "준비를 마쳤어요." : value >= 90 ? `거의 다 됐어요… ${value}%` : `처음 한 번 준비하고 있어요… ${value}%`;
  };
  draw(engineProgress.value);
  const stop = engineProgress.watch((value) => {
    draw(value);
    // 화면에서 사라졌거나 끝났으면 그만 지켜본다.
    if (value >= 100 || !box.isConnected) stop();
  });
  return box;
}
