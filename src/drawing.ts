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
export function drawingView(d: Drawing, photo?: string): { node: SVGSVGElement; light: (part: string) => void } {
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
  return { node, light: (part) => parts.forEach((p) => p.group.classList.toggle("on", p.part === part)) };
}
