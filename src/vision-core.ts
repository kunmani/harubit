/** 얼굴·손 찾기 도구를 만들고 돌린다. 화면 뒤(vision.worker)와, 그것이 안 되는 휴대폰의 화면 쪽에서 함께 쓴다. */
import { FaceLandmarker, HandLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";

export type Kind = "face" | "hand";
export type Mode = "IMAGE" | "VIDEO";
export type Detected = { landmarks: NormalizedLandmark[] | null; smiles: number[] };
export type Fileset = Parameters<typeof HandLandmarker.createFromOptions>[0];

/** 그래픽 가속이 안 되는 휴대폰에서는 일반 방식으로 다시 만든다. */
const prepare = <T>(make: (delegate: "GPU" | "CPU") => Promise<T>): Promise<T> => make("GPU").catch(() => make("CPU"));

/** fileset은 도구를 하나 만들기 직전마다 부른다. */
export function visionEngine(base: string, fileset: () => Promise<Fileset>) {
  const asset = (path: string) => new URL(`vision/${path}`, base).href;
  let face: FaceLandmarker | null = null;
  let hand: HandLandmarker | null = null;
  const modes: Partial<Record<Kind, Mode>> = {};

  async function task(kind: Kind, mode: Mode) {
    if (kind === "face") {
      face ??= await prepare(async (delegate) => FaceLandmarker.createFromOptions(await fileset(), {
        baseOptions: { modelAssetPath: asset("face_landmarker.task"), delegate },
        runningMode: "IMAGE", outputFaceBlendshapes: true, numFaces: 1,
        minFaceDetectionConfidence: 0.45, minFacePresenceConfidence: 0.45,
      }));
    } else {
      // 손은 그래픽 가속을 쓰면 가까이 찍은 손을 놓치는 일이 있어 일반 방식만 쓴다.
      hand ??= await HandLandmarker.createFromOptions(await fileset(), {
        baseOptions: { modelAssetPath: asset("hand_landmarker.task"), delegate: "CPU" },
        runningMode: "IMAGE", numHands: 1, minHandDetectionConfidence: 0.45, minHandPresenceConfidence: 0.45,
      });
    }
    const made = kind === "face" ? face! : hand!;
    if ((modes[kind] ?? "IMAGE") !== mode) {
      await made.setOptions({ runningMode: mode });
      modes[kind] = mode;
    }
  }

  /** source가 없으면 도구만 만들어 둔다. */
  // 겹쳐 부르면 도구를 두 번 만들다 실패할 수 있어 준비는 차례로 한다.
  let queue: Promise<unknown> = Promise.resolve();
  return async function detect(kind: Kind, mode: Mode, source: TexImageSource | null, time: number): Promise<Detected> {
    const ready = queue.then(() => task(kind, mode));
    queue = ready.catch(() => {});
    await ready;
    if (!source) return { landmarks: null, smiles: [] };
    if (kind === "hand") {
      const found = mode === "VIDEO" ? hand!.detectForVideo(source, time) : hand!.detect(source);
      return { landmarks: found.landmarks[0] ?? null, smiles: [] };
    }
    const found = mode === "VIDEO" ? face!.detectForVideo(source, time) : face!.detect(source);
    const smiles = found.faceBlendshapes?.[0]?.categories.filter((c) => c.categoryName === "mouthSmileLeft" || c.categoryName === "mouthSmileRight") ?? [];
    return { landmarks: found.faceLandmarks[0] ?? null, smiles: smiles.map((c) => c.score) };
  };
}
