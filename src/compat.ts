/** 오래된 휴대폰 브라우저에 없는 그리기 기능을 채운다. 없으면 로고와 그림 보내기가 멈춘다. */
const proto = CanvasRenderingContext2D.prototype;

if (!proto.roundRect) {
  proto.roundRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radii: number | DOMPointInit | (number | DOMPointInit)[] = 0) {
    const first = Array.isArray(radii) ? radii[0] : radii;
    const value = typeof first === "number" ? first : first?.x ?? 0;
    const r = Math.max(0, Math.min(value, Math.abs(w) / 2, Math.abs(h) / 2));
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
}
