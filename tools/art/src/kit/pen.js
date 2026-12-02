// y-up 画笔：所有坐标以"局部原点 + 单位比例"给出，内部换算为画布像素（y 轴取反）。
// 这样生物的各部件坐标可直接对应 Spine 的骨骼局部坐标（Spine 同样 y-up）。
import { outlineFor, shade, lighten, alpha } from './color.js';

export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

export class Pen {
  constructor(ctx, ox = 0, oy = 0, s = 1) { this.ctx = ctx; this.ox = ox; this.oy = oy; this.s = s; }
  clone(ox, oy, s = this.s) { return new Pen(this.ctx, ox, oy, s); }
  X(x) { return this.ox + x * this.s; }
  Y(y) { return this.oy - y * this.s; }
  /** 局部单位 → 像素 */
  U(v) { return v * this.s; }
  begin() { this.ctx.beginPath(); return this; }
  moveTo(x, y) { this.ctx.moveTo(this.X(x), this.Y(y)); return this; }
  lineTo(x, y) { this.ctx.lineTo(this.X(x), this.Y(y)); return this; }
  bezier(c1x, c1y, c2x, c2y, x, y) { this.ctx.bezierCurveTo(this.X(c1x), this.Y(c1y), this.X(c2x), this.Y(c2y), this.X(x), this.Y(y)); return this; }
  quad(cx, cy, x, y) { this.ctx.quadraticCurveTo(this.X(cx), this.Y(cy), this.X(x), this.Y(y)); return this; }
  close() { this.ctx.closePath(); return this; }
  /** 椭圆（math 角度逆时针为正） */
  ellipse(cx, cy, rx, ry, rot = 0) {
    this.ctx.ellipse(this.X(cx), this.Y(cy), Math.abs(this.U(rx)), Math.abs(this.U(ry)), -rot, 0, TAU);
    return this;
  }
  circle(cx, cy, r) { return this.ellipse(cx, cy, r, r); }
  arc(cx, cy, r, a0, a1, ccw = false) {
    this.ctx.arc(this.X(cx), this.Y(cy), Math.abs(this.U(r)), -a0, -a1, !ccw);
    return this;
  }
  /** 圆角矩形：y-up，(x,y) 为左下角 */
  roundRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    this.moveTo(x + r, y); this.lineTo(x + w - r, y); this.quad(x + w, y, x + w, y + r);
    this.lineTo(x + w, y + h - r); this.quad(x + w, y + h, x + w - r, y + h);
    this.lineTo(x + r, y + h); this.quad(x, y + h, x, y + h - r);
    this.lineTo(x, y + r); this.quad(x, y, x + r, y);
    return this;
  }
  /** 平滑闭合/开放曲线（Catmull-Rom → Bezier）。pts: [[x,y],...]，可用 [x,y,w] 第三项控制该点"尖锐度"（0=尖角,1=平滑） */
  smooth(pts, closed = true, tension = 1) {
    const n = pts.length;
    const P = i => pts[((i % n) + n) % n];
    const k = i => (P(i)[2] ?? 1) * tension;
    if (!closed) {
      this.moveTo(...P(0));
      for (let i = 0; i < n - 1; i++) {
        const p0 = i === 0 ? P(0) : P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = i + 2 >= n ? P(i + 1) : P(i + 2);
        const t1 = k(i), t2 = k(i + 1);
        const d = a => (a / 6);
        this.bezier(p1[0] + d(p2[0] - p0[0]) * t1, p1[1] + d(p2[1] - p0[1]) * t1,
          p2[0] - d(p3[0] - p1[0]) * t2, p2[1] - d(p3[1] - p1[1]) * t2, p2[0], p2[1]);
      }
      return this;
    }
    this.moveTo(...P(0).slice(0, 2));
    for (let i = 0; i < n; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      const d1 = ((p2[0] - p0[0]) / 6) * k(i), d2 = ((p2[1] - p0[1]) / 6) * k(i);
      const d3 = ((p3[0] - p1[0]) / 6) * k(i + 1), d4 = ((p3[1] - p1[1]) / 6) * k(i + 1);
      this.bezier(p1[0] + d1, p1[1] + d2, p2[0] - d3, p2[1] - d4, p2[0], p2[1]);
    }
    return this.close();
  }
  /** 多边形（尖角） */
  poly(pts) { this.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) this.lineTo(...pts[i]); return this.close(); }
  /** 胶囊：两点之间的粗线 */
  capsule(x1, y1, x2, y2, w) {
    const a = Math.atan2(y2 - y1, x2 - x1), h = w / 2;
    const nx = -Math.sin(a) * h, ny = Math.cos(a) * h;
    this.moveTo(x1 + nx, y1 + ny); this.lineTo(x2 + nx, y2 + ny);
    this.arc(x2, y2, h, a + Math.PI / 2, a - Math.PI / 2, true);
    this.lineTo(x1 - nx, y1 - ny);
    this.arc(x1, y1, h, a - Math.PI / 2, a - Math.PI * 1.5, true);
    return this.close();
  }
  fill(style) { this.ctx.fillStyle = style; this.ctx.fill(); return this; }
  stroke(style, w) {
    const c = this.ctx; c.strokeStyle = style; c.lineWidth = Math.max(0.5, this.U(w));
    c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); return this;
  }
  /** 线性渐变（y-up 坐标） */
  lg(x0, y0, x1, y1, stops) {
    const g = this.ctx.createLinearGradient(this.X(x0), this.Y(y0), this.X(x1), this.Y(y1));
    for (const [t, c] of stops) g.addColorStop(t, c);
    return g;
  }
  rg(cx, cy, r, stops, ry) {
    const g = this.ctx.createRadialGradient(this.X(cx), this.Y(cy), 0, this.X(cx), this.Y(cy), Math.abs(this.U(ry ?? r)));
    for (const [t, c] of stops) g.addColorStop(t, c);
    return g;
  }
}

/**
 * 赛璐璐上色：基色渐变 → 暗面月牙（偏向暖色）→ 左上柔光 → 暖棕描边。
 * pathFn(pen) 只负责构建路径，可被多次调用。
 */
export function cel(pen, pathFn, base, o = {}) {
  const c = pen.ctx;
  const ol = o.ol ?? 3; // 描边宽（单位）
  const olc = o.olColor ?? outlineFor(base);
  const shadeAmt = o.shade ?? 0.2;
  const soft = o.soft ?? 0.12; // 暗面边缘羽化（单位）
  const top = o.top ?? 20, bottom = o.bottom ?? -20;
  const sz = o.size ?? 30; // 部件尺度，决定暗面偏移量
  pen.begin(); pathFn(pen);
  if (o.gradient === false) c.fillStyle = base;
  else c.fillStyle = pen.lg(0, top, 0, bottom, [[0, lighten(base, o.lift ?? 0.07)], [1, base]]);
  c.fill();
  if (shadeAmt > 0) {
    c.save(); c.clip();
    const off = sz * (o.offset ?? 0.22);
    c.fillStyle = shade(base, shadeAmt); c.fillRect(c.canvas.width, 0, -c.canvas.width * 2, c.canvas.height * 2);
    c.save();
    c.translate(-off * pen.s * 0.75, -off * pen.s * 1.0); // 向光源方向（左上）平移
    if (soft > 0) c.filter = `blur(${Math.max(0.6, pen.U(soft)).toFixed(2)}px)`;
    pen.begin(); pathFn(pen); c.fillStyle = o.flatColor ?? base; c.fill();
    c.restore();
    if (o.rim !== false) { // 左上柔光
      const rx = o.rimAt?.[0] ?? 0, ry = o.rimAt?.[1] ?? top * 0.5;
      c.filter = `blur(${Math.max(1, pen.U(sz * 0.25)).toFixed(2)}px)`;
      c.fillStyle = pen.rg(rx - sz * 0.35, ry + sz * 0.35, sz * 0.9, [[0, alpha('#ffffff', o.rim ?? 0.22)], [1, alpha('#ffffff', 0)]], sz * 0.7);
      c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    }
    c.restore();
  }
  if (ol > 0) { pen.begin(); pathFn(pen); pen.stroke(olc, ol); }
}

/** 高光点（卡哇伊光泽）：白色小椭圆，左上 */
export function gloss(pen, x, y, rx, ry, a = 0.55, rot = 0.5) {
  pen.begin(); pen.ellipse(x, y, rx, ry, rot);
  pen.fill(pen.rg(x, y, rx, [[0, `rgba(255,255,255,${a})`], [1, `rgba(255,255,255,${a * 0.55})`]], ry));
}

/** 外发光 */
export function glow(pen, pathFn, color, blurPx, a = 1) {
  const c = pen.ctx;
  c.save();
  c.shadowColor = color; c.shadowBlur = blurPx; c.shadowOffsetX = 0; c.shadowOffsetY = 0;
  c.globalAlpha = a;
  pen.begin(); pathFn(pen); c.fillStyle = color; c.fill();
  c.restore();
}

/** 接地椭圆阴影 */
export function groundShadow(pen, x, y, rx, ry, a = 0.28) {
  pen.begin(); pen.ellipse(x, y, rx, ry);
  pen.fill(pen.rg(x, y, rx, [[0, `rgba(58,29,21,${a})`], [0.7, `rgba(58,29,21,${a * 0.5})`], [1, 'rgba(58,29,21,0)']], ry));
}

/** 简单可复现的伪随机（保证每次生成结果一致） */
export function rng(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  const next = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  next.range = (a, b) => a + (b - a) * next();
  next.int = (a, b) => Math.floor(next.range(a, b + 1));
  next.pick = arr => arr[Math.floor(next() * arr.length)];
  return next;
}
