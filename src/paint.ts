/**
 * 색이 뜻을 가진 곳은 캔버스에 그린다.
 * 삼성 인터넷은 다크 모드를 켜지 않아도 바탕색·그라데이션·SVG를 어둡게 바꾸는 일이 있는데,
 * 캔버스에 그린 색은 그대로 보인다 (갤럭시 S26에서 확인).
 */
export const BAND_COLOR: Record<string, string> = { s5: "#12b878", s4: "#4c7dff", s3: "#f0a500", s2: "#f97a2b", s1: "#ee4f6b" };

export function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  el.className = "paint";
  el.setAttribute("aria-hidden", "true");
  return [el, el.getContext("2d")];
}

/** 막대를 채우는 한 가지 색 */
export function swatch(color: string): HTMLCanvasElement {
  const [el, g] = canvas(8, 8);
  if (g) {
    g.fillStyle = color;
    g.fillRect(0, 0, 8, 8);
  }
  return el;
}

/** 점수 고리. width는 지름에 대한 두께 비율, center는 안쪽 바탕색 */
export function ringPaint(score: number, color: string, width: number, center?: string): HTMLCanvasElement {
  const size = 240, line = size * width, r = (size - line) / 2;
  const [el, g] = canvas(size, size);
  if (!g) return el;
  const arc = (from: number, to: number, style: string) => {
    g.beginPath();
    g.arc(size / 2, size / 2, r, from, to);
    g.strokeStyle = style;
    g.stroke();
  };
  if (center) {
    g.beginPath();
    g.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    g.fillStyle = center;
    g.fill();
  }
  g.lineWidth = line;
  arc(0, Math.PI * 2, "rgba(128,128,145,0.22)");
  g.lineCap = "round";
  const top = -Math.PI / 2;
  arc(top, top + (Math.PI * 2 * Math.max(0, Math.min(100, score))) / 100, color);
  return el;
}
