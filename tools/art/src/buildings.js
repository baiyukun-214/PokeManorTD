// 庄园建筑：6 座 × 3 阶，3/4 斜二测视角（深度向右上偏移），每个部件相对枢轴绘制以便拆成 Spine 三皮肤。
import { makeCanvas } from './kit/ui.js';
import { Pen, cel, groundShadow, rng } from './kit/pen.js';
import { UI, lighten, darken, shade, alpha, outlineFor } from './kit/color.js';

const OL = 3;
export const CANVAS = 400; // 设计 px（交付 800）
const ob = (x, y, d) => [x + 0.58 * d, y + 0.46 * d]; // 深度偏移

function poly(pen, pts, fill, o = {}) {
  const ys = pts.map(p => p[1]), xs = pts.map(p => p[0]);
  cel(pen, q => q.poly(pts), fill, { ol: o.ol ?? OL, size: Math.max(...xs) - Math.min(...xs), top: Math.max(...ys), bottom: Math.min(...ys), shade: o.shade ?? 0.18, offset: 0.28, rim: o.rim ?? false, soft: 0.1 });
}
function box(pen, x, y, w, h, r, fill, o = {}) { // 圆角盒（y-up，左下角）
  cel(pen, q => q.roundRect(x, y, w, h, r), fill, { ol: o.ol ?? OL, size: Math.max(w, h) / 2, top: y + h, bottom: y, shade: o.shade ?? 0.16, offset: 0.28, rim: false });
}
function line(pen, pts, w, col) { pen.begin(); pts.forEach((p, i) => (i ? pen.lineTo(p[0], p[1]) : pen.moveTo(p[0], p[1]))); pen.stroke(col, w); }

/** 窗：方形/圆形，带暖光 */
function window_(pen, x, y, s, C, glow = true, round = false) {
  const p = round ? q => q.circle(x, y, s) : q => q.roundRect(x - s, y - s, 2 * s, 2 * s, s * 0.3);
  cel(pen, p, glow ? '#ffd98a' : '#a8d8ff', { ol: OL, size: s, top: y + s, bottom: y - s, shade: 0.1 });
  if (glow) { pen.ctx.save(); pen.shadowColor = '#ffb347'; pen.shadowBlur = pen.U(s * 0.9); pen.begin(); round ? pen.circle(x, y, s * 0.7) : pen.roundRect(x - s * 0.7, y - s * 0.7, s * 1.4, s * 1.4, s * 0.2); pen.fill('rgba(255,220,140,0.35)'); pen.ctx.restore(); }
  pen.begin(); pen.moveTo(x - s, y); pen.lineTo(x + s, y); pen.moveTo(x, y - s); pen.lineTo(x, y + s); pen.stroke(C.trim ?? '#6b4226', 2.2);
}

/**
 * 主体房屋：前墙 + 山墙侧 + 前坡屋顶。p: { w, h, rh, ov, d, tiers }
 */
function house(pen, p, C, o = {}) {
  const { w, h, rh, ov, d } = p, hw = w / 2, [dx, dy] = ob(0, 0, d);
  const side = [[hw, 0], [hw + dx, dy], [hw + dx, h + dy], [hw + dx / 2, h + rh + dy / 2], [hw, h]];
  poly(pen, side, C.wallDark, { shade: 0.1 });
  pen.ctx.save(); pen.begin(); pen.poly(side); pen.ctx.clip();
  for (let i = 1; i < 6; i++) { const y = (h / 6) * i; line(pen, [[hw, y], [hw + dx, y + dy]], 2.2, alpha(C.beam, 0.45)); }
  pen.ctx.restore();
  poly(pen, [[-hw, 0], [hw, 0], [hw, h], [-hw, h]], C.wall, { shade: 0.14 });
  pen.ctx.save(); pen.begin(); pen.poly([[-hw, 0], [hw, 0], [hw, h], [-hw, h]]); pen.ctx.clip();
  for (const y of [h * 0.06, h * 0.94]) { pen.begin(); pen.roundRect(-hw, y - 3, w, 6, 3); pen.fill(C.beam); }
  for (const x of [-hw + 4, hw - 4]) { pen.begin(); pen.roundRect(x - 3, 0, 6, h, 3); pen.fill(C.beam); }
  if (o.planks) for (let i = 1; i < 5; i++) { const x = -hw + (w / 5) * i; line(pen, [[x, 0], [x, h]], 1.6, alpha(C.beam, 0.35)); }
  pen.ctx.restore();
  // 门
  const dw = w * 0.2, dh = h * 0.5;
  cel(pen, q => { q.begin(); q.moveTo(-dw / 2, 0); q.lineTo(dw / 2, 0); q.lineTo(dw / 2, dh - dw / 2); q.arc(0, dh - dw / 2, dw / 2, 0, Math.PI); q.close(); }, C.door, { ol: OL, size: dw, top: dh, bottom: 0, shade: 0.16 });
  pen.begin(); pen.circle(dw * 0.28, dh * 0.45, 2.4); pen.fill(C.trim);
  window_(pen, hw * 0.55, h * 0.58, w * 0.09, C, o.windowGlow !== false);
  // 屋顶
  const ex = hw + ov, ey = h - ov * 0.22, ry = h + rh + dy / 2 - ov * 0.1, H = ry - ey;
  const roof = [[-ex, ey], [ex, ey], [ex + dx / 2, ry], [-ex + dx / 2, ry]];
  poly(pen, roof, C.roof, { shade: 0.16 });
  pen.ctx.save(); pen.begin(); pen.poly(roof); pen.ctx.clip();
  const rows = 4 + Math.round(rh / 16);
  for (let i = 1; i < rows; i++) { const t = i / rows; line(pen, [[-ex + (dx / 2) * t, ey + H * t], [ex + (dx / 2) * t, ey + H * t]], 2, alpha(C.roofDark, 0.55)); }
  for (let i = 0; i < rows; i++) for (let j = 0; j < 7; j++) {
    const u = (j + (i % 2 ? 0.5 : 0)) / 7; if (u > 1) continue;
    const x0 = -ex + 2 * ex * u, t0 = i / rows, t1 = (i + 1) / rows;
    line(pen, [[x0 + (dx / 2) * t0, ey + H * t0], [x0 + (dx / 2) * t1, ey + H * t1]], 1.5, alpha(C.roofDark, 0.35));
  }
  pen.ctx.restore();
  line(pen, [[-ex, ey], [ex, ey]], OL + 2.5, outlineFor(C.roof)); line(pen, [[-ex, ey], [ex, ey]], 4.5, C.roofDark);
  line(pen, [[-ex + dx / 2, ry], [ex + dx / 2, ry]], 5.5, C.roofDark); line(pen, [[-ex + dx / 2, ry], [ex + dx / 2, ry]], 2.5, C.trim);
  window_(pen, hw + dx * 0.55, h * 0.6 + dy * 0.55, w * 0.075, C, o.windowGlow !== false, true);
  if (o.upper) { // 二层：叠在屋脊上方的小房
    const uw = w * 0.6, uh = h * 0.5, ux = dx / 2, uy = ry - 2;
    house(pen.clone(pen.X(ux), pen.Y(uy), pen.s), { w: uw, h: uh, rh: rh * 0.8, ov: ov * 0.8, d: d * 0.55 }, C, { windowGlow: o.windowGlow, planks: o.planks });
  }
  return { ry, ex, ey, dx, dy };
}

function chimney(pen, x, y, s, C) {
  box(pen, x - s * 0.3, y, s * 0.6, s * 1.6, 3, C.stone ?? '#9a8f84');
  box(pen, x - s * 0.4, y + s * 1.4, s * 0.8, s * 0.3, 2, C.stoneDark ?? '#7a6f64');
}
function smoke(pen, x, y, s, col = '#f4f0e8') {
  for (const [dx, dy, r, a] of [[0, 0, 0.5, 0.85], [s * 0.25, s * 0.7, 0.42, 0.6], [-s * 0.15, s * 1.35, 0.34, 0.4], [s * 0.2, s * 1.9, 0.24, 0.25]]) {
    pen.begin(); pen.circle(x + dx, y + dy, s * r); pen.fill(alpha(col, a));
  }
}
function lantern(pen, x, y, s, col = '#ff6a3d') {
  pen.begin(); pen.moveTo(x, y + s * 1.3); pen.lineTo(x, y + s * 0.7); pen.stroke('#4a2f23', 2.2);
  cel(pen, q => q.ellipse(x, y, s * 0.75, s * 0.9), col, { ol: 2.2, size: s, top: y + s, bottom: y - s, shade: 0.12 });
  pen.begin(); pen.roundRect(x - s * 0.5, y + s * 0.8, s, s * 0.25, 2); pen.fill('#f2c864'); pen.begin(); pen.roundRect(x - s * 0.5, y - s * 1.05, s, s * 0.25, 2); pen.fill('#f2c864');
  pen.begin(); pen.moveTo(x, y - s * 1.05); pen.lineTo(x, y - s * 1.6); pen.stroke('#f2c864', 2);
  pen.ctx.save(); pen.shadowColor = col; pen.shadowBlur = pen.U(s); pen.begin(); pen.ellipse(x, y, s * 0.5, s * 0.6); pen.fill('rgba(255,200,120,0.25)'); pen.ctx.restore();
}
function tree(pen, x, y, s, C, glow) {
  cel(pen, q => q.capsule(x, y, x, y + s * 1.2, s * 0.35), C.trunk ?? '#8a5a3a', { ol: OL, size: s * 0.4, top: y + s * 1.2, bottom: y, rim: false, shade: 0.2 });
  for (const [dx, dy, r] of [[-0.45, 1.6, 0.55], [0.45, 1.65, 0.55], [0, 2.1, 0.7], [0, 1.5, 0.6]]) {
    cel(pen, q => q.circle(x + s * dx, y + s * dy, s * r), C.leaf ?? '#6cc97a', { ol: OL, size: s * r, top: y + s * (dy + r), bottom: y + s * (dy - r), shade: 0.16 });
  }
  if (glow) { pen.ctx.save(); pen.shadowColor = glow; pen.shadowBlur = pen.U(s * 0.8); for (const [dx, dy] of [[-0.5, 1.8], [0.4, 1.4], [0.1, 2.3], [-0.2, 1.3]]) { pen.begin(); pen.circle(x + s * dx, y + s * dy, s * 0.09); pen.fill('#fff6c8'); } pen.ctx.restore(); }
}
function fence(pen, x, y, w, C) {
  const n = Math.max(3, Math.round(w / 18));
  for (let i = 0; i <= n; i++) { const px = x - w / 2 + (w / n) * i; box(pen, px - 2.2, y, 4.4, 22, 1.8, C.wood ?? UI.woodM, { ol: 2 }); }
  box(pen, x - w / 2 - 2, y + 6, w + 4, 4, 2, C.wood ?? UI.woodM, { ol: 2 }); box(pen, x - w / 2 - 2, y + 14, w + 4, 4, 2, C.wood ?? UI.woodM, { ol: 2 });
}
function crystal(pen, x, y, s, col, rot = 0) {
  pen.ctx.save(); pen.ctx.translate(pen.X(x), pen.Y(y)); pen.ctx.rotate(rot); pen.ctx.translate(-pen.X(x), -pen.Y(y));
  cel(pen, q => q.poly([[x - s * 0.35, y], [x - s * 0.5, y + s * 0.9], [x, y + s * 1.7], [x + s * 0.5, y + s * 0.9], [x + s * 0.35, y]]), col, { ol: OL, size: s, top: y + s * 1.7, bottom: y, shade: 0.12 });
  line(pen, [[x, y + s * 0.2], [x, y + s * 1.5]], 2, alpha('#ffffff', 0.5));
  pen.ctx.restore();
}
function rock(pen, x, y, s, C) {
  cel(pen, q => q.smooth([[x - s, y, 0.2], [x - s * 0.9, y + s * 0.7, 0.5], [x - s * 0.2, y + s, 0.5], [x + s * 0.7, y + s * 0.8, 0.5], [x + s, y + s * 0.2, 0.3], [x + s * 0.6, y - s * 0.05, 0.4], [x - s * 0.5, y - s * 0.05, 0.4]]), C.rock ?? '#8a8478', { ol: OL, size: s, top: y + s, bottom: y, shade: 0.24, soft: 0.06 });
  if (C.moss) { pen.begin(); pen.ellipse(x - s * 0.3, y + s * 0.85, s * 0.4, s * 0.15); pen.fill(C.moss); }
}
function platform(pen, w, d, C, o = {}) {
  const [dx, dy] = ob(0, 0, d), hw = w / 2;
  poly(pen, [[-hw, 0], [hw, 0], [hw, 14], [-hw, 14]], C.side ?? shade(C.top, 0.25), { shade: 0.1 });
  poly(pen, [[hw, 0], [hw + dx, dy], [hw + dx, dy + 14], [hw, 14]], shade(C.side ?? shade(C.top, 0.25), 0.2), { shade: 0.1 });
  poly(pen, [[-hw, 14], [hw, 14], [hw + dx, dy + 14], [-hw + dx, dy + 14]], C.top, { shade: 0.08 });
  if (o.tiles) { pen.ctx.save(); pen.begin(); pen.poly([[-hw, 14], [hw, 14], [hw + dx, dy + 14], [-hw + dx, dy + 14]]); pen.ctx.clip(); for (let i = 1; i < 5; i++) line(pen, [[-hw + dx * i / 5, 14 + dy * i / 5], [hw + dx * i / 5, 14 + dy * i / 5]], 1.4, alpha(shade(C.top, 0.4), 0.4)); pen.ctx.restore(); }
  return { dx, dy, top: 14 };
}
function glowRing(pen, x, y, rx, ry, col, a = 0.5) {
  pen.ctx.save(); pen.shadowColor = col; pen.shadowBlur = pen.U(rx * 0.25);
  pen.begin(); pen.ellipse(x, y, rx, ry); pen.fill(pen.rg(x, y, rx, [[0, alpha(col, a * 0.5)], [0.7, alpha(col, a * 0.15)], [1, alpha(col, 0)]], ry));
  pen.begin(); pen.ellipse(x, y, rx * 0.85, ry * 0.85); pen.stroke(alpha(lighten(col, 0.4), a), rx * 0.05);
  pen.ctx.restore();
}
function starRing(pen, x, y, r, col, phase = 0) {
  pen.ctx.save(); pen.shadowColor = col; pen.shadowBlur = pen.U(10);
  pen.begin(); pen.ellipse(x, y, r, r * 0.32); pen.stroke(alpha(lighten(col, 0.3), 0.85), 4);
  for (let i = 0; i < 8; i++) { const a = phase + i * Math.PI / 4; const sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r * 0.32; pen.begin(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.06 : r * 0.13, b = -Math.PI / 2 + k * Math.PI / 5; k ? pen.lineTo(sx + Math.cos(b) * rr, sy + Math.sin(b) * rr) : pen.moveTo(sx + Math.cos(b) * rr, sy + Math.sin(b) * rr); } pen.close(); pen.fill('#fff6c8'); }
  pen.ctx.restore();
}
function waterWheel(pen, x, y, r, C) {
  cel(pen, q => q.circle(x, y, r), C.wheel ?? UI.woodM, { ol: OL, size: r, top: y + r, bottom: y - r, shade: 0.14 });
  pen.ctx.save(); pen.begin(); pen.circle(x, y, r); pen.ctx.clip();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(pen, [[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r]], 3.5, C.wheelDark ?? UI.woodD); }
  pen.ctx.restore();
  pen.begin(); pen.circle(x, y, r * 0.82); pen.stroke(C.wheelDark ?? UI.woodD, 3);
  cel(pen, q => q.circle(x, y, r * 0.22), C.trim ?? '#f2c864', { ol: 2.4, size: r * 0.2, top: y + r * 0.2, bottom: y - r * 0.2, shade: 0.1 });
}
function dummy(pen, x, y, s, C) {
  box(pen, x - s * 0.6, y, s * 1.2, s * 0.18, 3, UI.woodD, { ol: 2.4 });
  box(pen, x - s * 0.1, y, s * 0.2, s * 1.6, 3, UI.woodM, { ol: 2.4 });
  box(pen, x - s * 0.7, y + s * 1.15, s * 1.4, s * 0.18, 3, UI.woodM, { ol: 2.4 });
  cel(pen, q => q.circle(x, y + s * 1.85, s * 0.32), '#e9cf8a', { ol: 2.4, size: s * 0.3, top: y + s * 2.2, bottom: y + s * 1.5, shade: 0.14 });
  pen.begin(); pen.roundRect(x - s * 0.12, y + s * 0.9, s * 0.24, s * 0.5, 2); pen.fill('#e5533d');
}
function banner(pen, x, y, s, col) {
  box(pen, x - 2, y, 4, s * 3.2, 2, UI.woodD, { ol: 2.2 });
  const p = q => (q.begin(), q.moveTo(x + 2, y + s * 3), q.lineTo(x + s * 1.2, y + s * 2.75), q.lineTo(x + s * 1.15, y + s * 1.3), q.lineTo(x + s * 0.62, y + s * 1.55), q.lineTo(x + 2, y + s * 1.25), q.close());
  cel(pen, p, col, { ol: 2.4, size: s, top: y + s * 3, bottom: y + s * 1.2, shade: 0.1 });
  pen.begin(); pen.circle(x + s * 0.6, y + s * 2.15, s * 0.2); pen.fill('#fff6c8');
}
function fieldPlot(pen, w, d, C, sprouts = true) {
  const top = C.top ?? '#8a5e3a';
  const { dx, dy } = platform(pen, w, d, { top }, {});
  pen.ctx.save(); pen.begin(); pen.poly([[-w / 2, 14], [w / 2, 14], [w / 2 + dx, dy + 14], [-w / 2 + dx, dy + 14]]); pen.ctx.clip();
  for (let i = 1; i < 5; i++) line(pen, [[-w / 2 + dx * i / 5, 14 + dy * i / 5], [w / 2 + dx * i / 5, 14 + dy * i / 5]], 4, alpha(shade(top, 0.35), 0.6));
  if (sprouts) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const u = (j + 0.5) / 4, t = (i + 0.5) / 4; const px = -w / 2 + w * u + dx * t, py = 14 + dy * t + 2; line(pen, [[px, py], [px, py + 9]], 2.2, '#5cc96b'); pen.begin(); pen.ellipse(px - 3, py + 8, 4, 2.2, 0.5, 0, Math.PI * 2); pen.fill('#7bd36a'); pen.begin(); pen.ellipse(px + 3, py + 10, 4, 2.2, -0.5, 0, Math.PI * 2); pen.fill('#9be08a'); }
  pen.ctx.restore();
}
function fxBurst(pen, x, y, s, col) {
  pen.ctx.save(); pen.shadowColor = col; pen.shadowBlur = pen.U(s * 0.4);
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + 0.3; line(pen, [[x + Math.cos(a) * s * 0.4, y + Math.sin(a) * s * 0.4], [x + Math.cos(a) * s, y + Math.sin(a) * s]], s * 0.08, alpha(lighten(col, 0.4), 0.9)); }
  pen.begin(); pen.circle(x, y, s * 0.28); pen.fill(alpha('#ffffff', 0.6)); pen.ctx.restore();
}

// ───────────────────────── 六座建筑 × 三阶 ─────────────────────────
const C_WOOD = { wall: '#f1dcb4', wallDark: '#d9b98a', beam: '#8a5a3a', roof: '#d9533a', roofDark: '#a63a26', trim: '#f2c864', door: '#8a5a3a', wood: UI.woodM, stone: '#9a8f84', stoneDark: '#7a6f64' };
const C_JADE = { ...C_WOOD, wall: '#f6ead0', wallDark: '#dcc9a0', roof: '#5fc9b0', roofDark: '#2f9a86', trim: '#f2c864' };
const C_GOLD = { ...C_WOOD, wall: '#fff3dc', wallDark: '#ecd7a8', roof: '#f2c864', roofDark: '#c9962e', trim: '#ff5a3d', beam: '#a63a26', door: '#a63a26' };

/** 返回该建筑某阶的部件数组：{ slot, bone, pivot:[x,y], draw(pen) }（自后向前） */
export function buildingParts(id, lv) {
  const P = [];
  const part = (slot, bone, pivot, draw) => P.push({ slot, bone, pivot, draw });
  const base = () => part('base', 'body', [0, 0], pen => groundShadow(pen, 0, 2, 150 + lv * 20, 20 + lv * 3, 0.32));
  switch (id) {
    case 'center':
      if (lv === 1) {
        base();
        part('back', 'body', [0, 0], pen => { rock(pen, -95, 4, 16, { rock: '#9a8f84', moss: '#6cc97a' }); rock(pen, 100, 4, 12, { rock: '#8a8478' }); });
        part('body', 'body', [0, 0], pen => {
          cel(pen, q => q.roundRect(-58, 0, 116, 78, 14), '#d9b98a', { ol: OL, size: 60, top: 78, bottom: 0, shade: 0.16 });
          pen.ctx.save(); pen.begin(); pen.roundRect(-58, 0, 116, 78, 14); pen.ctx.clip(); for (let i = 1; i < 6; i++) line(pen, [[-58 + 116 * i / 6, 0], [-58 + 116 * i / 6, 78]], 2, alpha('#8a5a3a', 0.35)); line(pen, [[-40, 60], [-10, 48], [8, 62]], 2, alpha('#6b4226', 0.6)); pen.ctx.restore();
          cel(pen, q => { q.begin(); q.moveTo(-74, 76); q.quad(0, 150, 74, 76); q.quad(0, 88, -74, 76); q.close(); }, '#d9a96b', { ol: OL, size: 80, top: 140, bottom: 76, shade: 0.18 });
          for (let i = 0; i < 9; i++) line(pen, [[-70 + i * 17, 78 + Math.sin((i / 8) * Math.PI) * 8], [-60 + i * 15, 96 + Math.sin((i / 8) * Math.PI) * 28]], 1.6, alpha('#8a5a3a', 0.4));
          cel(pen, q => { q.begin(); q.moveTo(-16, 0); q.lineTo(16, 0); q.lineTo(16, 36); q.arc(0, 36, 16, 0, Math.PI); q.close(); }, '#6b4226', { ol: OL, size: 16, top: 52, bottom: 0, shade: 0.2 });
          window_(pen, 38, 44, 11, C_WOOD, true, true);
        });
        part('deco', 'body', [0, 0], pen => { });
      } else if (lv === 2) {
        base();
        part('back', 'body', [0, 0], pen => { tree(pen, -130, 2, 26, { leaf: '#7bd36a', trunk: '#8a5a3a' }); });
        part('body', 'body', [0, 0], pen => { const r = house(pen, { w: 170, h: 120, rh: 60, ov: 12, d: 90 }, C_JADE, { planks: true }); chimney(pen, 40, r.ey + 40, 22, C_JADE); });
        part('smoke', 'smoke', [40, 82], pen => smoke(pen, 0, 0, 22));
        part('deco', 'body', [0, 0], pen => { lantern(pen, -96, 60, 14); lantern(pen, 96, 60, 14); });
        part('glow', 'glow', [0, 70], pen => glowRing(pen, 0, 0, 120, 30, '#7fd1b9', 0.45));
      } else {
        base();
        part('back', 'body', [0, 0], pen => { tree(pen, -150, 2, 30, { leaf: '#7bd36a' }); crystal(pen, 140, 2, 34, '#7fd1b9', 0.2); crystal(pen, 125, 2, 22, '#a8e8ff', -0.3); });
        part('glow', 'glow', [0, 80], pen => glowRing(pen, 0, 0, 150, 36, '#f2c864', 0.5));
        part('body', 'body', [0, 0], pen => { const r = house(pen, { w: 230, h: 140, rh: 66, ov: 14, d: 110 }, C_GOLD, { upper: true, planks: true }); chimney(pen, 60, r.ey + 44, 24, C_GOLD); });
        part('smoke', 'smoke', [60, 90], pen => smoke(pen, 0, 0, 24));
        part('ring', 'ring', [0, 190], pen => starRing(pen, 0, 0, 130, '#f2c864'));
        part('deco', 'body', [0, 0], pen => { lantern(pen, -128, 70, 16, '#ff5a3d'); lantern(pen, 128, 70, 16, '#ff5a3d'); lantern(pen, -60, 150, 12, '#ff5a3d'); lantern(pen, 60, 150, 12, '#ff5a3d'); });
      }
      break;
    case 'farm':
      if (lv === 1) {
        base();
        part('body', 'body', [0, 0], pen => fieldPlot(pen, 180, 100, { top: '#8a5e3a' }, true));
        part('back', 'body', [0, 0], pen => { house(pen, { w: 70, h: 54, rh: 30, ov: 6, d: 40 }, C_WOOD, {}); pen.ctx.save(); pen.ctx.translate(pen.X(0), pen.Y(0)); pen.ctx.restore(); });
        part('deco', 'body', [0, 0], pen => { rock(pen, 130, 4, 12, {}); pen.begin(); pen.capsule(-120, 4, -110, 40, 4); pen.fill('#8a5a3a'); pen.stroke('#4a2f23', 2); pen.begin(); pen.capsule(-140, 4, -124, 34, 4); pen.fill('#8a5a3a'); pen.stroke('#4a2f23', 2); });
      } else if (lv === 2) {
        base();
        part('back', 'body', [0, 0], pen => { tree(pen, -125, 2, 30, { leaf: '#6cc97a' }); tree(pen, 130, 2, 24, { leaf: '#9be08a' }); });
        part('body', 'body', [0, 0], pen => { const [dx, dy] = ob(0, 0, 60); house(pen, { w: 90, h: 70, rh: 36, ov: 8, d: 60 }, C_WOOD, {}); fieldPlot(pen, 160, 90, { top: '#9c683d' }, true); });
        part('deco', 'body', [0, 0], pen => { });
      } else {
        base();
        part('glow', 'glow', [0, 60], pen => glowRing(pen, 0, 0, 140, 34, '#9be08a', 0.5));
        part('back', 'body', [0, 0], pen => { tree(pen, 0, 10, 56, { leaf: '#7bd36a', trunk: '#6b4226' }, '#c5f0a8'); crystal(pen, -140, 2, 26, '#a8e8ff', 0.2); });
        part('body', 'body', [0, 0], pen => { house(pen, { w: 110, h: 84, rh: 44, ov: 9, d: 70 }, C_JADE, { windowGlow: true }); fieldPlot(pen, 200, 100, { top: '#9c683d' }, true); });
        part('deco', 'body', [0, 0], pen => { lantern(pen, -150, 60, 13); lantern(pen, 150, 60, 13); });
      }
      break;
    case 'mine':
      if (lv === 1) {
        base();
        part('body', 'body', [0, 0], pen => {
          rock(pen, 0, 0, 90, { rock: '#8a8478', moss: '#6cc97a' });
          cel(pen, q => { q.begin(); q.moveTo(-30, 0); q.lineTo(30, 0); q.lineTo(30, 44); q.arc(0, 44, 30, 0, Math.PI); q.close(); }, '#2b1b14', { ol: OL, size: 30, top: 74, bottom: 0, shade: 0 });
          box(pen, -34, 0, 8, 50, 2, UI.woodM, { ol: 2.4 }); box(pen, 26, 0, 8, 50, 2, UI.woodM, { ol: 2.4 }); box(pen, -38, 50, 76, 8, 2, UI.woodD, { ol: 2.4 });
        });
        part('deco', 'body', [0, 0], pen => { // 矿车
          box(pen, 70, 2, 46, 24, 4, '#7a8a9a', { ol: 2.4 }); cel(pen, q => q.circle(80, 4, 7), UI.woodD, { ol: 2, size: 7, top: 11, bottom: -3 }); cel(pen, q => q.circle(106, 4, 7), UI.woodD, { ol: 2, size: 7, top: 11, bottom: -3 });
          rock(pen, 84, 20, 9, {}); rock(pen, 100, 20, 8, {});
        });
      } else if (lv === 2) {
        base();
        part('back', 'body', [0, 0], pen => { crystal(pen, -110, 0, 36, '#7fd8ff', -0.15); crystal(pen, 118, 0, 28, '#a8e8ff', 0.25); });
        part('body', 'body', [0, 0], pen => {
          rock(pen, 0, 0, 110, { rock: '#8a8478', moss: '#6cc97a' });
          cel(pen, q => { q.begin(); q.moveTo(-34, 0); q.lineTo(34, 0); q.lineTo(34, 50); q.arc(0, 50, 34, 0, Math.PI); q.close(); }, '#2b1b14', { ol: OL, size: 34, top: 84, bottom: 0, shade: 0 });
          box(pen, -40, 0, 9, 56, 2, UI.woodM, { ol: 2.4 }); box(pen, 31, 0, 9, 56, 2, UI.woodM, { ol: 2.4 }); box(pen, -44, 56, 88, 9, 2, UI.woodD, { ol: 2.4 });
          crystal(pen, -20, 70, 24, '#7fd8ff', -0.2); crystal(pen, 26, 72, 18, '#a8e8ff', 0.3);
        });
        part('deco', 'body', [0, 0], pen => { line(pen, [[40, 2], [150, 8]], 3, '#6b4226'); line(pen, [[40, 10], [150, 16]], 3, '#6b4226'); box(pen, 80, 12, 50, 26, 4, '#7a8a9a', { ol: 2.4 }); cel(pen, q => q.circle(92, 14, 8), UI.woodD, { ol: 2, size: 8, top: 22, bottom: 6 }); cel(pen, q => q.circle(118, 14, 8), UI.woodD, { ol: 2, size: 8, top: 22, bottom: 6 }); crystal(pen, 98, 34, 14, '#7fd8ff', 0.2); crystal(pen, 112, 34, 10, '#a8e8ff', -0.3); });
      } else {
        base();
        part('glow', 'glow', [0, 70], pen => glowRing(pen, 0, 0, 150, 40, '#7fd8ff', 0.5));
        part('back', 'body', [0, 0], pen => { crystal(pen, -130, 0, 60, '#7fd8ff', -0.1); crystal(pen, -100, 0, 40, '#a8e8ff', 0.2); crystal(pen, 135, 0, 52, '#a8e8ff', 0.2); crystal(pen, 110, 0, 34, '#c77dff', -0.2); });
        part('body', 'body', [0, 0], pen => {
          rock(pen, 0, 0, 125, { rock: '#7a7468', moss: '#6cc97a' });
          cel(pen, q => { q.begin(); q.moveTo(-40, 0); q.lineTo(40, 0); q.lineTo(40, 56); q.arc(0, 56, 40, 0, Math.PI); q.close(); }, '#1a1010', { ol: OL, size: 40, top: 96, bottom: 0, shade: 0 });
          box(pen, -48, 0, 10, 62, 2, UI.woodM, { ol: 2.4 }); box(pen, 38, 0, 10, 62, 2, UI.woodM, { ol: 2.4 }); box(pen, -52, 62, 104, 10, 2, UI.woodD, { ol: 2.4 });
          crystal(pen, -24, 80, 30, '#7fd8ff', -0.2); crystal(pen, 30, 82, 22, '#a8e8ff', 0.3); crystal(pen, 2, 78, 18, '#c77dff', 0);
        });
        part('deco', 'body', [0, 0], pen => { lantern(pen, -120, 60, 14, '#7fd8ff'); lantern(pen, 120, 60, 14, '#7fd8ff'); });
      }
      break;
    case 'workshop':
      if (lv === 1) {
        base();
        part('back', 'body', [0, 0], pen => { rock(pen, -110, 2, 20, {}); rock(pen, 115, 2, 16, {}); });
        part('body', 'body', [0, 0], pen => {
          cel(pen, q => q.smooth([[-60, 0, 0.3], [-66, 50, 0.5], [-40, 92, 0.5], [40, 92, 0.5], [66, 50, 0.5], [60, 0, 0.3]]), '#8a8478', { ol: OL, size: 60, top: 92, bottom: 0, shade: 0.22, soft: 0.06 });
          cel(pen, q => { q.begin(); q.moveTo(-26, 0); q.lineTo(26, 0); q.lineTo(26, 30); q.arc(0, 30, 26, 0, Math.PI); q.close(); }, '#2b1b14', { ol: OL, size: 26, top: 56, bottom: 0, shade: 0 });
          cel(pen, q => q.roundRect(-70, 92, 140, 12, 4), '#6b665c', { ol: OL, size: 12, top: 104, bottom: 92, shade: 0.14 });
          chimney(pen, 30, 104, 20, { stone: '#8a8478', stoneDark: '#6b665c' });
        });
        part('glow', 'glow', [0, 28], pen => glowRing(pen, 0, 0, 44, 30, '#ff7a3d', 0.9));
        part('smoke', 'smoke', [30, 140], pen => smoke(pen, 0, 0, 18, '#d9d0c5'));
        part('deco', 'body', [0, 0], pen => { box(pen, 80, 2, 40, 10, 3, '#5b6674', { ol: 2.4 }); box(pen, 86, 12, 28, 12, 3, '#7a8694', { ol: 2.4 }); box(pen, 92, 24, 16, 6, 2, '#5b6674', { ol: 2.2 }); line(pen, [[-110, 4], [-90, 40]], 4, '#8a5a3a'); box(pen, -96, 36, 16, 10, 2, '#7a8694', { ol: 2.2 }); });
      } else if (lv === 2) {
        base();
        part('back', 'body', [0, 0], pen => { line(pen, [[-150, 2], [150, 2]], 10, '#4fa8ff'); line(pen, [[-150, 8], [150, 8]], 3, alpha('#ffffff', 0.5)); });
        part('body', 'body', [0, 0], pen => { const r = house(pen, { w: 160, h: 110, rh: 54, ov: 12, d: 90 }, { ...C_WOOD, roof: '#a9713f', roofDark: '#6b4226' }, { planks: true }); chimney(pen, -30, r.ey + 36, 20, C_WOOD); });
        part('wheel', 'wheel', [118, 56], pen => waterWheel(pen, 0, 0, 44, C_WOOD));
        part('smoke', 'smoke', [-30, 80], pen => smoke(pen, 0, 0, 20));
        part('glow', 'glow', [118, 0], pen => glowRing(pen, 0, 0, 70, 18, '#7fd8ff', 0.6));
        part('deco', 'body', [0, 0], pen => { lantern(pen, -90, 60, 13); });
      } else {
        base();
        part('back', 'body', [0, 0], pen => { line(pen, [[-170, 2], [170, 2]], 12, '#4fa8ff'); line(pen, [[-170, 9], [170, 9]], 3, alpha('#ffffff', 0.5)); tree(pen, -150, 2, 24, { leaf: '#9be08a' }); });
        part('glow', 'glow', [0, 70], pen => glowRing(pen, 0, 0, 150, 36, '#ff9a3d', 0.5));
        part('body', 'body', [0, 0], pen => { const r = house(pen, { w: 190, h: 130, rh: 60, ov: 14, d: 100 }, { ...C_GOLD, roof: '#e0552a', roofDark: '#a63a26', trim: '#f2c864' }, { upper: true, planks: true }); chimney(pen, 50, r.ey + 40, 24, C_GOLD); });
        part('wheel', 'wheel', [140, 60], pen => waterWheel(pen, 0, 0, 50, C_WOOD));
        part('smoke', 'smoke', [50, 84], pen => smoke(pen, 0, 0, 24, '#f4e8dc'));
        part('deco', 'body', [0, 0], pen => { lantern(pen, -110, 64, 15, '#ff5a3d'); lantern(pen, 110, 150, 12, '#ff5a3d'); });
      }
      break;
    case 'dojo':
      if (lv === 1) {
        base();
        part('body', 'body', [0, 0], pen => { platform(pen, 190, 90, { top: '#c9b08c' }, { tiles: true }); });
        part('deco', 'body', [0, 0], pen => { dummy(pen, -40, 16, 34, {}); rock(pen, 70, 16, 14, {}); box(pen, 40, 16, 50, 10, 3, UI.woodM, { ol: 2.4 }); line(pen, [[46, 26], [84, 26]], 3, '#c9d3e0'); });
      } else if (lv === 2) {
        base();
        part('body', 'body', [0, 0], pen => { platform(pen, 220, 100, { top: '#c9b08c' }, { tiles: true }); });
        part('banner', 'banner', [-96, 16], pen => banner(pen, 0, 0, 26, '#e5533d'));
        part('banner2', 'banner', [96, 16], pen => banner(pen, 0, 0, 26, '#e5533d'));
        part('deco', 'body', [0, 0], pen => { dummy(pen, -50, 16, 38, {}); box(pen, 50, 16, 60, 12, 3, UI.woodD, { ol: 2.4 }); line(pen, [[58, 28], [58, 90]], 3, '#c9d3e0'); line(pen, [[74, 28], [74, 100]], 3, '#c9d3e0'); line(pen, [[90, 28], [90, 84]], 3, '#c9d3e0'); for (const x of [58, 74, 90]) box(pen, x - 5, 26, 10, 8, 2, '#f2c864', { ol: 2 }); });
      } else {
        base();
        part('back', 'body', [0, 0], pen => { tree(pen, -150, 2, 30, { leaf: '#ff8a6a' }); });
        part('glow', 'glow', [0, 70], pen => glowRing(pen, 0, 0, 150, 36, '#ff5a3d', 0.45));
        part('body', 'body', [0, 0], pen => { platform(pen, 240, 110, { top: '#c9b08c' }, { tiles: true }); const [dx, dy] = ob(0, 0, 40); house(pen, { w: 150, h: 110, rh: 50, ov: 12, d: 80 }, { ...C_WOOD, roof: '#2f6b7a', roofDark: '#1f4a56', wall: '#fff3dc', wallDark: '#e8d0a8', door: '#a63a26' }, { upper: true }); });
        part('banner', 'banner', [-140, 16], pen => banner(pen, 0, 0, 30, '#e5533d'));
        part('banner2', 'banner', [140, 16], pen => banner(pen, 0, 0, 30, '#e5533d'));
        part('ring', 'ring', [0, 240], pen => starRing(pen, 0, 0, 90, '#ff5a3d'));
        part('deco', 'body', [0, 0], pen => { dummy(pen, -60, 16, 40, {}); box(pen, 60, 16, 60, 12, 3, UI.woodD, { ol: 2.4 }); for (const x of [68, 84, 100, 114]) line(pen, [[x, 28], [x, 96]], 3, '#c9d3e0'); });
      }
      break;
    case 'altar':
      if (lv === 1) {
        base();
        part('body', 'body', [0, 0], pen => {
          cel(pen, q => q.ellipse(0, 16, 110, 40), '#8a8478', { ol: OL, size: 60, top: 56, bottom: -24, shade: 0.2 });
          pen.begin(); pen.ellipse(0, 24, 90, 30); pen.stroke(alpha('#f2c864', 0.7), 3); pen.begin(); pen.ellipse(0, 24, 60, 20); pen.stroke(alpha('#f2c864', 0.5), 2);
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; pen.begin(); pen.circle(Math.cos(a) * 75, 24 + Math.sin(a) * 25, 3.5); pen.fill('#f2c864'); }
          rock(pen, -40, 40, 14, { rock: '#9a8f84', moss: '#6cc97a' }); rock(pen, 30, 42, 11, { rock: '#8a8478' }); crystal(pen, 0, 46, 22, '#c77dff', 0.1);
        });
      } else if (lv === 2) {
        base();
        part('glow', 'glow', [0, 60], pen => glowRing(pen, 0, 0, 130, 34, '#c77dff', 0.5));
        part('body', 'body', [0, 0], pen => {
          platform(pen, 200, 90, { top: '#8a8478' }, { tiles: true });
          cel(pen, q => q.ellipse(0, 50, 70, 24), '#9a8f84', { ol: OL, size: 40, top: 74, bottom: 26, shade: 0.16 });
          for (const [x, y, s] of [[-50, 70, 16], [50, 74, 14], [0, 86, 20]]) crystal(pen, x, y, s, '#c77dff', x / 200);
          pen.begin(); pen.ellipse(0, 56, 50, 16); pen.stroke('#f2c864', 2.4);
        });
        part('ring', 'ring', [0, 120], pen => starRing(pen, 0, 0, 90, '#c77dff'));
        part('deco', 'body', [0, 0], pen => { lantern(pen, -90, 30, 12, '#c77dff'); lantern(pen, 90, 30, 12, '#c77dff'); });
      } else {
        base();
        part('glow', 'glow', [0, 80], pen => glowRing(pen, 0, 0, 160, 40, '#8a6bff', 0.5));
        part('body', 'body', [0, 0], pen => {
          platform(pen, 240, 100, { top: '#7a7468' }, { tiles: true });
          platform2(pen, 150, 70, 24, '#8a8478');
          cel(pen, q => q.ellipse(0, 60, 60, 20), '#9a8f84', { ol: OL, size: 40, top: 80, bottom: 40, shade: 0.16 });
          for (const [x, y, s, c] of [[-40, 76, 18, '#c77dff'], [40, 80, 16, '#a8e8ff'], [0, 92, 24, '#8a6bff']]) crystal(pen, x, y, s, c, x / 150);
        });
        part('ring', 'ring', [0, 150], pen => starRing(pen, 0, 0, 130, '#8a6bff'));
        part('ring2', 'ring', [0, 110], pen => starRing(pen, 0, 0, 100, '#c77dff'));
        part('deco', 'body', [0, 0], pen => { lantern(pen, -110, 34, 14, '#8a6bff'); lantern(pen, 110, 34, 14, '#8a6bff'); crystal(pen, -150, 2, 30, '#a8e8ff', -0.2); crystal(pen, 150, 2, 28, '#c77dff', 0.2); });
      }
      break;
    default: throw new Error('unknown building ' + id);
  }
  // 升级特效（所有阶共用，默认隐藏）
  part('fx', 'fx', [0, 90], pen => fxBurst(pen, 0, 0, 150, '#f2c864'));
  return P;
}

function platform2(pen, w, d, y, col) {
  const [dx, dy] = ob(0, 0, d), hw = w / 2, h = 10;
  poly(pen, [[-hw, y], [hw, y], [hw, y + h], [-hw, y + h]], shade(col, 0.25), { shade: 0.1 });
  poly(pen, [[-hw, y + h], [hw, y + h], [hw + dx, dy + y + h], [-hw + dx, dy + y + h]], col, { shade: 0.08 });
}

/** 静态 PNG（某一阶） */
export function renderBuilding(id, lv) {
  const { canvas, ctx } = makeCanvas(CANVAS, CANVAS);
  const pen = new Pen(ctx, CANVAS / 2, CANVAS * 0.9, 1); // 锚点：底边中央 (0.5, 0.1) → 画布 y = 400 - 40
  for (const p of buildingParts(id, lv)) if (p.slot !== 'fx') p.draw(pen.clone(pen.X(p.pivot[0]), pen.Y(p.pivot[1]), 1), {});
  return canvas;
}

export async function buildBuildings({ rows, savePng, log }) {
  let n = 0;
  for (const r of rows) {
    if (r.entity !== 'building-icon') continue;
    const m = r.key.split('/').pop().match(/^(center|farm|mine|workshop|dojo|altar)_lv(\d)$/);
    if (!m) continue;
    savePng(renderBuilding(m[1], +m[2]), r.key); n++;
  }
  log(`buildings(png): ${n}`);
}
