import { GOOD_MIN, NEUTRAL_MIN } from "./grade";
/**
 * 색이 뜻을 가진 곳은 캔버스에 그린다.
 * 삼성 인터넷은 다크 모드를 켜지 않아도 바탕색·그라데이션·SVG를 어둡게 바꾸는 일이 있는데,
 * 캔버스에 그린 색은 그대로 보인다 (갤럭시 S26에서 확인).
 */
/** 색의 뜻: [이 색이 시작되는 점수, 설명] */
export const COLOR_KEY: [number, string][] = [
  [GOOD_MIN, `좋음 ${GOOD_MIN}점~`], [NEUTRAL_MIN, `보통 ${NEUTRAL_MIN}~${GOOD_MIN - 1}점`], [0, `조심 ~${NEUTRAL_MIN - 1}점`],
];

export const BAND_COLOR: Record<string, string> = { s5: "#12b878", s4: "#12b878", s3: "#7d84a8", s2: "#f97a2b", s1: "#f97a2b" };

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
export function ringPaint(score: number, color: string, width: number, center?: string, grow = false): HTMLCanvasElement {
  const size = 240, line = size * width, r = (size - line) / 2;
  const [el, g] = canvas(size, size);
  if (!g) return el;
  const arc = (from: number, to: number, style: string) => {
    g.beginPath();
    g.arc(size / 2, size / 2, r, from, to);
    g.strokeStyle = style;
    g.stroke();
  };
  const draw = (value: number) => {
    g.clearRect(0, 0, size, size);
    if (center) {
      g.beginPath();
      g.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      g.fillStyle = center;
      g.fill();
    }
    g.lineWidth = line;
    g.lineCap = "butt";
    arc(0, Math.PI * 2, "rgba(128,128,145,0.22)");
    g.lineCap = "round";
    const top = -Math.PI / 2;
    if (value > 0) arc(top, top + (Math.PI * 2 * Math.max(0, Math.min(100, value))) / 100, color);
  };
  if (!grow || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    draw(score);
    return el;
  }
  // 화면에 붙은 뒤부터 0.9초 동안 차오른다. 붙지 않으면 다 찬 그림으로 둔다.
  draw(score);
  let start = 0, waited = 0;
  const frame = (now: number) => {
    if (!el.isConnected) {
      if (++waited < 600) requestAnimationFrame(frame);
      return;
    }
    start ||= now;
    const t = Math.min(1, (now - start) / 900);
    const eased = 1 - (1 - t) ** 3;
    draw(score * eased);
    // 가운데 숫자도 함께 올라간다.
    const number = el.parentElement?.querySelector("strong");
    if (number) number.textContent = String(Math.round(score * eased));
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return el;
}

/** 면마다 밝기를 달리해 입체로 보이는 네 갈래 별 */
export function gemStar(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.scale(r / 50, r / 50);
  const path = new Path2D("M0-50C4-14 10-6 38 0C10 6 4 14 0 50C-4 14-10 6-38 0C-10-6-4-14 0-50Z");
  g.shadowColor = "rgba(232,120,47,0.4)";
  g.shadowBlur = 24;
  g.shadowOffsetY = 10;
  g.fillStyle = "#ffc35a";
  g.fill(path);
  g.shadowColor = "transparent";
  g.clip(path);
  for (const [sx, sy, color] of [[-1, -1, "#ffeaa6"], [1, -1, "#ffb14e"], [-1, 1, "#ffc968"], [1, 1, "#f98f4a"]] as const) {
    g.fillStyle = color;
    g.fillRect(sx < 0 ? -50 : 0, sy < 0 ? -50 : 0, 50, 50);
  }
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(0, 0, 1.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** 큰 별과 작은 별 둘, 둘레의 고리 — 첫 화면과 생일 입력 화면 */
export function starsPaint(): HTMLCanvasElement {
  const [el, g] = canvas(720, 520);
  if (!g) return el;
  g.scale(2, 2); // 아래 좌표는 360×260 기준
  const glow = g.createRadialGradient(180, 120, 10, 180, 120, 130);
  glow.addColorStop(0, "rgba(255,255,255,0.95)");
  glow.addColorStop(0.3, "rgba(255,240,190,0.75)");
  glow.addColorStop(1, "rgba(255,213,138,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 360, 260);
  g.beginPath();
  g.ellipse(180, 135, 148, 46, -0.21, 0, Math.PI * 2);
  g.strokeStyle = "rgba(255,255,255,0.6)";
  g.lineWidth = 1.5;
  g.stroke();
  gemStar(g, 180, 120, 90);
  gemStar(g, 75, 158, 27);
  gemStar(g, 284, 66, 23);
  return el;
}

/** 기다리는 동안 별 하나가 ∞ 길을 천천히 돈다. 화면에서 사라지면 멈춘다. */
export function orbitPaint(): HTMLCanvasElement {
  const [el, g] = canvas(480, 200);
  if (!g) return el;
  const point = (t: number): [number, number] => {
    const d = 1 + Math.sin(t) ** 2;
    return [240 + (200 * Math.cos(t)) / d, 100 + (200 * Math.sin(t) * Math.cos(t)) / d];
  };
  const draw = (t: number) => {
    g.clearRect(0, 0, 480, 200);
    g.lineWidth = 3;
    g.strokeStyle = "rgba(139,115,245,0.3)";
    g.beginPath();
    for (let i = 0; i <= 120; i++) g.lineTo(...point((i / 120) * Math.PI * 2));
    g.stroke();
    for (let i = 24; i > 0; i--) { // 지나온 길의 꼬리
      g.fillStyle = `rgba(255,177,78,${(1 - i / 25) * 0.7})`;
      g.beginPath();
      g.arc(...point(t - i * 0.05), 7 * (1 - i / 30), 0, Math.PI * 2);
      g.fill();
    }
    gemStar(g, ...point(t), 30);
  };
  draw(0.6);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return el;
  let shown = false;
  const frame = (now: number) => {
    shown ||= el.isConnected;
    if (shown && !el.isConnected) return;
    draw(now / 700);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return el;
}
