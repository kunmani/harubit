/** 얼굴·손 찾기를 화면과 분리해 돌린다. 처음 준비할 때 화면이 멈추지 않는다. */
import { FilesetResolver } from "@mediapipe/tasks-vision";
import { visionEngine, type Kind, type Mode } from "./vision-core";

type Ask = { id: number; base: string; kind: Kind; mode: Mode; time: number; bitmap: ImageBitmap | null };
type Scope = { ModuleFactory?: unknown };

let engine: ReturnType<typeof visionEngine> | null = null;
let factory: unknown = null;

function create(base: string) {
  return visionEngine(base, async () => {
    const set = await FilesetResolver.forVisionTasks(new URL("vision/wasm", base).href);
    // 모듈 작업 공간에서는 도구의 불러오기 방식(importScripts)이 막혀 있어, 여기서 읽어 넣어 준다.
    if (!factory) {
      (0, eval)(await (await fetch(set.wasmLoaderPath)).text());
      factory = (self as Scope).ModuleFactory;
      if (!factory) throw new Error("도구를 읽지 못했습니다");
    }
    (self as Scope).ModuleFactory = factory;
    return { ...set, wasmLoaderPath: "" };
  });
}

// 한 번에 하나씩 처리해야 방식(사진·실시간)이 섞이지 않는다.
let queue = Promise.resolve();
self.onmessage = (e: MessageEvent<Ask>) => {
  const { id, base, kind, mode, time, bitmap } = e.data;
  queue = queue.then(async () => {
    try {
      engine ??= create(base);
      self.postMessage({ id, result: await engine(kind, mode, bitmap, time) });
    } catch (error) {
      console.warn("화면 뒤에서 얼굴·손 찾기를 쓰지 못합니다", error);
      self.postMessage({ id, result: null });
    } finally {
      bitmap?.close();
    }
  });
};
