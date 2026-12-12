/** 카메라 화면에 얼굴·손 윤곽을 따라 그리며 찍는다. */
import { button, h } from "./ui";
import { liveStrokes, type Kind } from "./vision";
import type { Stroke } from "./drawing";

export function liveCamera(kind: Kind, onShot: (photo: HTMLCanvasElement) => void, onClose: () => void, onFail: () => void): HTMLElement {
  const video = h("video", { muted: true, playsInline: true, autoplay: true });
  const overlay = h("canvas", { class: "camera-lines" });
  const status = h("p", { class: "camera-status" }, "카메라를 여는 중…");
  status.setAttribute("aria-live", "polite");
  const stage = h("div", { class: kind === "face" ? "camera-stage mirror" : "camera-stage" }, video, overlay);
  let stream: MediaStream | null = null;
  let timer = 0;
  let done = false;
  let request = 0;
  let facing: "user" | "environment" = kind === "face" ? "user" : "environment";

  const stop = () => {
    done = true;
    request++;
    removeEventListener("hashchange", stop);
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    document.removeEventListener("visibilitychange", hidden);
  };
  const hidden = () => { if (document.hidden) { stop(); onClose(); } };

  const shot = button("찍기", () => {
    if (!video.videoWidth) return;
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const photo = h("canvas", { width: Math.round(video.videoWidth * scale), height: Math.round(video.videoHeight * scale) });
    photo.getContext("2d")!.drawImage(video, 0, 0, photo.width, photo.height);
    stop();
    onShot(photo);
  }, "btn big");
  shot.disabled = true;

  function paint(strokes: Stroke[] | null): void {
    const ctx = overlay.getContext("2d")!;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    ctx.lineWidth = Math.max(2, overlay.width / 220);
    ctx.lineJoin = "round";
    if (kind === "face" && strokes) paintZones(ctx, strokes);
    for (const s of strokes ?? []) {
      // 손금선은 여기서는 어림일 뿐이라 그리지 않는다. 찍은 뒤에 실제 선을 찾는다.
    if (["third", "philtrum", "jaw", "thumb", "heart", "head", "life"].includes(s.part)) continue;
      ctx.strokeStyle = "#5ef2c2";
      ctx.beginPath();
      for (let i = 0; i + 1 < s.pts.length; i += 2) ctx[i ? "lineTo" : "moveTo"](s.pts[i], s.pts[i + 1]);
      ctx.stroke();
    }
  }

  /** 얼굴의 삼정(초년·중년·말년) 구역을 은은한 금빛 테두리로 표시한다. */
  function paintZones(ctx: CanvasRenderingContext2D, strokes: Stroke[]): void {
    const lines = strokes.filter((s) => s.part === "third"); // 이마 끝 · 눈썹 · 코끝 · 턱
    if (lines.length < 4) return;
    const size = Math.max(14, overlay.width / 30);
    const mirrored = stage.classList.contains("mirror");
    ctx.save();
    ctx.lineWidth = Math.max(2, overlay.width / 260);
    ctx.font = `800 ${size}px sans-serif`;
    ["상정 · 초년", "중정 · 중년", "하정 · 말년"].forEach((label, i) => {
      const [left, top, right] = lines[i].pts;
      const bottom = lines[i + 1].pts[1];
      ctx.shadowColor = "#ffd86b";
      ctx.shadowBlur = size * 0.8;
      ctx.strokeStyle = "#ffd86b";
      ctx.fillStyle = "rgb(255 216 107 / 0.1)";
      ctx.beginPath();
      ctx.rect(left, top + 3, right - left, Math.max(1, bottom - top - 6));
      ctx.fill();
      ctx.stroke();
      // 앞 카메라는 화면을 좌우로 뒤집어 보여 주므로 글자는 미리 한 번 더 뒤집는다.
      ctx.save();
      ctx.shadowColor = "#000";
      ctx.shadowBlur = 4;
      ctx.fillStyle = "#fff1b8";
      ctx.translate(mirrored ? right : left, (top + bottom) / 2);
      if (mirrored) ctx.scale(-1, 1);
      ctx.fillText(label, size * 0.3, size * 0.35);
      ctx.restore();
    });
    ctx.restore();
  }

  const tick = async () => {
    if (done) return;
    // 다른 화면으로 가면 카메라를 끈다.
    if (!stage.isConnected) return stop();
    if (video.videoWidth) {
      if (overlay.width !== video.videoWidth) [overlay.width, overlay.height] = [video.videoWidth, video.videoHeight];
      shot.disabled = false;
      try {
        const strokes = await liveStrokes(kind, video);
        if (done) return;
        paint(strokes);
        status.textContent = strokes
          ? `${kind === "face" ? "얼굴" : "손"}을 찾았어요. 「찍기」를 눌러 주세요.`
          : kind === "face" ? "얼굴을 화면 가운데에 맞춰 주세요." : "손바닥을 펴서 화면에 맞춰 주세요.";
      } catch {
        // 윤곽 도구를 못 받아도 찍기는 할 수 있다.
        status.textContent = "윤곽 표시는 쉬고 있어요. 그대로 찍어 주세요.";
      }
    }
    if (!done && stage.isConnected) timer = window.setTimeout(() => void tick(), 120);
  };

  async function open(): Promise<void> {
    const mine = ++request;
    // 전체 화면 창으로 열어 아래 메뉴가 「찍기」를 가리지 않게 한다.
    if (!box.open && box.isConnected) box.showModal();
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
    shot.disabled = true;
    change.disabled = true;
    try {
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } } });
      if (done || mine !== request) {
        next.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = next;
    } catch {
      if (done || mine !== request) return;
      stop();
      return onFail();
    } finally {
      if (mine === request && !done) change.disabled = false;
    }
    stage.classList.toggle("mirror", facing === "user");
    video.srcObject = stream;
    await video.play().catch(() => {});
  }

  const change = button("앞·뒤 카메라 바꾸기", () => {
    facing = facing === "user" ? "environment" : "user";
    void open();
  }, "btn camera-btn");
  const box = h("dialog", { class: "camera" },
    h("div", { class: "camera-top" },
      h("h2", {}, kind === "face" ? "얼굴을 맞춰 주세요" : "손바닥을 맞춰 주세요"),
      button("닫기", () => { stop(); onClose(); }, "btn camera-btn")),
    stage, status,
    h("div", { class: "camera-bottom" },
      shot,
      change));
  box.setAttribute("aria-label", "사진 찍기");
  // 휴대폰의 뒤로 버튼으로 닫아도 카메라를 끈다.
  box.oncancel = () => { stop(); onClose(); };

  document.addEventListener("visibilitychange", hidden);
  addEventListener("hashchange", stop);
  // 화면에 붙은 다음에 창을 연다.
  queueMicrotask(() => void open().then(() => { if (!done) void tick(); }));

  return box;
}
