/** 오늘의 운세를 그림 한 장(1080×1350)으로 만들어 보낸다. */
import { periodWord } from "./text";
import { band } from "./facts";
import { drawLife, type Decade } from "./life-draw";
import { moonPath, type LightCard } from "./light-card";
import { TINT } from "./graphics";
import { BAND_COLOR, gemStar } from "./paint";
import { toast } from "./ui";

export type CardData = { title: string; date: string; score: number; level: string; line: string; advice: string };

const INK = "#211d3a", SUB = "#5f5d6e", ACCENT = "#5b3fe0";

/** 모든 그림에 같은 새벽하늘 바탕: 아래의 지평선과 위쪽 모서리의 별 */
function dawn(ctx: CanvasRenderingContext2D): void {
  const bg = ctx.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, "#cdc0f8");
  bg.addColorStop(0.45, "#ffe2d8");
  bg.addColorStop(1, "#fff3e6");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.save();
  ctx.beginPath();
  ctx.arc(540, 2740, 1500, 0, Math.PI * 2);
  ctx.fillStyle = "#f4f1fd";
  ctx.shadowColor = "rgba(255,180,77,0.6)";
  ctx.shadowBlur = 50;
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
  gemStar(ctx, 80, 90, 44);
  gemStar(ctx, 1010, 70, 26);
  gemStar(ctx, 975, 205, 16);
}

/** 그림을 받은 사람이 찾아올 수 있게 맨 아래에 앱 주소를 적는다. 어디에 올리든 그곳의 주소가 나온다. */
function address(ctx: CanvasRenderingContext2D): void {
  ctx.textAlign = "center";
  ctx.font = `600 30px "Pretendard Variable", sans-serif`;
  ctx.fillStyle = ACCENT;
  ctx.fillText((location.host + location.pathname).replace(/index\.html$/, "").replace(/\/$/, ""), 540, 1332, 1000);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, y: number, step: number): number {
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > 880) {
      ctx.fillText(line, 540, y);
      y += step;
      line = word;
    } else line = next;
  }
  ctx.fillText(line, 540, y);
  return y + step;
}

async function draw(d: CardData): Promise<Blob> {
  await document.fonts.ready;
  const canvas = Object.assign(document.createElement("canvas"), { width: 1080, height: 1350 });
  const ctx = canvas.getContext("2d")!;
  dawn(ctx);
  ctx.strokeStyle = ACCENT;
  const font = (size: number, weight = 700) => (ctx.font = `${weight} ${size}px "Pretendard Variable", sans-serif`);
  ctx.textAlign = "center";
  ctx.fillStyle = "#211d3a";
  font(44);
  ctx.fillText(d.date, 540, 150);
  font(62, 800);
  ctx.fillText(d.title, 540, 240);
  ctx.beginPath();
  ctx.arc(540, 500, 175, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * d.score) / 100);
  ctx.lineWidth = 30;
  ctx.lineCap = "round";
  ctx.stroke();
  // 「86점」: 숫자는 크게, 「점」은 작게 붙여 가운데에 둔다.
  font(150, 800);
  const numberWidth = ctx.measureText(String(d.score)).width;
  font(64, 800);
  const unitWidth = ctx.measureText("점").width;
  ctx.textAlign = "left";
  font(150, 800);
  ctx.fillText(String(d.score), 540 - (numberWidth + unitWidth) / 2, 552);
  font(64, 800);
  ctx.fillText("점", 540 - (numberWidth + unitWidth) / 2 + numberWidth, 552);
  ctx.textAlign = "center";
  ctx.fillStyle = "#5b3fe0";
  font(100, 800);
  ctx.fillText(d.level, 540, 820);
  ctx.fillStyle = "#211d3a";
  font(50);
  // 문장이 길면 글씨를 줄여 아래 이름과 겹치지 않게 한다.
  let size = 50;
  const rows = () => Math.ceil(ctx.measureText(d.line).width / 800) + Math.ceil(ctx.measureText(d.advice).width / 800);
  while (size > 30 && rows() * size * 1.5 > 290) font(--size);
  const y = wrap(ctx, d.line, 920, size * 1.5);
  ctx.fillStyle = ACCENT;
  wrap(ctx, d.advice, y + 30, size * 1.5);
  ctx.fillStyle = "#5f5d6e";
  font(32, 500);
  ctx.fillText("내일빛 · 참고용 운세", 540, 1270);
  address(ctx);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("그림을 만들지 못했어요."))), "image/png"));
}

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function sendCard(data: CardData): Promise<void> {
  try {
    await sendImage(await draw(data), "내일빛-오늘의운세.png");
  } catch {
    toast("그림을 보내지 못했어요.");
  }
}

/** 그림을 공유 창으로 보내고, 안 되는 휴대폰에서는 저장한다. */
async function sendImage(blob: Blob, name: string): Promise<void> {
  try {
    const file = new File([blob], name, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        return await navigator.share({ files: [file] });
      } catch (error) {
        // 그림을 만드는 사이에 공유 창을 열 수 없게 된 휴대폰은 저장으로 돌린다.
        if ((error as Error).name !== "NotAllowedError") throw error;
      }
    }
    download(blob, file.name);
    toast("그림을 저장했어요. 사진첩이나 다운로드에서 보내세요.");
  } catch (error) {
    if ((error as Error).name !== "AbortError") toast("그림을 보내지 못했어요.");
  }
}

export type YearData = { title: string; lore: string; score: number; months: number[]; peaks: { label: string; best: string; low: number }[] };

/** 한 해를 그림 한 장(1080×1350)으로: 총점, 열두 달 막대, 분야별 좋은 달 */
async function drawYear(d: YearData): Promise<Blob> {
  await document.fonts.ready;
  const canvas = Object.assign(document.createElement("canvas"), { width: 1080, height: 1350 });
  const ctx = canvas.getContext("2d")!;
  dawn(ctx);
  const text = (value: string, x: number, y: number, size: number, color = INK, weight = 800) => {
    ctx.font = `${weight} ${size}px "Pretendard Variable", sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, 900);
  };
  ctx.textAlign = "center";
  text(d.title, 540, 95, 64);
  text(d.lore, 540, 165, 42, ACCENT, 700);
  text(periodWord(d.score, "해"), 540, 260, 80, ACCENT);

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(60, 300, 960, 440, 40);
  ctx.fill();
  const top = Math.max(...d.months);
  d.months.forEach((score, i) => {
    const x = 105 + i * 76;
    const height = score * 3;
    ctx.fillStyle = score === top ? "#ff8f5e" : "#7b5be8";
    ctx.beginPath();
    ctx.roundRect(x, 670 - height, 46, height, 23);
    ctx.fill();
    text(String(score), x + 23, 650 - height, 26, "#211d3a", 700);
    text(`${i + 1}월`, x + 23, 715, 26, "#5f5d6e", 700);
  });

  text("분야별 좋은 달", 540, 825, 46);
  d.peaks.forEach((p, i) => {
    const y = 900 + i * 62;
    ctx.textAlign = "left";
    text(p.label, 200, y, 44);
    ctx.textAlign = "right";
    text(p.best, 880, y, 48, ACCENT);
  });
  ctx.textAlign = "center";
  text("내일빛 · 참고용 운세", 540, 1280, 32, SUB, 500);
  address(ctx);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("그림을 만들지 못했어요."))), "image/png"));
}

export async function sendYearCard(data: YearData): Promise<void> {
  try {
    await sendImage(await drawYear(data), "내일빛-신년운세.png");
  } catch {
    toast("그림을 보내지 못했어요.");
  }
}

export type FamilyData = { title: string; tip: string; people: { name: string; months: number[] }[] };

const CELL = (score: number) => BAND_COLOR[band(score)];

/** 가족 지도 그림(1080×1350): 가로는 사람, 세로는 열두 달 */
async function drawFamily(d: FamilyData): Promise<Blob> {
  await document.fonts.ready;
  const canvas = Object.assign(document.createElement("canvas"), { width: 1080, height: 1350 });
  const ctx = canvas.getContext("2d")!;
  dawn(ctx);
  const text = (value: string, x: number, y: number, size: number, color = "#1b1a22", weight = 800) => {
    ctx.font = `${weight} ${size}px "Pretendard Variable", sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  ctx.textAlign = "center";
  text(d.title, 540, 110, 62);
  text(d.tip, 540, 180, 40, "#5b3fe0", 700);
  const width = 860 / d.people.length;
  d.people.forEach((p, i) => text([...p.name].slice(0, 5).join(""), 160 + width * i + width / 2, 270, Math.min(38, width / 4.5)));
  for (let month = 0; month < 12; month++) {
    const y = 300 + month * 76;
    text(`${month + 1}월`, 95, y + 47, 32, "#5f5d6e", 700);
    d.people.forEach((p, i) => {
      const x = 160 + width * i;
      ctx.fillStyle = CELL(p.months[month]);
      ctx.beginPath();
      ctx.roundRect(x + 5, y, width - 10, 66, 20);
      ctx.fill();
      text(String(p.months[month]), x + width / 2, y + 46, 34, "#fff");
    });
  }
  text("초록은 좋은 달, 주황은 서로 챙길 달", 540, 1248, 32, "#5f5d6e", 600);
  text("내일빛 · 참고용 운세", 540, 1290, 28, "#8a8898", 500);
  address(ctx);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("그림을 만들지 못했어요."))), "image/png"));
}

export async function sendFamilyCard(data: FamilyData): Promise<void> {
  try {
    await sendImage(await drawFamily(data), "내일빛-가족지도.png");
  } catch {
    toast("그림을 보내지 못했어요.");
  }
}

const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("그림을 만들지 못했어요."))), "image/png"));

/** 새벽하늘 1080×1350 바탕과 글쓰기 도구 */
async function poster() {
  await document.fonts.ready;
  const canvas = Object.assign(document.createElement("canvas"), { width: 1080, height: 1350 });
  const ctx = canvas.getContext("2d")!;
  dawn(ctx);
  ctx.textAlign = "center";
  const text = (value: string, y: number, size: number, color = INK, weight = 800) => {
    ctx.font = `${weight} ${size}px "Pretendard Variable", sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(value, 540, y);
  };
  /** 긴 문장은 폭에 맞춰 줄을 바꾸고 다음 줄의 위치를 돌려준다. */
  const paragraph = (value: string, y: number, size: number, color = INK) => {
    ctx.font = `600 ${size}px "Pretendard Variable", sans-serif`;
    let line = "";
    for (const word of value.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > 880) {
        text(line, y, size, color, 600);
        y += size * 1.5;
        line = word;
      } else line = next;
    }
    text(line, y, size, color, 600);
    return y + size * 1.5;
  };
  /** 문단들이 bottom을 넘지 않는 가장 큰 글씨로 그린다. */
  const fit = (values: string[], y: number, bottom: number, size: number, gap: number) => {
    const height = (s: number) => values.reduce((sum, value) => {
      ctx.font = `600 ${s}px "Pretendard Variable", sans-serif`;
      let rows = 1, line = "";
      for (const word of value.split(" ")) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > 880) { rows++; line = word; } else line = next;
      }
      return sum + rows * s * 1.5 + gap;
    }, -gap - s * 1.5);
    while (size > 22 && y + height(size) > bottom) size--;
    for (const value of values) y = paragraph(value, y, size) + gap;
  };
  return { canvas, ctx, text, paragraph, fit };
}

async function deliver(make: () => Promise<Blob>, name: string): Promise<void> {
  try {
    await sendImage(await make(), name);
  } catch {
    toast("그림을 보내지 못했어요.");
  }
}

export type MatchData = { names: [string, string]; score: number; level: string; strength: string; care: string };

export const sendMatchCard = (d: MatchData) => deliver(async () => {
  const { canvas, ctx, text, fit } = await poster();
  text(`${d.names[0]} ♥ ${d.names[1]}`, 160, 70);
  ctx.strokeStyle = "#ffffffaa";
  ctx.lineWidth = 36;
  ctx.beginPath();
  ctx.arc(540, 450, 185, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = ACCENT;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(540, 450, 185, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * d.score) / 100);
  ctx.stroke();
  text(`${d.score}점`, 500, 130);
  text(d.level, 760, 84, ACCENT);
  // 작은 글씨로 다 싣지 않고, 잘 맞는 점과 배려할 점 두 가지만 크게 적는다.
  text("잘 맞는 점", 855, 38, ACCENT);
  // 긴 풀이는 첫 문장만 싣는다.
  const first = (value: string) => value.split(/(?<=[.!?]) /)[0];
  fit([first(d.strength)], 920, 990, 52, 0);
  text("서로 배려할 점", 1075, 38, ACCENT);
  fit([first(d.care)], 1145, 1220, 52, 0);
  text("우리 궁합도 볼까? · 내일빛", 1285, 34, SUB, 600);
  address(ctx);
  return toBlob(canvas);
}, "내일빛-궁합.png");

export const sendCookieCard = (d: { name: string; line: string }) => deliver(async () => {
  const { canvas, ctx, text, paragraph } = await poster();
  text(`${d.name}님의 오늘의 포춘쿠키`, 200, 54);
  ctx.font = "260px sans-serif";
  ctx.fillText("🥠", 540, 560);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(60, 690, 960, 330, 40);
  ctx.fill();
  // 한 줄이면 칸 가운데, 두 줄이면 조금 위에서 시작한다.
  ctx.font = `600 58px "Pretendard Variable", sans-serif`;
  paragraph(d.line, ctx.measureText(d.line).width > 880 ? 835 : 875, 58, "#211d3a");
  text("내 쿠키도 열어 볼까? · 내일빛", 1230, 38, SUB, 600);
  address(ctx);
  return toBlob(canvas);
}, "내일빛-포춘쿠키.png");

export type LifeData = { title: string; line: string; decades: Decade[]; now: number };

export const sendLifeCard = (d: LifeData) => deliver(async () => {
  const { canvas, ctx, text, paragraph } = await poster();
  text(d.title, 170, 64);
  paragraph(d.line, 290, 56, ACCENT);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(50, 430, 980, 640, 40);
  ctx.clip();
  drawLife(ctx, d.decades, d.now, -1, 50, 430, 980, 640);
  ctx.restore();
  text("내 인생 그래프도 볼까? · 내일빛", 1230, 38, SUB, 600);
  address(ctx);
  return toBlob(canvas);
}, "내일빛-인생그래프.png");

export type TypeData = { profileName: string; title: string; text: string; mascotImage: string };

/** 그림 공유에 쓸 그림을 불러온다. 캐릭터 그림은 앱과 같은 곳에서 오므로 캔버스에 그려도 안전하다. */
async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** 캐릭터 그림의 네모난 바탕이 보이지 않게 동그랗게 잘라 그린다. */
function drawRound(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, size: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, x, y, size, size);
  ctx.restore();
}

export const sendTypeCard = (d: TypeData) => deliver(async () => {
  const { canvas, ctx, text, fit } = await poster();
  text(`오늘의 ${d.profileName}님은`, 150, 48, ACCENT);
  text(d.title, 250, 76);
  const mascot = await loadImage(d.mascotImage);
  const size = 340;
  drawRound(ctx, mascot, 540 - size / 2, 330, size);
  fit([d.text], 740, 1225, 46, 0);
  text("나는 무슨 상일까? · 내일빛", 1282, 34, SUB, 600);
  address(ctx);
  return toBlob(canvas);
}, "내일빛-오늘의나.png");

export type DiscoveryData = { profileName: string; title: string; text: string; mascotImage: string; mascotName: string; label: string };

export const sendDiscoveryCard = (d: DiscoveryData) => deliver(async () => {
  const { canvas, ctx, text, fit } = await poster();
  text(`${d.profileName}님의 ${d.label}`, 145, 48, ACCENT);
  text(d.title, 235, 70);
  const mascot = await loadImage(d.mascotImage);
  drawRound(ctx, mascot, 365, 340, 350);
  text(d.mascotName, 755, 38, SUB);
  fit(d.text.split("\n").slice(0, 3), 850, 1220, 38, 14);
  text("재미로 살펴본 나의 모습 · 내일빛", 1280, 32, SUB, 600);
  address(ctx);
  return toBlob(canvas);
}, "내일빛-나알아보기.png");


export type ElementCardData = {
  profileName: string; title: string; sentence: string; nature: string; help: string;
  items: { element: string; count: number }[]; mascotImage: string; mascotName: string;
};

/** 다섯 기운을 오각형으로 그린다. 위에서부터 목·화·토·금·수. */
function drawRadar(ctx: CanvasRenderingContext2D, items: { element: string; count: number }[], cx: number, cy: number, R: number): void {
  const order = ["목", "화", "토", "금", "수"];
  const keys: Record<string, string> = { 목: "wood", 화: "fire", 토: "earth", 금: "metal", 수: "water" };
  const countOf = (e: string) => items.find((i) => i.element === e)?.count ?? 0;
  const scale = Math.max(3, ...items.map((i) => i.count));
  const at = (i: number, r: number): [number, number] => {
    const a = (-90 + i * 72) * (Math.PI / 180);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const path = (r: (i: number) => number) => {
    ctx.beginPath();
    order.forEach((_, i) => { const [x, y] = at(i, r(i)); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.closePath();
  };
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffffffcc";
  for (const f of [1 / 3, 2 / 3, 1]) { path(() => R * f); ctx.stroke(); }
  path((i) => (R * countOf(order[i])) / scale);
  ctx.fillStyle = "rgba(91,63,224,0.25)";
  ctx.fill();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  order.forEach((e, i) => {
    const [x, y] = at(i, (R * countOf(e)) / scale);
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = TINT[keys[e]];
    ctx.fill();
    const [lx, ly] = at(i, R + 46);
    ctx.font = '800 34px "Pretendard Variable", sans-serif';
    ctx.fillStyle = INK;
    ctx.fillText(`${e} ${countOf(e)}`, lx, ly);
  });
  ctx.textBaseline = "alphabetic";
}

export const sendElementCard = (d: ElementCardData) => deliver(async () => {
  const { canvas, ctx, text, paragraph, fit } = await poster();
  text(`${d.profileName}님의 기운 카드`, 150, 48, ACCENT);
  text(d.title, 245, 76);
  const mascot = await loadImage(d.mascotImage);
  drawRound(ctx, mascot, 90, 360, 380);
  ctx.font = '700 36px "Pretendard Variable", sans-serif';
  ctx.fillStyle = SUB;
  ctx.textAlign = "center";
  ctx.fillText(d.mascotName, 280, 800);
  drawRadar(ctx, d.items, 780, 560, 165);
  ctx.textAlign = "center";
  const next = paragraph(d.sentence, 920, 44, ACCENT);
  fit([d.nature, d.help].filter(Boolean), next + 10, 1225, 40, 14);
  text("나의 기운은? · 내일빛", 1282, 34, SUB, 600);
  address(ctx);
  return toBlob(canvas);
}, "내일빛-기운카드.png");

/** 빛 카드를 화면과 같은 모양의 그림으로 */
async function drawLight(card: LightCard, name: string, mascot: string): Promise<Blob> {
  await document.fonts.ready;
  const canvas = Object.assign(document.createElement("canvas"), { width: 1080, height: 1350 });
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, 1350);
  card.sky.forEach((color, i) => sky.addColorStop(i / 2, color));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1080, 1350);
  const box = (x: number, y: number, w: number, height: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, height, r);
    ctx.fill();
  };
  const text = (value: string, y: number, size: number, color = INK, weight = 800, x = 540, width = 860) => {
    ctx.font = `${weight} ${size}px "Pretendard Variable", sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(value, x, y, width);
  };
  box(60, 210, 960, 1040, 80, card.tone);
  box(70, 220, 940, 1020, 72, "#fffdf8");
  const img = new Image();
  img.src = mascot;
  // 캐릭터 그림을 못 불러와도 카드는 만든다.
  await img.decode().then(() => ctx.drawImage(img, 380, 50, 320, 320), () => {});
  text(card.kind === "birth" ? card.date : card.ribbon || `${name}님의 오늘의 빛`, 440, 44, SUB, 700);
  let y = 540;
  if (card.moonAge !== undefined) {
    ctx.save();
    ctx.translate(540 - 140, 480);
    ctx.scale(2, 2);
    ctx.fillStyle = "#4a427d";
    ctx.beginPath();
    ctx.arc(70, 70, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd36b";
    ctx.fill(new Path2D(moonPath(card.moonAge)));
    ctx.restore();
    y = 860;
  }
  text(card.lines[0], y, 76);
  text(card.lines[1], y + 110, 76);
  if (card.pills.length) {
    const width = (840 - (card.pills.length - 1) * 24) / card.pills.length;
    card.pills.forEach((p, i) => {
      const x = 120 + i * (width + 24);
      box(x, 730, width, 160, 32, "#f2f0f8");
      text(p.label, 785, 32, SUB, 600, x + width / 2, width - 20);
      text(p.value, 850, 46, INK, 800, x + width / 2, width - 20);
    });
  }
  const top = card.moonAge === undefined ? 940 : 1020;
  box(120, top, 840, 190, 40, "#fff0e0");
  ctx.font = `600 42px "Pretendard Variable", sans-serif`;
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  wrap(ctx, card.todo, top + 82, 62);
  text("내일빛 · 참고용 운세", 1290, 30, SUB, 500);
  address(ctx);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("그림을 만들지 못했어요."))), "image/png"));
}

export async function sendLightCard(card: LightCard, name: string, mascot: string): Promise<void> {
  try {
    await sendImage(await drawLight(card, name, mascot), "내일빛-오늘의빛.png");
  } catch {
    toast("그림을 보내지 못했어요.");
  }
}
