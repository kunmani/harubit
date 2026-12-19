/** 「빛 받기」의 소리와 화면 효과 — 소리는 파일 없이 휴대폰이 직접 만든다. */
import { moonPath, type Fall } from "./light-card";
import { state } from "./store";

let audio: AudioContext | null = null;

/** 누르는 순간에 불러야 휴대폰이 소리를 허락한다. */
export function wakeSound(): void {
  if (!state.lightSound) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    audio = null;
  }
}

function tone(freq: number, at: number, length: number, volume: number): void {
  if (!audio || !state.lightSound) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + length + 0.05);
}

export const bell = (freq: number, at = 0, volume = 0.12): void => {
  tone(freq, at, 1.6, volume);
  tone(freq * 2.76, at, 0.5, volume * 0.18);
};

export const buzz = (pattern: number | number[]): void => {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern);
};

type Point = { x: number; y: number };
type Spark = Point & { vx: number; vy: number; r: number; life: number; color: string };
type Flake = Point & { v: number; r: number; p: number; color: string };

const sprites = new Map<string, HTMLCanvasElement>();
/** 별 그림은 색마다 한 번만 그려 두고 찍는다. */
function sprite(color: string): HTMLCanvasElement {
  let c = sprites.get(color);
  if (c) return c;
  c = Object.assign(document.createElement("canvas"), { width: 96, height: 96 });
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.shadowColor = "#ffb44d";
  g.shadowBlur = 16;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, d = i % 2 ? 11 : 32;
    g.lineTo(48 + Math.cos(a) * d, 48 + Math.sin(a) * d);
  }
  g.fill();
  sprites.set(color, c);
  return c;
}

export type Fx = {
  charge: number;
  /** 빛을 받은 뒤에는 별과 빛줄기를 그리지 않는다. */
  done: boolean;
  fall: Fall;
  /** 저녁에는 가운데 별 대신 달이 뜬다. */
  moon: boolean;
  burst: (from: Point) => void;
};

/**
 * 별 셋·빛줄기·터지는 빛·특별한 날의 장식을 화면 전체 그림판에 그린다.
 * anchor는 별이 놓일 자리와 캐릭터의 가운데를 화면 좌표로 알려 준다.
 */
export function startFx(canvas: HTMLCanvasElement, anchor: () => { stars: DOMRect; heart: Point } | null, tick: (dt: number) => void): Fx {
  const ctx = canvas.getContext("2d");
  let sparks: Spark[] = [], flakes: Flake[] = [];
  let comet = 0, flash = 0, last = 0, seen = false;
  const fx: Fx = {
    charge: 0, done: false, fall: null, moon: false,
    burst(from) {
      flash = 1;
      for (let i = 0; i < 60; i++) {
        const a = Math.random() * Math.PI * 2, v = 0.08 + Math.random() * 0.4;
        sparks.push({ ...from, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.1, r: 3 + Math.random() * 8, life: 1, color: ["#ffb23e", "#ff8f5e", "#8f78f0", "#ffffff"][i % 4] });
      }
    },
  };
  const star = (x: number, y: number, r: number, color: string, alpha: number) => {
    ctx!.globalAlpha = Math.max(0, alpha);
    ctx!.drawImage(sprite(color), x - r * 1.5, y - r * 1.5, r * 3, r * 3);
    ctx!.globalAlpha = 1;
  };

  const crescent = new Path2D(moonPath(5));
  const drawMoon = (x: number, y: number, r: number, color: string) => {
    ctx!.save();
    ctx!.translate(x, y);
    ctx!.rotate(-0.4);
    ctx!.scale(r / 66, r / 66);
    ctx!.translate(-90, -70);
    ctx!.fillStyle = color;
    ctx!.shadowColor = "#ffb44d";
    ctx!.shadowBlur = 24;
    ctx!.fill(crescent);
    ctx!.restore();
  };

  function frame(now: number): void {
    // 화면에서 사라지면 그만 그린다.
    if (canvas.isConnected) seen = true;
    else if (seen) return;
    const dt = Math.min(50, now - last || 16);
    last = now;
    tick(dt);
    requestAnimationFrame(frame);
    if (!ctx || !seen) return;
    const width = canvas.clientWidth, height = canvas.clientHeight, ratio = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const at = fx.done ? null : anchor();
    if (at) {
      const { stars: box, heart } = at;
      const mid = { x: box.left + box.width / 2, y: box.top + box.height * 0.35 };
      const places = [{ x: mid.x - box.width * 0.3, y: mid.y + 14, r: 13 }, { ...mid, r: 20 }, { x: mid.x + box.width * 0.3, y: mid.y + 14, r: 13 }];
      // 첫 장면: 별똥별이 날아와 가운데 별이 된다.
      if (comet < 1) {
        comet = Math.min(1, comet + dt / 900);
        for (let i = 14; i >= 0; i--) {
          const k = Math.max(0, comet - i * 0.022);
          star(width + 30 - (width + 30 - mid.x) * k, -30 + (mid.y + 30) * k * k, 16 - i, "#ffffff", 1 - i / 15);
        }
        if (comet >= 1) bell(1319, 0, 0.06);
      }
      const lit = Math.min(3, Math.floor(fx.charge * 3 + 0.02));
      places.forEach((s, i) => {
        const part = Math.max(0, Math.min(1, fx.charge * 3 - i));
        if (part) {
          const g = ctx.createLinearGradient(s.x, s.y, heart.x, heart.y);
          g.addColorStop(0, `rgba(255,255,255,${0.9 * part})`);
          g.addColorStop(1, "rgba(255,214,110,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(heart.x - 46, heart.y + 40);
          ctx.lineTo(heart.x + 46, heart.y + 40);
          ctx.fill();
        }
        if (i === 1 && comet < 1) return;
        const on = i < lit;
        if (i === 1 && fx.moon) return drawMoon(s.x, s.y, on ? 29 : 25, on ? "#ffb23e" : "#fff3c4");
        star(s.x, s.y, s.r * (on ? 1.3 + Math.sin(now / 120 + i) * 0.1 : 1 + Math.sin(now / 600 + i * 2) * 0.05), on ? "#ffb23e" : "#ffffff", 1);
      });
    }

    sparks = sparks.filter((s) => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 0.00016 * dt;
      s.life -= dt / 1900;
      if (s.life > 0) star(s.x, s.y, s.r, s.color, s.life);
      return s.life > 0;
    });

    const kind = fx.done ? fx.fall : null;
    if (!kind) flakes = [];
    else {
      if (flakes.length < (kind === "moon" ? 14 : 36) && Math.random() < 0.25)
        flakes.push({ x: Math.random() * width, y: -10, v: 0.04 + Math.random() * 0.07, r: 3 + Math.random() * 4, p: Math.random() * 6, color: ["#ee6fa0", "#ffb23e", "#8f78f0", "#4cc3a0"][Math.floor(Math.random() * 4)] });
      // 장식은 글자를 가리지 않게 카드 둘레(위·양옆)에서만 보인다.
      const card = canvas.parentElement?.querySelector(".light-card")?.getBoundingClientRect();
      flakes = flakes.filter((f) => {
        f.y += f.v * dt;
        const x = f.x + Math.sin(now / 700 + f.p) * 14;
        if (card && x > card.left && x < card.right && f.y > card.top && f.y < card.bottom) return f.y < height;
        if (kind === "moon") star(x, f.y, f.r * 1.3, "#ffd45c", 0.85);
        else {
          ctx.save();
          ctx.translate(x, f.y);
          ctx.rotate(now / 400 + f.p);
          ctx.fillStyle = kind === "snow" ? "#ffffff" : f.color;
          ctx.beginPath();
          if (kind === "snow") ctx.arc(0, 0, f.r, 0, Math.PI * 2);
          else ctx.rect(-f.r, -f.r / 2, f.r * 2, f.r);
          ctx.fill();
          ctx.restore();
        }
        return f.y < height + 10;
      });
    }
    if (flash > 0) {
      ctx.fillStyle = `rgba(255,251,236,${Math.min(1, flash)})`;
      ctx.fillRect(0, 0, width, height);
      flash -= dt / 600;
    }
  }
  requestAnimationFrame(frame);
  return fx;
}
