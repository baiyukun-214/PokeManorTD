// 画布与基础 UI 绘图工具：所有 UI 以"设计 px"作画，ctx 已按 DPR 放大，导出即为 2×。
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { UI, mix, lighten, darken, shade, alpha, adjust } from './color.js';

export const DPR = 2;

export function makeCanvas(w, h, dpr = DPR) {
  const canvas = createCanvas(Math.round(w * dpr), Math.round(h * dpr));
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  return { canvas, ctx, w, h };
}

export function roundRect(ctx, x, y, w, h, r) {
  if (typeof r === 'number') r = [r, r, r, r];
  const [tl, tr, br, bl] = r.map(v => Math.max(0, Math.min(v, w / 2, h / 2)));
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br); ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl); ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

export const lg = (ctx, x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [t, c] of stops) g.addColorStop(t, c); return g; };
export const rg = (ctx, cx, cy, r, stops) => { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); for (const [t, c] of stops) g.addColorStop(t, c); return g; };

/** 木纹填充（在当前裁剪区内绘制横向波纹木纹） */
export function woodGrain(ctx, x, y, w, h, base = UI.woodM, seed = 3, strength = 0.13) {
  ctx.save();
  ctx.fillStyle = lg(ctx, 0, y, 0, y + h, [[0, lighten(base, 0.16)], [0.5, base], [1, darken(base, 0.08)]]);
  ctx.fillRect(x, y, w, h);
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < Math.max(5, h / 22); i++) {
    const yy = y + rnd() * h, amp = 1 + rnd() * 2.5, len = 80 + rnd() * 200;
    ctx.beginPath();
    for (let xx = x - 10; xx < x + w + 10; xx += 8) {
      const py = yy + Math.sin((xx / len) * Math.PI * 2 + i) * amp;
      if (xx === x - 10) ctx.moveTo(xx, py); else ctx.lineTo(xx, py);
    }
    ctx.strokeStyle = alpha(darken(base, 0.5), strength * (0.5 + rnd() * 0.5)); ctx.lineWidth = 1 + rnd(); ctx.stroke();
  }
  ctx.restore();
}

/** 玉石填充：半透渐变 + 顶部高光带 */
export function jadeFill(ctx, x, y, w, h, base = UI.jade) {
  ctx.fillStyle = lg(ctx, 0, y, 0, y + h, [[0, lighten(base, 0.35)], [0.45, base], [1, darken(base, 0.18)]]);
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = lg(ctx, 0, y, 0, y + h * 0.45, [[0, alpha('#ffffff', 0.45)], [1, alpha('#ffffff', 0)]]);
  ctx.fillRect(x, y, w, h * 0.45);
}

/** 金边：外深线 + 金色主体 + 内高光 */
export function goldBorder(ctx, pathFn, wDesign = 3) {
  ctx.save();
  pathFn(); ctx.strokeStyle = darken(UI.goldD, 0.45); ctx.lineWidth = wDesign + 2; ctx.stroke();
  pathFn(); ctx.strokeStyle = UI.goldD; ctx.lineWidth = wDesign; ctx.stroke();
  pathFn(); ctx.strokeStyle = lg(ctx, 0, 0, 0, 40, [[0, UI.goldL], [1, UI.gold]]); ctx.lineWidth = Math.max(1, wDesign - 1.4); ctx.stroke();
  ctx.restore();
}

export function inkOutline(ctx, pathFn, w = 2, color = UI.ink) { pathFn(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); }

/** 角落铆钉 */
export function stud(ctx, x, y, r = 5) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = lg(ctx, x, y - r, x, y + r, [[0, UI.goldL], [1, UI.goldD]]); ctx.fill();
  ctx.strokeStyle = darken(UI.goldD, 0.4); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', 0.7); ctx.fill();
}

/** 云纹角饰（仙府感）：三段圆弧 */
export function cloudOrnament(ctx, x, y, s = 1, flipX = 1, flipY = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * flipX, s * flipY);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.arc(9, -7, 9, Math.PI * 0.9, Math.PI * 0.05, false); ctx.arc(24, -4, 6, Math.PI, Math.PI * 0.1);
  ctx.lineTo(30, 0); ctx.closePath();
  ctx.fillStyle = UI.gold; ctx.fill(); ctx.strokeStyle = darken(UI.goldD, 0.4); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
}

/**
 * 通用木质/玉石面板（九宫格母版）。返回 canvas。
 * o: { r, inset, kind:'wood'|'jade'|'dark'|'paper', studs, ornaments, inner:true }
 */
export function panel(w, h, o = {}) {
  const { canvas, ctx } = makeCanvas(w, h);
  const r = o.r ?? Math.min(36, w * 0.08, h * 0.08), ins = o.inset ?? 40, kind = o.kind ?? 'wood';
  const corner = o.cornerMode ?? 'same';
  const rr = corner === 'bottom-square' ? [r, r, 0, 0] : r;
  // 外描边 + 底色
  roundRect(ctx, 1.2, 1.2, w - 2.4, h - 2.4, rr); ctx.fillStyle = kind === 'dark' ? '#2b1b14' : UI.woodD; ctx.fill();
  ctx.save(); roundRect(ctx, 3, 3, w - 6, h - 6, typeof rr === 'number' ? r - 3 : [r - 3, r - 3, 0, 0]); ctx.clip();
  if (kind === 'wood') woodGrain(ctx, 0, 0, w, h, UI.woodM, o.seed ?? 3);
  else if (kind === 'jade') jadeFill(ctx, 0, 0, w, h, UI.jade);
  else if (kind === 'dark') { ctx.fillStyle = lg(ctx, 0, 0, 0, h, [[0, '#4a3a30'], [1, '#2e2018']]); ctx.fillRect(0, 0, w, h); }
  else { ctx.fillStyle = lg(ctx, 0, 0, 0, h, [[0, UI.paper], [1, UI.cream]]); ctx.fillRect(0, 0, w, h); }
  ctx.restore();
  // 内嵌米白内容区
  if (o.inner !== false) {
    const m = ins * 0.42;
    ctx.save(); roundRect(ctx, m, m, w - m * 2, h - m * 2, Math.max(6, r - m)); ctx.clip();
    ctx.fillStyle = lg(ctx, 0, m, 0, h - m, [[0, '#fffaf0'], [1, '#f6e9d2']]); ctx.fillRect(0, 0, w, h);
    // 内阴影
    ctx.strokeStyle = alpha(UI.woodD, 0.18); ctx.lineWidth = 8; roundRect(ctx, m - 2, m - 2, w - m * 2 + 4, h - m * 2 + 4, Math.max(6, r - m)); ctx.stroke();
    ctx.restore();
    inkOutline(ctx, () => roundRect(ctx, m, m, w - m * 2, h - m * 2, Math.max(6, r - m)), 1.6, alpha(UI.woodD, 0.55));
  }
  goldBorder(ctx, () => roundRect(ctx, 3.5, 3.5, w - 7, h - 7, typeof rr === 'number' ? r - 3.5 : [r - 3.5, r - 3.5, 0, 0]), o.gold ?? 3);
  if (o.studs !== false) {
    const d = ins * 0.5;
    for (const [x, y] of [[d, d], [w - d, d], [d, h - d], [w - d, h - d]]) stud(ctx, x, y, Math.min(6, ins * 0.14));
  }
  if (o.ornaments) {
    cloudOrnament(ctx, ins * 0.95, ins * 0.78, 1, 1, 1); cloudOrnament(ctx, w - ins * 0.95, ins * 0.78, 1, -1, 1);
  }
  return canvas;
}

/** 按钮：三态。kind: 'primary'|'secondary'|'ad'|'icon'|'buy'；state: 'n'|'p'|'d' */
export function button(w, h, o = {}) {
  const kind = o.kind ?? 'primary', state = o.state ?? 'n';
  const { canvas, ctx } = makeCanvas(w, h);
  const r = o.r ?? (kind === 'icon' ? w / 2 : Math.min(h * 0.42, 34));
  const thick = Math.max(4, Math.round(h * 0.07));
  const press = state === 'p' ? Math.round(thick * 0.7) : 0;
  let base = kind === 'primary' ? '#ff7a3d' : kind === 'secondary' ? UI.jadeD : kind === 'ad' ? UI.gold : kind === 'icon' ? UI.woodL : UI.jadeD;
  let deep = kind === 'primary' ? '#d14a1e' : kind === 'ad' ? UI.goldD : darken(base, 0.3);
  if (state === 'd') { base = adjust(base, { s: -0.55, l: 0.08 }); deep = adjust(deep, { s: -0.5 }); }
  if (state === 'p') { base = darken(base, 0.08); deep = darken(deep, 0.08); }
  const shift = press;
  // 厚度层
  roundRect(ctx, 1.5, 1.5 + thick, w - 3, h - thick - 3, r); ctx.fillStyle = deep; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.2; ctx.stroke();
  // 顶面
  ctx.save(); ctx.translate(0, shift);
  const face = () => roundRect(ctx, 1.5, 1.5, w - 3, h - thick - 1, r);
  face(); ctx.fillStyle = lg(ctx, 0, 0, 0, h - thick, [[0, lighten(base, 0.28)], [0.5, base], [1, darken(base, 0.06)]]); ctx.fill();
  ctx.save(); face(); ctx.clip();
  ctx.fillStyle = lg(ctx, 0, 2, 0, (h - thick) * 0.5, [[0, alpha('#ffffff', 0.5)], [1, alpha('#ffffff', 0)]]); ctx.fillRect(0, 0, w, (h - thick) * 0.5);
  ctx.restore();
  face(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.2; ctx.stroke();
  if (kind === 'icon' || kind === 'ad') goldBorder(ctx, () => roundRect(ctx, 4.5, 4.5, w - 9, h - thick - 7, Math.max(4, r - 3)), 1.6);
  ctx.restore();
  if (state === 'd') { ctx.save(); roundRect(ctx, 0, 0, w, h, r); ctx.clip(); ctx.fillStyle = alpha('#ffffff', 0.3); ctx.fillRect(0, 0, w, h); ctx.restore(); }
  return canvas;
}

/** 进度条：bg（深色凹槽）或 fill（白色，程序染色） */
export function bar(w, h, fill = false) {
  const { canvas, ctx } = makeCanvas(w, h);
  const r = h / 2;
  if (!fill) {
    roundRect(ctx, 1, 1, w - 2, h - 2, r); ctx.fillStyle = lg(ctx, 0, 0, 0, h, [[0, '#5a3a26'], [1, '#3a2216']]); ctx.fill();
    ctx.strokeStyle = UI.ink; ctx.lineWidth = 1.6; ctx.stroke();
    roundRect(ctx, 2.5, 2.5, w - 5, h - 5, r - 1.5); ctx.strokeStyle = alpha('#ffffff', 0.12); ctx.lineWidth = 1; ctx.stroke();
  } else {
    roundRect(ctx, 1, 1, w - 2, h - 2, r); ctx.fillStyle = lg(ctx, 0, 0, 0, h, [[0, '#ffffff'], [0.55, '#f4f4f4'], [1, '#d9d9d9']]); ctx.fill();
    ctx.save(); roundRect(ctx, 1, 1, w - 2, h - 2, r); ctx.clip();
    ctx.fillStyle = lg(ctx, 0, 1, 0, h * 0.5, [[0, alpha('#ffffff', 0.9)], [1, alpha('#ffffff', 0)]]); ctx.fillRect(0, 0, w, h * 0.5);
    ctx.restore();
    ctx.strokeStyle = alpha(UI.ink, 0.35); ctx.lineWidth = 1.2; roundRect(ctx, 1, 1, w - 2, h - 2, r); ctx.stroke();
  }
  return canvas;
}

/** 背包格：normal | locked | highlight | selected */
export function bagCell(size, state) {
  const { canvas, ctx } = makeCanvas(size, size);
  const r = size * 0.18, m = 2;
  const base = state === 'locked' ? '#6a5a4e' : state === 'highlight' ? UI.jade : state === 'selected' ? UI.gold : '#c58b55';
  roundRect(ctx, m, m, size - m * 2, size - m * 2, r);
  ctx.fillStyle = lg(ctx, 0, 0, 0, size, [[0, lighten(base, 0.18)], [1, darken(base, 0.12)]]); ctx.fill();
  ctx.save(); roundRect(ctx, m, m, size - m * 2, size - m * 2, r); ctx.clip();
  if (state === 'normal') woodGrain(ctx, 0, 0, size, size, base, 5, 0.25);
  if (state === 'locked') { ctx.fillStyle = alpha('#2b1b14', 0.35); ctx.fillRect(0, 0, size, size); ctx.strokeStyle = alpha('#000000', 0.18); ctx.lineWidth = 3; for (let i = -size; i < size * 2; i += 10) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + size, size); ctx.stroke(); } }
  if (state === 'highlight') { ctx.fillStyle = lg(ctx, 0, 0, 0, size, [[0, alpha('#ffffff', 0.5)], [1, alpha('#ffffff', 0)]]); ctx.fillRect(0, 0, size, size); }
  if (state === 'selected') jadeFill(ctx, 0, 0, size, size, UI.gold);
  ctx.restore();
  // 内凹阴影
  ctx.save(); roundRect(ctx, m, m, size - m * 2, size - m * 2, r); ctx.clip();
  ctx.strokeStyle = alpha(UI.ink, state === 'locked' ? 0.12 : 0.28); ctx.lineWidth = 6; roundRect(ctx, m - 1, m - 1, size - m * 2 + 2, size - m * 2 + 2, r); ctx.stroke();
  ctx.restore();
  if (state === 'highlight' || state === 'selected') goldBorder(ctx, () => roundRect(ctx, 3, 3, size - 6, size - 6, r - 3), 2.2);
  inkOutline(ctx, () => roundRect(ctx, m, m, size - m * 2, size - m * 2, r), 2, state === 'locked' ? '#3a2a22' : UI.ink);
  return canvas;
}

/** 占格轮廓：ok | deny */
export function footprint(size, ok) {
  const { canvas, ctx } = makeCanvas(size, size);
  const r = size * 0.18, col = ok ? '#7ff0b2' : '#ff6b6b';
  ctx.save();
  roundRect(ctx, 3, 3, size - 6, size - 6, r); ctx.fillStyle = alpha(col, 0.22); ctx.fill();
  ctx.shadowColor = col; ctx.shadowBlur = 8;
  roundRect(ctx, 3, 3, size - 6, size - 6, r); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
  roundRect(ctx, 3, 3, size - 6, size - 6, r); ctx.strokeStyle = alpha('#ffffff', 0.8); ctx.lineWidth = 1.2; ctx.stroke();
  return canvas;
}

/** 胶囊：资源（带左图标槽）/ 消耗（ok|deny） */
export function capsule(w, h, o = {}) {
  const { canvas, ctx } = makeCanvas(w, h);
  const r = h / 2, deny = o.state === 'deny';
  roundRect(ctx, 1, 1, w - 2, h - 2, r); ctx.fillStyle = lg(ctx, 0, 0, 0, h, [[0, deny ? '#8a5a5a' : '#6b4226'], [1, deny ? '#5a3a3a' : '#4a2a18']]); ctx.fill();
  ctx.strokeStyle = UI.ink; ctx.lineWidth = 1.8; ctx.stroke();
  if (o.iconSlot) {
    const cx = o.iconSlot / 2 + 4, cy = h / 2, rr = h / 2 - 4;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fillStyle = lg(ctx, 0, cy - rr, 0, cy + rr, [[0, UI.goldL], [1, UI.goldD]]); ctx.fill();
    ctx.strokeStyle = darken(UI.goldD, 0.4); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, rr - 4, 0, Math.PI * 2); ctx.fillStyle = '#fff7e3'; ctx.fill();
  }
  roundRect(ctx, 2.5, 2.5, w - 5, h - 5, r - 1.5); ctx.strokeStyle = alpha(UI.gold, deny ? 0.4 : 0.9); ctx.lineWidth = 1.4; ctx.stroke();
  if (deny) { ctx.strokeStyle = '#ffd7d7'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(w * 0.42, h * 0.28); ctx.lineTo(w * 0.78, h * 0.72); ctx.moveTo(w * 0.78, h * 0.28); ctx.lineTo(w * 0.42, h * 0.72); ctx.stroke(); }
  return canvas;
}

/** 天赋卡框：common | rare | legend；selected 加金光 */
export function talentFrame(w, h, rarity, selected) {
  const { canvas, ctx } = makeCanvas(w, h);
  const col = rarity === 'legend' ? '#ffb347' : rarity === 'rare' ? '#8a6bff' : UI.jadeD;
  const r = 22;
  if (selected) { ctx.save(); ctx.shadowColor = UI.gold; ctx.shadowBlur = 24; roundRect(ctx, 6, 6, w - 12, h - 12, r); ctx.fillStyle = UI.gold; ctx.fill(); ctx.restore(); }
  roundRect(ctx, 2, 2, w - 4, h - 4, r); ctx.fillStyle = lg(ctx, 0, 0, 0, h, [[0, darken(col, 0.25)], [1, '#2b1b14']]); ctx.fill();
  ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.2; ctx.stroke();
  // 内卡区
  ctx.save(); roundRect(ctx, 12, 12, w - 24, h - 24, r - 8); ctx.clip();
  ctx.fillStyle = '#3a2a22'; ctx.fillRect(0, 0, w, h); ctx.restore();
  goldBorder(ctx, () => roundRect(ctx, 7, 7, w - 14, h - 14, r - 4), 2.6);
  // 稀有度色光
  ctx.save(); roundRect(ctx, 2, 2, w - 4, h - 4, r); ctx.clip();
  ctx.fillStyle = lg(ctx, 0, 0, 0, h * 0.35, [[0, alpha(col, 0.55)], [1, alpha(col, 0)]]); ctx.fillRect(0, 0, w, h * 0.35);
  ctx.restore();
  // 顶部宝石
  const gem = (x, y, s, c) => { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.8, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.8, y); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 1.4; ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - s * 0.2, y - s * 0.5); ctx.lineTo(x + s * 0.1, y - s * 0.2); ctx.strokeStyle = alpha('#ffffff', 0.8); ctx.lineWidth = 1; ctx.stroke(); };
  const n = rarity === 'legend' ? 3 : rarity === 'rare' ? 2 : 1;
  for (let i = 0; i < n; i++) gem(w / 2 + (i - (n - 1) / 2) * 16, 14, 6, col);
  return canvas;
}

/** 页签 / 标题条 / 分割线 / 气泡 等小件的通用外框 */
export function pill(w, h, selected, base = UI.woodM) {
  const { canvas, ctx } = makeCanvas(w, h);
  const r = h / 2 - 2;
  roundRect(ctx, 1.5, 1.5, w - 3, h - 3, r);
  ctx.fillStyle = selected ? lg(ctx, 0, 0, 0, h, [[0, UI.goldL], [0.5, UI.gold], [1, UI.goldD]]) : lg(ctx, 0, 0, 0, h, [[0, lighten(base, 0.15)], [1, darken(base, 0.15)]]);
  ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); roundRect(ctx, 1.5, 1.5, w - 3, h - 3, r); ctx.clip();
  ctx.fillStyle = lg(ctx, 0, 0, 0, h * 0.5, [[0, alpha('#ffffff', 0.35)], [1, alpha('#ffffff', 0)]]); ctx.fillRect(0, 0, w, h * 0.5); ctx.restore();
  return canvas;
}

export { GlobalFonts };
