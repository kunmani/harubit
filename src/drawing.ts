/** 얼굴·손의 윤곽 그림. 사진 없이도 다시 그릴 수 있게 점만 저장한다. */
export type Stroke = { part: string; pts: number[]; label?: string };
export type Drawing = { w: number; h: number; strokes: Stroke[] };

const NS = "http://www.w3.org/2000/svg";
const make = (tag: string, attrs: Record<string, string | number>) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

/** photo가 있으면 사진 위에, 없으면 그림만 그린다. light()로 한 부위를 도드라지게 한다. */
export function drawingView(d: Drawing, photo?: string): {
  node: SVGSVGElement;
  light: (part: string) => void;
  /** 선들을 차례로 빛나게 그리고 말풍선을 붙인다. 다시 부르면 처음부터 다시 그린다. */
  shine: (items: { part: string; text: string; faint?: boolean }[]) => void;
  /** 한 선에 손가락으로 끄는 점을 붙인다. 옮길 때마다 새 점들을 알려 준다. */
  edit: (handles: { x: number; y: number }[], onMove: (handles: { x: number; y: number }[]) => number[]) => void;
} {
  const node = make("svg", { viewBox: `0 0 ${d.w} ${d.h}`, class: photo ? "scan-view photo" : "scan-view", role: "img" }) as SVGSVGElement;
  node.setAttribute("aria-label", photo ? "윤곽을 표시한 사진" : "윤곽 그림");
  if (photo) node.append(make("image", { href: photo, width: d.w, height: d.h }));
  const unit = d.w / 100;
  const parts = d.strokes.map((s) => {
    const group = make("g", { class: `stroke part-${s.part}` });
    const points: string[] = [];
    for (let i = 0; i + 1 < s.pts.length; i += 2) points.push(`${s.pts[i]},${s.pts[i + 1]}`);
    group.append(make("polyline", { points: points.join(" "), "stroke-width": unit * 0.6 }));
    if (s.label) {
      const text = make("text", { x: s.pts[0], y: s.pts[1] - unit, "font-size": unit * 4.6, "stroke-width": unit * 0.9 });
      text.textContent = s.label;
      group.append(text);
    }
    node.append(group);
    return { part: s.part, group };
  });
  const edit = (handles: { x: number; y: number }[], onMove: (next: { x: number; y: number }[]) => number[]) => {
    const points = handles.map((p) => ({ ...p }));
    node.classList.add("editing");
    const dots = points.map((p) => {
      const dot = make("g", { class: "handle", transform: `translate(${p.x} ${p.y})` });
      dot.append(make("circle", { r: unit * 1.7, "stroke-width": unit * 0.6 }));
      node.append(dot);
      return dot;
    });
    const where = (x: number, y: number) => new DOMPoint(x, y).matrixTransform(node.getScreenCTM()!.inverse());
    /** 손가락에서 가장 가까운 점. 너무 멀면 -1 */
    const near = (x: number, y: number) => {
      const at = where(x, y);
      const gaps = points.map((p) => Math.hypot(p.x - at.x, p.y - at.y));
      const best = gaps.indexOf(Math.min(...gaps));
      return gaps[best] <= unit * 9 ? best : -1;
    };
    let held = -1;
    node.addEventListener("pointerdown", (e) => {
      held = near(e.clientX, e.clientY);
      if (held >= 0) node.setPointerCapture(e.pointerId);
    });
    node.addEventListener("pointermove", (e) => {
      if (held < 0) return;
      const at = where(e.clientX, e.clientY);
      points[held] = { x: Math.round(Math.max(0, Math.min(d.w, at.x))), y: Math.round(Math.max(0, Math.min(d.h, at.y))) };
      dots[held].setAttribute("transform", `translate(${points[held].x} ${points[held].y})`);
      node.querySelector(".stroke.on polyline")?.setAttribute("points", onMove(points).join(" "));
    });
    for (const end of ["pointerup", "pointercancel"] as const) node.addEventListener(end, () => (held = -1));
    // 점을 잡았을 때만 화면이 같이 밀리지 않게 한다. 사진의 다른 곳을 밀면 평소처럼 넘어간다.
    node.addEventListener("touchstart", (e) => {
      if (near(e.touches[0].clientX, e.touches[0].clientY) >= 0) e.preventDefault();
    }, { passive: false });
  };
  const shine = (items: { part: string; text: string; faint?: boolean }[]) => {
    node.querySelectorAll(".balloon").forEach((el) => el.remove());
    const size = unit * 4.2;
    const height = size * 1.8;
    items.forEach((item, i) => {
      const group = parts.find((p) => p.part === item.part)?.group;
      const stroke = d.strokes.find((s) => s.part === item.part);
      if (!group || !stroke) return;
      group.classList.remove("shine");
      void node.getBoundingClientRect(); // 같은 움직임을 처음부터 다시 돌린다.
      group.classList.add("shine");
      group.classList.toggle("faint", !!item.faint);
      group.style.setProperty("--delay", `${i * 0.9}s`);
      group.querySelector("polyline")!.setAttribute("pathLength", "1");
      group.querySelector("text")?.remove(); // 말풍선이 이름을 대신한다.

      // 선을 가리지 않게 말풍선은 첫째만 위쪽, 나머지는 아래쪽에 모으고 가는 줄로 잇는다.
      const n = Math.floor((stroke.pts.length / 2 - 1) / 2);
      const at = { x: stroke.pts[n * 2], y: stroke.pts[n * 2 + 1] };
      const w = Math.min(d.w, [...item.text].reduce((sum, c) => sum + (c.charCodeAt(0) > 0x2000 ? 0.95 : 0.4), 0) * size + size);
      const x = Math.max(0, Math.min(d.w - w, at.x - w / 2));
      const y = i === 0 ? unit * 2 : d.h - unit * 2 - height * (items.length - i) - unit * (items.length - 1 - i);

      const balloon = make("g", { class: `balloon part-${item.part}` });
      balloon.setAttribute("style", `--delay:${i * 0.9 + 0.8}s`);
      balloon.append(
        make("line", { x1: at.x, y1: at.y, x2: x + w / 2, y2: y + height / 2, "stroke-width": unit * 0.4 }),
        make("rect", { x, y, width: w, height, rx: height / 2, "stroke-width": unit * 0.5 }));
      const label = make("text", { x: x + w / 2, y: y + height / 2 + size * 0.35, "font-size": size, "text-anchor": "middle" });
      label.textContent = item.text;
      balloon.append(label);
      node.append(balloon);
    });
  };
  return { node, light: (part) => parts.forEach((p) => p.group.classList.toggle("on", p.part === part)), shine, edit };
}
