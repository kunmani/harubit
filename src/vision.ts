import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { Detected, Kind, Mode } from "./vision-core";
import type { Drawing, Stroke } from "./drawing";
import { findLines, LINE_KEYS, smooth, type LineKey, type Palm } from "./palm-lines";

/** 부위마다 0·1·2 세 단계(손 벌림만 0·1). 풀이 문장은 discovery-text.ts가 붙인다. */
export type FaceShape = { shape: number; eyes: number; gap: number; nose: number; mouth: number; brow: number; lips: number; philtrum: number; jaw: number; smile: boolean; upper: number; middle: number; lower: number };
export type HandShape = { spread: number; finger: number; palm: number; ring: number; thumb: number };
export type { Kind };
/** photo는 화면에 잠깐 보여 주는 용도이며 저장하지 않는다. */
export type Scan<T> = { shape: T; drawing: Drawing; photo: string };

const LOAD_FAIL = "분석 도구를 불러오지 못했어요. 처음 한 번은 인터넷이 필요해요. 연결을 확인하고 다시 해 주세요.";

let worker: Worker | null = null;
/** 화면 뒤에서 안 되는 휴대폰이면 true. 그 뒤로는 화면 쪽에서 돌린다. */
let noWorker = false;
let turn = 0;
const waiting = new Map<number, (result: Detected | null) => void>();

function dropWorker(): void {
  noWorker = true;
  worker?.terminate();
  worker = null;
  for (const done of waiting.values()) done(null);
  waiting.clear();
}

function ask(kind: Kind, mode: Mode, bitmap: ImageBitmap | null, time: number): Promise<Detected | null> {
  if (!worker) {
    worker = new Worker(new URL("./vision.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; result: Detected | null }>) => {
      waiting.get(e.data.id)?.(e.data.result);
      waiting.delete(e.data.id);
    };
    worker.onerror = dropWorker;
  }
  const id = ++turn;
  return new Promise((resolve) => {
    const timer = window.setTimeout(dropWorker, 90_000);
    waiting.set(id, (result) => {
      clearTimeout(timer);
      resolve(result);
    });
    worker!.postMessage({ id, base: document.baseURI, kind, mode, time, bitmap }, bitmap ? [bitmap] : []);
  });
}

let local: Promise<ReturnType<typeof import("./vision-core").visionEngine>> | null = null;

/** 화면 쪽에서 돌리는 예비 방법 */
function onScreen() {
  local ??= (async () => {
    const [{ FilesetResolver }, { visionEngine }] = await Promise.all([import("@mediapipe/tasks-vision"), import("./vision-core")]);
    const set = await FilesetResolver.forVisionTasks(new URL("./vision/wasm", document.baseURI).href);
    return visionEngine(document.baseURI, async () => set);
  })().catch((error) => {
    local = null;
    throw error;
  });
  return local;
}

const canUseWorker = () => !noWorker && typeof createImageBitmap === "function";

async function detect(kind: Kind, mode: Mode, source: HTMLCanvasElement | HTMLVideoElement): Promise<Detected> {
  const time = performance.now();
  const tried = canUseWorker();
  if (tried) {
    try {
      const result = await ask(kind, mode, await createImageBitmap(source), time);
      if (result) return result;
    } catch {
      dropWorker();
    }
  }
  let result: Detected;
  try {
    result = await (await onScreen())(kind, mode, source, time);
  } catch {
    // 양쪽 다 안 되면 연결 문제일 수 있어, 다음에는 뒤에서부터 다시 해 본다.
    throw new Error(LOAD_FAIL);
  }
  // 화면 쪽은 되는데 뒤에서만 안 되는 휴대폰이면 그 뒤로는 바로 화면 쪽을 쓴다.
  if (tried) dropWorker();
  return result;
}

/** 고르는 화면을 열 때 뒤에서 미리 준비해 둔다. 화면 쪽 방식은 멈춤이 생기므로 미리 만들지 않는다. */
export const warmVision = (kind: Kind): void => {
  if (canUseWorker()) void ask(kind, "IMAGE", null, 0).catch(dropWorker);
};

/** 카메라 사진은 너무 커서 오래된 휴대폰이 멈출 수 있어, 긴 쪽을 1280으로 줄인다. 찍은 방향도 바로잡힌다. */
export function loadPhoto(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    const fail = () => { URL.revokeObjectURL(url); reject(new Error("사진을 열 수 없어요. 다시 선택해 주세요.")); };
    image.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return fail();
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas);
    };
    image.onerror = fail;
    image.src = url;
  });
}

/** 인식 결과의 좌표는 가로·세로를 각각 0~1로 본 값이라, 사진 크기를 곱해야 모양이 비뚤어지지 않는다. */
type Point = { x: number; y: number };
type Size = { width: number; height: number };
const toPixels = (points: NormalizedLandmark[], size: Size): Point[] => points.map((p) => ({ x: p.x * size.width, y: p.y * size.height }));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** 두 기준값 사이면 1(가운데). 기준은 공개 시험 사진으로 잡은 값이라 실제 사진을 더 모으며 다듬는다. */
const level = (value: number, low: number, high: number) => (value < low ? 0 : value > high ? 2 : 1);

const line = (part: string, pts: Point[], label?: string): Stroke => ({ part, pts: pts.flatMap((p) => [p.x, p.y]), label });
const pick = (p: Point[], indexes: number[]) => indexes.map((i) => p[i]);

function faceStrokes(p: Point[]): Stroke[] {
  const left = Math.min(...p.map((q) => q.x)), right = Math.max(...p.map((q) => q.x));
  // 삼정 선: 이마 위 · 눈썹 사이 · 코끝 아래 · 턱
  const across = (i: number) => [{ x: left, y: p[i].y }, { x: right, y: p[i].y }];
  return [
    line("shape", pick(p, [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10])),
    line("brow", pick(p, [70, 63, 105, 66, 107])), line("brow", pick(p, [336, 296, 334, 293, 300])),
    line("eyes", pick(p, [33, 160, 158, 133, 153, 144, 33])), line("eyes", pick(p, [362, 385, 387, 263, 373, 380, 362])),
    line("nose", pick(p, [168, 6, 197, 195, 5, 4])), line("nose", pick(p, [98, 97, 2, 326, 327])),
    line("mouth", pick(p, [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 61])),
    line("philtrum", pick(p, [2, 0])), line("jaw", pick(p, [172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397])),
    line("third", across(10)), line("third", across(9), "상정"), line("third", across(2), "중정"), line("third", across(152), "하정"),
  ];
}

/** 손 관절 위치에서 선이 있을 만한 곳을 어림한다. 사진을 찍은 뒤에는 palm-lines가 실제 선을 찾는다. */
function handStrokes(p: Point[]): Stroke[] {
  const curve = (a: Point, b: Point, c: Point) => Array.from({ length: 13 }, (_, i) => mix(mix(a, b, i / 12), mix(b, c, i / 12), i / 12));
  const outer = (q: Point) => ({ x: q.x + (p[17].x - p[13].x) * 0.45, y: q.y + (p[17].y - p[13].y) * 0.45 });
  const start = mix(p[5], p[2], 0.45);
  return [
    ...[[0, 1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20], [0, 5, 9, 13, 17, 0]].map((ids) => line("outline", pick(p, ids))),
    line("thumb", pick(p, [1, 2, 3, 4])),
    line("heart", curve(outer(mix(p[17], p[0], 0.22)), mix(p[13], p[0], 0.27), mix(mix(p[5], p[9], 0.5), p[0], 0.13)), "감정선"),
    line("head", curve(mix(p[17], p[0], 0.52), mix(p[9], p[0], 0.42), start), "두뇌선"),
    line("life", curve(start, mix(p[9], p[0], 0.58), mix(p[0], p[1], 0.3)), "생명선"),
  ];
}

/** 윤곽 둘레만 잘라 작은 사진을 만들고, 그 사진 좌표(가로 1000)로 윤곽을 옮긴다. */
function frame(source: HTMLCanvasElement, p: Point[], strokes: Stroke[], margin: number): { drawing: Drawing; photo: string } {
  const xs = p.map((q) => q.x), ys = p.map((q) => q.y);
  const pad = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * margin;
  const x = Math.max(0, Math.min(...xs) - pad), y = Math.max(0, Math.min(...ys) - pad * 1.4);
  const width = Math.max(1, Math.min(source.width, Math.max(...xs) + pad) - x);
  const height = Math.max(1, Math.min(source.height, Math.max(...ys) + pad) - y);
  const scale = 1000 / width;
  const crop = document.createElement("canvas");
  crop.width = Math.min(720, Math.round(width));
  crop.height = Math.max(1, Math.round(height * crop.width / width));
  crop.getContext("2d")?.drawImage(source, x, y, width, height, 0, 0, crop.width, crop.height);
  return {
    photo: crop.toDataURL("image/jpeg", 0.85),
    drawing: {
      w: 1000, h: Math.round(height * scale),
      strokes: strokes.map((s) => ({ ...s, pts: s.pts.map((v, i) => Math.round((v - (i % 2 ? y : x)) * scale)) })),
    },
  };
}

function faceShape(landmarks: NormalizedLandmark[], smiles: number[], size: Size): FaceShape {
  const p = toPixels(landmarks, size);
  const d = (a: number, b: number) => distance(p[a], p[b]);
  const width = Math.max(1, d(234, 454));
  const height = Math.max(1, d(10, 152));
  if (width < 110) throw new Error("얼굴이 너무 작게 찍혔어요. 조금 더 가까이에서 다시 찍어 주세요.");
  const [left, right] = [d(1, 234), d(1, 454)];
  if (Math.min(left, right) / Math.max(1, left, right) < 0.55) throw new Error("고개가 옆으로 돌아가 있어요. 정면을 보고 다시 찍어 주세요.");
  const eye = Math.max(1, (d(33, 133) + d(362, 263)) / 2);
  // 삼정: 이마·코·입턱 길이를 흔한 비율(0.21 : 0.38 : 0.41)에 견준다. 인식 점이 머리선보다 아래라 이마 몫이 작다.
  const thirds = [d(10, 9), d(9, 2), d(2, 152)];
  const all = Math.max(1, thirds[0] + thirds[1] + thirds[2]);
  const third = (i: number, usual: number) => level(thirds[i] / all / usual, 0.95, 1.05);
  return {
    shape: level(width / height, 0.8, 0.86),
    eyes: level((d(159, 145) + d(386, 374)) / 2 / eye, 0.24, 0.32),
    gap: level(d(133, 362) / eye, 1.15, 1.35),
    nose: level(d(168, 2) / height, 0.27, 0.31),
    mouth: level(d(61, 291) / width, 0.41, 0.5),
    brow: level((d(105, 159) + d(334, 386)) / 2 / height, 0.093, 0.108),
    // 새 항목의 기준은 공개 시험 사진(얼굴 9장)의 값으로 잡은 1차 값이다.
    lips: level((d(0, 13) + d(14, 17)) / height, 0.072, 0.092),
    philtrum: level(d(2, 0) / height, 0.059, 0.075),
    jaw: level(d(172, 397) / width, 0.8, 0.84),
    smile: smiles.reduce((sum, score) => sum + score, 0) / Math.max(1, smiles.length) > 0.3,
    upper: third(0, 0.21), middle: third(1, 0.38), lower: third(2, 0.41),
  };
}

/** 카메라 화면 위에 그릴 윤곽(화면 좌표). 못 찾으면 null */
export async function liveStrokes(kind: Kind, video: HTMLVideoElement): Promise<Stroke[] | null> {
  const size = { width: video.videoWidth, height: video.videoHeight };
  const { landmarks: found } = await detect(kind, "VIDEO", video);
  if (!found) return null;
  const p = toPixels(found, size);
  return kind === "face" ? faceStrokes(p) : handStrokes(p);
}

export async function readFace(image: HTMLCanvasElement): Promise<Scan<FaceShape>> {
  const { landmarks, smiles } = await detect("face", "IMAGE", image);
  if (!landmarks) throw new Error("얼굴을 찾지 못했어요. 얼굴이 잘 보이게 밝은 곳에서 다시 찍어 주세요.");
  const shape = faceShape(landmarks, smiles, image);
  const p = toPixels(landmarks, image);
  return { shape, ...frame(image, p, faceStrokes(p), 0.14) };
}

/** 찾은 손금. lines·marks(관절)는 drawing과 같은 좌표다. */
export type HandScan = Scan<HandShape> & { turn: number; palm: Palm; marks: Point[] };

export async function readHand(image: HTMLCanvasElement): Promise<HandScan> {
  const { landmarks: found } = await detect("hand", "IMAGE", image);
  if (!found) throw new Error("손을 찾지 못했어요. 손바닥 전체가 보이게 다시 찍어 주세요.");
  const p = toPixels(found, image);
  const d = (a: number, b: number) => distance(p[a], p[b]);
  const length = (base: number) => d(base, base + 1) + d(base + 1, base + 2) + d(base + 2, base + 3);
  // 네 손가락 가운데 하나라도 접혀 있으면 길이를 잴 수 없다.
  if ([5, 9, 13, 17].some((base) => d(base, base + 3) / Math.max(1, length(base)) < 0.82))
    throw new Error("손가락이 접혀 있어요. 손가락을 쭉 펴고 손바닥이 보이게 다시 찍어 주세요.");
  // 손바닥 길이(손목→가운뎃손가락 뿌리)를 기준으로 재서, 손을 돌려 찍어도 같은 값이 나온다.
  const reach = Math.max(1, d(0, 9));
  const shape: HandShape = {
    spread: d(4, 20) / reach > 1.5 ? 1 : 0,
    finger: level(length(9) / reach, 1.08, 1.22),
    palm: level(d(5, 17) / reach, 0.68, 0.78),
    ring: level(length(13) / Math.max(1, length(5)), 0.97, 1.04),
    thumb: level(length(1) / reach, 0.98, 1.17),
  };
  // 손목에서 본 검지와 새끼손가락의 도는 방향. 손바닥이면 오른손은 음수, 왼손은 양수다(좌우를 뒤집지 않은 사진 기준).
  const turn = Math.sign((p[5].x - p[0].x) * (p[17].y - p[0].y) - (p[5].y - p[0].y) * (p[17].x - p[0].x));
  const strokes = handStrokes(p);
  const guess = Object.fromEntries(LINE_KEYS.map((key) => {
    const { pts } = strokes.find((s) => s.part === key)!;
    return [key, Array.from({ length: pts.length / 2 }, (_, i) => ({ x: pts[i * 2], y: pts[i * 2 + 1] }))];
  })) as Record<LineKey, Point[]>;
  const palm = await findLines(image, p, guess);
  for (const s of strokes) if ((LINE_KEYS as string[]).includes(s.part)) s.pts = smooth(palm.lines[s.part as LineKey]).flatMap((q) => [q.x, q.y]);
  // 옮기는 점과 관절도 사진을 자를 때 함께 옮긴 뒤 따로 빼낸다.
  const extra = [...LINE_KEYS.map((key) => line(`handle-${key}`, palm.lines[key])), line("marks", p)];
  const framed = frame(image, p, [...strokes, ...extra], 0.1);
  const take = (part: string): Point[] => {
    const { pts } = framed.drawing.strokes.find((s) => s.part === part)!;
    return Array.from({ length: pts.length / 2 }, (_, i) => ({ x: pts[i * 2], y: pts[i * 2 + 1] }));
  };
  for (const key of LINE_KEYS) palm.lines[key] = take(`handle-${key}`);
  const marks = take("marks");
  framed.drawing.strokes = framed.drawing.strokes.slice(0, strokes.length);
  return { shape, turn, palm, marks, ...framed };
}
