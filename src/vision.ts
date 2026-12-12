import type { FaceLandmarkerResult, HandLandmarkerResult, NormalizedLandmark } from "@mediapipe/tasks-vision";

/** 부위마다 0·1·2 세 단계(손 벌림만 0·1). 풀이 문장은 discovery-text.ts가 붙인다. */
export type FaceShape = { shape: number; eyes: number; gap: number; nose: number; mouth: number; brow: number; smile: boolean };
export type HandShape = { spread: number; finger: number; palm: number; ring: number };

type VisionModule = typeof import("@mediapipe/tasks-vision");
let vision: VisionModule | null = null;
let fileset: Awaited<ReturnType<VisionModule["FilesetResolver"]["forVisionTasks"]>> | null = null;
let faceTask: import("@mediapipe/tasks-vision").FaceLandmarker | null = null;
let handTask: import("@mediapipe/tasks-vision").HandLandmarker | null = null;

const LOAD_FAIL = "분석 도구를 불러오지 못했어요. 처음 한 번은 인터넷이 필요해요. 연결을 확인하고 다시 해 주세요.";
const asset = (path: string) => new URL(`./vision/${path}`, document.baseURI).href;

async function runtime(): Promise<{ vision: VisionModule; fileset: NonNullable<typeof fileset> }> {
  vision ??= await import("@mediapipe/tasks-vision");
  fileset ??= await vision.FilesetResolver.forVisionTasks(asset("wasm"));
  return { vision, fileset };
}

/** 그래픽 가속이 안 되는 휴대폰에서는 일반 방식으로 다시 만든다. */
async function prepare<T>(make: (delegate: "GPU" | "CPU") => Promise<T>): Promise<T> {
  try {
    return await make("GPU").catch(() => make("CPU"));
  } catch {
    throw new Error(LOAD_FAIL);
  }
}

/** 카메라 사진은 너무 커서 오래된 휴대폰이 멈출 수 있어, 긴 쪽을 1280으로 줄인다. 찍은 방향도 바로잡힌다. */
function imageFrom(file: File): Promise<HTMLCanvasElement> {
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
const toPixels = (points: NormalizedLandmark[], size: HTMLCanvasElement) => points.map((p) => ({ x: p.x * size.width, y: p.y * size.height }));
type Point = { x: number; y: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** 두 기준값 사이면 1(가운데). 기준은 공개 시험 사진으로 잡은 값이라 실제 사진을 더 모으며 다듬는다. */
const level = (value: number, low: number, high: number) => (value < low ? 0 : value > high ? 2 : 1);

function faceShape(result: FaceLandmarkerResult, size: HTMLCanvasElement): FaceShape {
  const p = toPixels(result.faceLandmarks[0], size);
  const d = (a: number, b: number) => distance(p[a], p[b]);
  const width = Math.max(1, d(234, 454));
  const height = Math.max(1, d(10, 152));
  if (width < 110) throw new Error("얼굴이 너무 작게 찍혔어요. 조금 더 가까이에서 다시 찍어 주세요.");
  const [left, right] = [d(1, 234), d(1, 454)];
  if (Math.min(left, right) / Math.max(1, left, right) < 0.55) throw new Error("고개가 옆으로 돌아가 있어요. 정면을 보고 다시 찍어 주세요.");
  const eye = Math.max(1, (d(33, 133) + d(362, 263)) / 2);
  const smiles = result.faceBlendshapes[0]?.categories.filter((c) => c.categoryName === "mouthSmileLeft" || c.categoryName === "mouthSmileRight") ?? [];
  return {
    shape: level(width / height, 0.8, 0.86),
    eyes: level((d(159, 145) + d(386, 374)) / 2 / eye, 0.24, 0.32),
    gap: level(d(133, 362) / eye, 1.15, 1.35),
    nose: level(d(168, 2) / height, 0.27, 0.31),
    mouth: level(d(61, 291) / width, 0.41, 0.5),
    brow: level((d(105, 159) + d(334, 386)) / 2 / height, 0.093, 0.108),
    smile: smiles.reduce((sum, c) => sum + c.score, 0) / Math.max(1, smiles.length) > 0.3,
  };
}

export async function readFace(file: File): Promise<FaceShape> {
  const { vision: v, fileset: wasm } = await runtime().catch(() => { throw new Error(LOAD_FAIL); });
  faceTask ??= await prepare((delegate) => v.FaceLandmarker.createFromOptions(wasm, {
    baseOptions: { modelAssetPath: asset("face_landmarker.task"), delegate },
    runningMode: "IMAGE", outputFaceBlendshapes: true, numFaces: 1,
    minFaceDetectionConfidence: 0.45, minFacePresenceConfidence: 0.45,
  }));
  const image = await imageFrom(file);
  const result = faceTask.detect(image);
  if (!result.faceLandmarks.length) throw new Error("얼굴을 찾지 못했어요. 얼굴이 잘 보이게 밝은 곳에서 다시 찍어 주세요.");
  return faceShape(result, image);
}

export async function readHand(file: File): Promise<HandShape> {
  const { vision: v, fileset: wasm } = await runtime().catch(() => { throw new Error(LOAD_FAIL); });
  handTask ??= await prepare((delegate) => v.HandLandmarker.createFromOptions(wasm, {
    baseOptions: { modelAssetPath: asset("hand_landmarker.task"), delegate },
    runningMode: "IMAGE", numHands: 1, minHandDetectionConfidence: 0.45, minHandPresenceConfidence: 0.45,
  }));
  const image = await imageFrom(file);
  const result: HandLandmarkerResult = handTask.detect(image);
  if (!result.landmarks[0]) throw new Error("손을 찾지 못했어요. 손바닥 전체가 보이게 다시 찍어 주세요.");
  const p = toPixels(result.landmarks[0], image);
  const d = (a: number, b: number) => distance(p[a], p[b]);
  const length = (base: number) => d(base, base + 1) + d(base + 1, base + 2) + d(base + 2, base + 3);
  // 네 손가락 가운데 하나라도 접혀 있으면 길이를 잴 수 없다.
  if ([5, 9, 13, 17].some((base) => d(base, base + 3) / Math.max(1, length(base)) < 0.82))
    throw new Error("손가락이 접혀 있어요. 손가락을 쭉 펴고 손바닥이 보이게 다시 찍어 주세요.");
  // 손바닥 길이(손목→가운뎃손가락 뿌리)를 기준으로 재서, 손을 돌려 찍어도 같은 값이 나온다.
  const palm = Math.max(1, d(0, 9));
  return {
    spread: d(4, 20) / palm > 1.5 ? 1 : 0,
    finger: level(length(9) / palm, 1.08, 1.22),
    palm: level(d(5, 17) / palm, 0.68, 0.78),
    ring: level(length(13) / Math.max(1, length(5)), 0.97, 1.04),
  };
}
