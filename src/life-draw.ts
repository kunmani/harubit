/** 인생 곡선을 캔버스의 한 칸에 그린다 (화면과 공유 그림이 함께 쓴다). */
export type Decade = { age: number; score: number; shipsin: string };

export function drawLife(ctx: CanvasRenderingContext2D, rows: Decade[], now: number, picked: number, left: number, top: number, width: number, height: number): void {
  const step = width / rows.length;
  const x = (i: number) => left + step * (i + 0.5);
  const y = (score: number) => top + 60 + (1 - (Math.max(score, 20) - 20) / 80) * (height - 140);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(left, top, width, height);
  if (picked >= 0) {
    ctx.fillStyle = "#eeeaff";
    ctx.beginPath();
    ctx.roundRect(x(picked) - step / 2 + 4, top + 6, step - 8, height - 12, 24);
    ctx.fill();
  }
  const curve = () => {
    ctx.moveTo(x(0), y(rows[0].score));
    for (let i = 1; i < rows.length; i++) {
      const mid = (x(i - 1) + x(i)) / 2;
      ctx.bezierCurveTo(mid, y(rows[i - 1].score), mid, y(rows[i].score), x(i), y(rows[i].score));
    }
  };
  const fill = ctx.createLinearGradient(0, top, 0, top + height);
  fill.addColorStop(0, "rgba(123, 91, 232, 0.35)");
  fill.addColorStop(1, "rgba(255, 143, 94, 0.04)");
  ctx.fillStyle = fill;
  ctx.beginPath();
  curve();
  ctx.lineTo(x(rows.length - 1), top + height - 60);
  ctx.lineTo(x(0), top + height - 60);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#6a4cf0";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  curve();
  ctx.stroke();

  ctx.textAlign = "center";
  const best = Math.max(...rows.map((r) => r.score));
  rows.forEach((r, i) => {
    ctx.beginPath();
    ctx.arc(x(i), y(r.score), i === now ? 18 : 10, 0, Math.PI * 2);
    ctx.fillStyle = i === now ? "#ff7a45" : r.score === best ? "#12b878" : "#6a4cf0";
    ctx.fill();
    ctx.fillStyle = "#1b1a22";
    ctx.font = `800 30px "Pretendard Variable", sans-serif`;
    ctx.fillText(String(r.score), x(i), y(r.score) - 28);
    ctx.fillStyle = i === now ? "#d9531e" : "#5f5d6e";
    ctx.font = `700 28px "Pretendard Variable", sans-serif`;
    ctx.fillText(i === now ? "지금" : `${r.age}세`, x(i), top + height - 20);
  });
}
