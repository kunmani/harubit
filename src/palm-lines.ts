/** 손바닥 사진에서 감정선·두뇌선·생명선을 찾는다. 모든 처리는 휴대폰 안에서 한다.
 *  1) 손금 전용 인공지능(모델 파일이 있을 때) → 2) 어두운 주름 따라가기 → 3) 관절로 어림한 자리 */
export type Point = { x: number; y: number };
export type LineKey = "heart" | "head" | "life";
export type Found = "model" | "crease" | "guess";
export const LINE_KEYS: LineKey[] = ["heart", "head", "life"];
/** 손가락으로 옮기는 점의 수 */
const HANDLES = 5;
const SIZE = 512;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** 손을 「손가락 위, 엄지 왼쪽」으로 바로 세운 정사각형 좌표로 옮기는 규칙. p는 손 관절 21점. */
export function align(p: Point[]) {
  const turn = -Math.PI / 2 - Math.atan2(p[9].y - p[0].y, p[9].x - p[0].x);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const rotate = (q: Point): Point => ({ x: (q.x - p[0].x) * cos - (q.y - p[0].y) * sin, y: (q.x - p[0].x) * sin + (q.y - p[0].y) * cos });
  const palm = [0, 1, 2, 5, 9, 13, 17].map((i) => rotate(p[i]));
  const xs = palm.map((q) => q.x), ys = palm.map((q) => q.y);
  const center = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const scale = SIZE / Math.max(1, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.55); // 손바닥을 너무 바짝 자르면 모델이 선을 놓친다.
  const side = rotate(p[2]).x > rotate(p[17]).x ? -1 : 1; // 오른손은 좌우를 뒤집는다.
  const to = (q: Point): Point => {
    const r = rotate(q);
    return { x: side * (r.x - center.x) * scale + SIZE / 2, y: (r.y - center.y) * scale + SIZE / 2 };
  };
  const from = (w: Point): Point => {
    const x = (w.x - SIZE / 2) / (side * scale) + center.x, y = (w.y - SIZE / 2) / scale + center.y;
    return { x: x * cos + y * sin + p[0].x, y: -x * sin + y * cos + p[0].y };
  };
  return { to, from };
}

/** 길이를 따라 같은 간격으로 점을 다시 놓는다. */
function resample(pts: Point[], count: number): Point[] {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + distance(pts[i - 1], pts[i]));
  const total = at[at.length - 1];
  return Array.from({ length: count }, (_, k) => {
    const want = total * k / (count - 1);
    let i = 1;
    while (i < pts.length - 1 && at[i] < want) i++;
    const t = (want - at[i - 1]) / Math.max(1e-6, at[i] - at[i - 1]);
    return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
  });
}

/** 옮기는 점들을 부드러운 곡선으로 잇는다. */
export function smooth(c: Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 0; i + 1 < c.length; i++) {
    const [a, b, d, e] = [c[i - 1] ?? c[i], c[i], c[i + 1], c[i + 2] ?? c[i + 1]];
    for (let s = 0; s < 6; s++) {
      const t = s / 6, t2 = t * t, t3 = t2 * t;
      const axis = (k: "x" | "y") => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t2 + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t3);
      out.push({ x: axis("x"), y: axis("y") });
    }
  }
  out.push(c[c.length - 1]);
  return out;
}

/** 주변보다 어두운 정도 = 주름일 것 같은 정도 */
function creases(data: Uint8ClampedArray): Float32Array {
  const sum = new Float64Array((SIZE + 1) * (SIZE + 1));
  for (let y = 0; y < SIZE; y++) {
    let row = 0;
    for (let x = 0; x < SIZE; x++) {
      row += data[(y * SIZE + x) * 4 + 1]; // 초록 색이 주름이 가장 잘 보인다.
      sum[(y + 1) * (SIZE + 1) + x + 1] = sum[y * (SIZE + 1) + x + 1] + row;
    }
  }
  const mean = (x: number, y: number, r: number) => {
    const x0 = Math.max(0, x - r), x1 = Math.min(SIZE, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(SIZE, y + r + 1);
    const w = SIZE + 1;
    return (sum[y1 * w + x1] - sum[y0 * w + x1] - sum[y1 * w + x0] + sum[y0 * w + x0]) / ((x1 - x0) * (y1 - y0));
  };
  const out = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) out[y * SIZE + x] = Math.min(20, Math.max(0, mean(x, y, 9) - mean(x, y, 2)));
  return out;
}

/** 어림한 선의 좌우를 살펴, 주름이 가장 뚜렷하게 이어지는 길로 옮긴다. 뚜렷하지 않으면 null */
function follow(ridge: Float32Array, guess: Point[]): Point[] | null {
  const base = resample(guess, 15);
  const offsets = Array.from({ length: 27 }, (_, i) => (i - 13) * 3);
  const value = (p: Point) => ridge[Math.max(0, Math.min(SIZE - 1, Math.round(p.y))) * SIZE + Math.max(0, Math.min(SIZE - 1, Math.round(p.x)))];
  const spots = base.map((p, i) => {
    const a = base[Math.max(0, i - 1)], b = base[Math.min(base.length - 1, i + 1)];
    const length = Math.max(1, distance(a, b));
    const normal = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
    return offsets.map((o) => ({ x: p.x + normal.x * o, y: p.y + normal.y * o }));
  });
  // 옆 점과 갑자기 멀어지지 않도록 벌점을 주며 가장 좋은 길을 고른다.
  let score = spots[0].map(value);
  const back: number[][] = [];
  for (let i = 1; i < spots.length; i++) {
    const choice: number[] = [];
    score = spots[i].map((p, k) => {
      let best = -Infinity, from = 0;
      for (let j = 0; j < offsets.length; j++) {
        const v = score[j] - ((offsets[k] - offsets[j]) / 6) ** 2 * 2;
        if (v > best) [best, from] = [v, j];
      }
      choice[k] = from;
      return best + value(p);
    });
    back.push(choice);
  }
  let k = score.indexOf(Math.max(...score));
  const path = [spots[spots.length - 1][k]];
  for (let i = spots.length - 2; i >= 0; i--) {
    k = back[i][k];
    path.unshift(spots[i][k]);
  }
  const strength = path.reduce((s, p) => s + value(p), 0) / path.length;
  let around = 0;
  for (const column of spots) for (const p of column) around += value(p);
  around /= spots.length * offsets.length;
  return strength > 2.5 && strength > around * 1.6 ? path : null;
}

/** 모델이 칠한 점들을 한 줄의 선으로 바꾼다. 너무 적으면 null */
function trace(mask: Uint8Array, kind: number, guess: Point[]): Point[] | null {
  const seen = new Uint8Array(mask.length);
  const parts: number[][] = [];
  for (let start = 0; start < mask.length; start++) {
    if (seen[start] || mask[start] !== kind) continue;
    const part = [start];
    seen[start] = 1;
    for (let n = 0; n < part.length; n++) {
      const x = part[n] % SIZE, y = (part[n] / SIZE) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, i = ny * SIZE + nx;
        if (nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE && !seen[i] && mask[i] === kind) {
          seen[i] = 1;
          part.push(i);
        }
      }
    }
    parts.push(part);
  }
  parts.sort((a, b) => b.length - a.length);
  if (!parts.length || parts[0].length < 150) return null;
  const kept = parts.filter((x) => x.length > parts[0].length * 0.25);
  const pts = kept.flat().map((i) => ({ x: i % SIZE, y: (i / SIZE) | 0 }));
  // 가장 길게 퍼진 방향으로 줄 세워 구간마다 가운데 점을 낸다.
  const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length, my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  let xx = 0, yy = 0, xy = 0;
  for (const p of pts) {
    xx += (p.x - mx) ** 2;
    yy += (p.y - my) ** 2;
    xy += (p.x - mx) * (p.y - my);
  }
  const angle = Math.atan2(2 * xy, xx - yy) / 2;
  const along = pts.map((p) => (p.x - mx) * Math.cos(angle) + (p.y - my) * Math.sin(angle));
  const low = along.reduce((a, b) => Math.min(a, b)), high = along.reduce((a, b) => Math.max(a, b));
  if (high - low < 60) return null;
  const bins = Array.from({ length: 9 }, () => ({ x: 0, y: 0, n: 0 }));
  pts.forEach((p, i) => {
    const bin = bins[Math.min(8, Math.floor((along[i] - low) / (high - low) * 9))];
    bin.x += p.x;
    bin.y += p.y;
    bin.n++;
  });
  const line = bins.filter((b) => b.n).map((b) => ({ x: b.x / b.n, y: b.y / b.n }));
  if (distance(line[line.length - 1], guess[0]) < distance(line[0], guess[0])) line.reverse();
  return line;
}

/** 모델이 받는 사진의 가로·세로. palm.worker.ts와 같아야 한다. */
const MODEL_SIZE = 384;
let worker: Worker | null = null;
let turn = 0;
const waiting = new Map<number, (mask: Uint8Array | null) => void>();

function stopWorker(): void {
  worker?.terminate();
  worker = null;
  for (const done of waiting.values()) done(null);
  waiting.clear();
}

/** 화면이 멈추지 않게 뒤에서 계산한다. 쓸 수 없거나 너무 오래 걸리면 null */
function ask(pixels?: Uint8ClampedArray): Promise<Uint8Array | null> {
  if (!worker) {
    worker = new Worker(new URL("./palm.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; mask: Uint8Array | null }>) => {
      waiting.get(e.data.id)?.(e.data.mask);
      waiting.delete(e.data.id);
    };
    worker.onerror = stopWorker;
  }
  const id = ++turn;
  return new Promise((resolve) => {
    const timer = pixels ? window.setTimeout(stopWorker, 90_000) : 0;
    waiting.set(id, (mask) => {
      clearTimeout(timer);
      resolve(mask);
    });
    worker!.postMessage({ id, base: document.baseURI, pixels });
  });
}

/** 손금 화면을 열 때 미리 받아 두어, 사진을 찍은 뒤 기다리는 시간을 줄인다. */
export const warmPalm = (): void => void ask();

/** 바로 세운 사진을 모델 크기로 줄여 보내고, 결과를 다시 SIZE 크기로 편다. */
async function segment(work: HTMLCanvasElement): Promise<Uint8Array | null> {
  const small = document.createElement("canvas");
  small.width = small.height = MODEL_SIZE;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(work, 0, 0, MODEL_SIZE, MODEL_SIZE);
  const mask = await ask(ctx.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data);
  if (!mask) return null;
  const full = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    const row = Math.floor(y * MODEL_SIZE / SIZE) * MODEL_SIZE;
    for (let x = 0; x < SIZE; x++) full[y * SIZE + x] = mask[row + Math.floor(x * MODEL_SIZE / SIZE)];
  }
  return full;
}

export type Palm = { lines: Record<LineKey, Point[]>; found: Record<LineKey, Found> };

/** photo 위의 관절 p와 어림한 선 guess를 받아, 같은 좌표의 옮기는 점들을 돌려준다. */
export async function findLines(photo: HTMLCanvasElement, p: Point[], guess: Record<LineKey, Point[]>): Promise<Palm> {
  const { to, from } = align(p);
  const work = document.createElement("canvas");
  work.width = work.height = SIZE;
  const ctx = work.getContext("2d", { willReadFrequently: true })!;
  const [o, x, y] = [to({ x: 0, y: 0 }), to({ x: 1, y: 0 }), to({ x: 0, y: 1 })];
  ctx.setTransform(x.x - o.x, x.y - o.y, y.x - o.x, y.y - o.y, o.x, o.y);
  ctx.drawImage(photo, 0, 0);
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
  const mask = await segment(work);
  let ridge: Float32Array | null = null;
  const palm: Palm = { lines: {} as Palm["lines"], found: {} as Palm["found"] };
  LINE_KEYS.forEach((key, i) => {
    const start = guess[key].map(to);
    const traced = mask && trace(mask, i + 1, start);
    let line = traced || null;
    let found: Found = "model";
    if (!line) {
      line = follow((ridge ??= creases(data)), start);
      found = line ? "crease" : "guess";
    }
    palm.lines[key] = resample(line ?? start, HANDLES).map(from);
    palm.found[key] = found;
  });
  return palm;
}

/** 선 모양이 풀이의 어느 보기에 가까운지. 끊김은 사진으로 믿을 만하게 알 수 없어 사람이 고른다. */
export function suggest(key: LineKey, line: Point[], p: Point[]): number {
  const { to } = align(p);
  const pts = smooth(line).map(to);
  const width = Math.max(1, distance(to(p[5]), to(p[17])));
  if (key === "heart") return pts.slice(1).reduce((s, q, i) => s + distance(pts[i], q), 0) / width >= 0.8 ? 0 : 1;
  if (key === "head") {
    const [thumb, little] = pts[0].x < pts[pts.length - 1].x ? [pts[0], pts[pts.length - 1]] : [pts[pts.length - 1], pts[0]];
    return (little.y - thumb.y) / width > 0.3 ? 1 : 0;
  }
  // 생명선: 가운뎃손가락 쪽으로 넓게 나올수록 크게 감싼 모양
  return Math.max(...pts.map((q) => q.x)) > (to(p[5]).x + to(p[9]).x) / 2 ? 0 : 1;
}
