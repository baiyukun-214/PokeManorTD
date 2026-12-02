// 场景分层：塔防秘境 ×2（bg / ground / bagzone / wall / fg）+ 庄园（bg / ground / fg + 8 装饰）。设计 px 作画，2× 导出。
import { makeCanvas, roundRect, lg, rg } from './kit/ui.js';
import { Pen, rng } from './kit/pen.js';
import { UI, lighten, darken, alpha, shade, outlineFor } from './kit/color.js';

const smooth = (ctx, pts) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const xc = (pts[i][0] + pts[i + 1][0]) / 2, yc = (pts[i][1] + pts[i + 1][1]) / 2; ctx.quadraticCurveTo(pts[i][0], pts[i][1], xc, yc); } ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); };
function hills(ctx, W, H, base, amp, col, seed, waves = 3) {
  const r = rng(seed); ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, base);
  const n = 8, pts = [];
  for (let i = 0; i <= n; i++) pts.push([(W / n) * i, base - Math.abs(Math.sin(i * 1.7 + seed)) * amp - r() * amp * 0.3]);
  smooth(ctx, pts); ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
}
function cloud(ctx, x, y, s, col = 'rgba(255,255,255,0.85)') {
  ctx.save(); ctx.filter = `blur(${s * 0.12}px)`; ctx.fillStyle = col;
  for (const [dx, dy, r] of [[-1.1, 0.1, 0.55], [-0.4, -0.3, 0.7], [0.4, -0.1, 0.62], [1.1, 0.15, 0.5], [0, 0.2, 0.75]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function tree(ctx, x, y, s, trunk, leaf, leafDark) {
  ctx.fillStyle = trunk; ctx.beginPath(); ctx.roundRect(x - s * 0.09, y - s * 0.1, s * 0.18, s * 0.7, s * 0.06); ctx.fill();
  for (const [dx, dy, r] of [[-0.35, -0.45, 0.42], [0.35, -0.45, 0.42], [0, -0.85, 0.5], [0, -0.35, 0.5]]) { ctx.fillStyle = leaf; ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = leafDark; ctx.globalAlpha = 0.35; for (const [dx, dy, r] of [[-0.3, -0.3, 0.3], [0.3, -0.25, 0.3]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(x - s * 0.2, y - s * 1.05, s * 0.18, s * 0.1, -0.4, 0, Math.PI * 2); ctx.fill();
}
function lane(ctx, xT, wT, xB, wB, yT, yB, col, edge) {
  ctx.save(); ctx.filter = 'blur(6px)'; ctx.beginPath(); ctx.moveTo(xT - wT / 2 - 10, yT); ctx.lineTo(xT + wT / 2 + 10, yT); ctx.lineTo(xB + wB / 2 + 14, yB); ctx.lineTo(xB - wB / 2 - 14, yB); ctx.closePath(); ctx.fillStyle = edge; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.moveTo(xT - wT / 2, yT); ctx.lineTo(xT + wT / 2, yT); ctx.lineTo(xB + wB / 2, yB); ctx.lineTo(xB - wB / 2, yB); ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = lg(ctx, 0, yT, 0, yB, [[0, 'rgba(0,0,0,0.10)'], [0.35, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.05)']]); ctx.fillRect(0, yT, ctx.canvas.width, yB - yT);
  const r = rng(11);
  for (let i = 0; i < 24; i++) { const t = r(); const y = yT + (yB - yT) * t; const w = wT + (wB - wT) * t; const x = xT + (xB - xT) * t + (r() - 0.5) * w * 0.8; ctx.fillStyle = `rgba(120,95,60,${0.08 + r() * 0.1})`; ctx.beginPath(); ctx.ellipse(x, y, (3 + r() * 6) * (0.5 + t), (2 + r() * 3) * (0.5 + t), 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function tufts(ctx, W, y0, y1, seed, cols, avoid) {
  const r = rng(seed);
  for (let i = 0; i < 140; i++) {
    const x = r() * W, y = y0 + r() * (y1 - y0), t = (y - y0) / (y1 - y0);
    if (avoid && Math.abs(x - avoid(t)) < 120 + 200 * t) continue;
    const s = 4 + t * 10; ctx.strokeStyle = cols[Math.floor(r() * cols.length)]; ctx.lineWidth = 2 + t; ctx.lineCap = 'round';
    for (const dx of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dx * s * 0.6, y - s * 0.8, x + dx * s, y - s * 1.4); ctx.stroke(); }
    if (r() > 0.8) { ctx.fillStyle = ['#ffd23f', '#ff8ac8', '#ffffff'][Math.floor(r() * 3)]; ctx.beginPath(); ctx.arc(x + 3, y - s * 1.5, 2 + t * 2, 0, Math.PI * 2); ctx.fill(); }
  }
}
function pagoda(ctx, x, y, s, col, roof) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x - s * 0.25, y - s * 0.6, s * 0.5, s * 0.6, s * 0.05); ctx.fill();
  for (let i = 0; i < 3; i++) { const w = s * (1.0 - i * 0.22), yy = y - s * 0.6 - i * s * 0.42; ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - w / 2, yy); ctx.quadraticCurveTo(x, yy - s * 0.08, x + w / 2, yy); ctx.lineTo(x + w * 0.32, yy - s * 0.3); ctx.lineTo(x - w * 0.32, yy - s * 0.3); ctx.closePath(); ctx.fill(); if (i < 2) { ctx.fillStyle = col; ctx.fillRect(x - s * (0.2 - i * 0.05), yy - s * 0.42, s * (0.4 - i * 0.1), s * 0.12); } }
}
function gate(ctx, x, y, w, h, stone, roof, glow) {
  ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 30;
  ctx.fillStyle = stone; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w * 0.12, h, 6); ctx.fill(); ctx.beginPath(); ctx.roundRect(x + w / 2 - w * 0.12, y - h, w * 0.12, h, 6); ctx.fill();
  ctx.beginPath(); ctx.roundRect(x - w / 2 - w * 0.06, y - h - h * 0.12, w * 1.12, h * 0.12, 6); ctx.fill(); ctx.restore();
  ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - w * 0.62, y - h - h * 0.12); ctx.quadraticCurveTo(x, y - h - h * 0.3, x + w * 0.62, y - h - h * 0.12); ctx.lineTo(x + w * 0.5, y - h - h * 0.16); ctx.lineTo(x - w * 0.5, y - h - h * 0.16); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = alpha(glow, 0.7); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - w * 0.38, y - h * 0.15); ctx.lineTo(x - w * 0.38, y - h * 0.85); ctx.moveTo(x + w * 0.38, y - h * 0.15); ctx.lineTo(x + w * 0.38, y - h * 0.85); ctx.stroke();
}

// ───────────────────────── 塔防场景 ─────────────────────────
const STAGES = {
  1: { sky: ['#bfe9e0', '#e4f5ea', '#fbf3e4'], far: '#a9d8c4', mid: '#7fc4a8', near: '#5aae8f', gate: '#c9b08c', roof: '#3fa88c', glow: '#7fd1b9', grass: ['#a5e39a', '#7fd08a', '#5fbf74'], path: '#e8dcc0', pathEdge: '#c9b48c', trunk: '#8a5a3a', leaf: '#7fd08a', leafDark: '#3fa88c', tuft: ['#4fa86a', '#6cc97a', '#3f9a5a'], bag: ['#2f5a4e', '#1f3f36'], wall: '#c9b08c', wallDark: '#8a7a64', banner: '#3fa88c' },
  2: { sky: ['#2f2f5f', '#6a5f9e', '#e8a890'], far: '#4a4a7a', mid: '#5b5a8a', near: '#3e3d66', gate: '#8a8aa8', roof: '#4fa8ff', glow: '#9fd0ff', grass: ['#6f8fb8', '#5a7aa8', '#4a6890'], path: '#c9c0d8', pathEdge: '#8a84a8', trunk: '#4a3f5a', leaf: '#5a7aa8', leafDark: '#3a4a7a', tuft: ['#3f5a8a', '#5a7aa8', '#7fd8ff'], bag: ['#1f2a4e', '#141c36'], wall: '#8a8aa8', wallDark: '#5a5a7a', banner: '#4fa8ff' },
};

function tdBg(n) {
  const C = STAGES[n], W = 750, H = 1334, { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = lg(ctx, 0, 0, 0, 700, [[0, C.sky[0]], [0.55, C.sky[1]], [1, C.sky[2]]]); ctx.fillRect(0, 0, W, H);
  if (n === 2) { // 雷云与远电
    for (let i = 0; i < 5; i++) cloud(ctx, 80 + i * 150, 120 + (i % 2) * 40, 60, 'rgba(40,30,80,0.55)');
    ctx.save(); ctx.shadowColor = '#cfe0ff'; ctx.shadowBlur = 24; ctx.strokeStyle = 'rgba(220,235,255,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(560, 60); ctx.lineTo(545, 110); ctx.lineTo(565, 120); ctx.lineTo(540, 170); ctx.lineTo(552, 180); ctx.lineTo(530, 230); ctx.stroke(); ctx.restore();
    cloud(ctx, 540, 70, 50, 'rgba(120,110,180,0.5)');
  } else {
    cloud(ctx, 140, 150, 70); cloud(ctx, 560, 110, 55); cloud(ctx, 380, 220, 45, 'rgba(255,255,255,0.6)');
  }
  hills(ctx, W, 760, 250, 110, C.far, 3 + n);
  hills(ctx, W, 760, 310, 90, C.mid, 7 + n);
  // 远处仙府 / 灯塔
  if (n === 1) { pagoda(ctx, 120, 300, 90, '#f1dcb4', C.roof); pagoda(ctx, 640, 290, 110, '#f1dcb4', C.roof); }
  else { ctx.fillStyle = '#e8e0f0'; ctx.beginPath(); ctx.moveTo(650, 400); ctx.lineTo(660, 300); ctx.lineTo(690, 300); ctx.lineTo(700, 400); ctx.closePath(); ctx.fill(); ctx.fillStyle = C.glow; ctx.beginPath(); ctx.arc(675, 290, 14, 0, Math.PI * 2); ctx.fill(); ctx.save(); ctx.shadowColor = C.glow; ctx.shadowBlur = 40; ctx.beginPath(); ctx.arc(675, 290, 14, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  // 海面（秘境 2）
  if (n === 2) { ctx.fillStyle = lg(ctx, 0, 330, 0, 400, [[0, '#4a6bff'], [1, '#7fd8ff']]); ctx.fillRect(0, 330, W, 70); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { ctx.beginPath(); for (let x = 0; x <= W; x += 10) ctx.lineTo(x, 336 + i * 10 + Math.sin(x / 30 + i) * 3); ctx.stroke(); } }
  // 山门
  gate(ctx, W / 2, 400, 260, 170, C.gate, C.roof, C.glow);
  hills(ctx, W, 760, 400, 50, C.near, 13 + n);
  // 两侧树林
  const r = rng(21 + n);
  for (let i = 0; i < 7; i++) { tree(ctx, 20 + i * 32, 400 + r() * 40, 110 + r() * 40, C.trunk, C.leaf, C.leafDark); tree(ctx, W - 20 - i * 32, 400 + r() * 40, 110 + r() * 40, C.trunk, C.leaf, C.leafDark); }
  // 雾带
  ctx.save(); ctx.filter = 'blur(14px)'; ctx.fillStyle = n === 1 ? 'rgba(255,255,255,0.35)' : 'rgba(200,210,255,0.25)'; ctx.fillRect(0, 350, W, 60); ctx.restore();
  return canvas;
}

function tdGround(n) {
  const C = STAGES[n], W = 750, H = 560, HZ = 293, { canvas, ctx } = makeCanvas(W, H);
  // 草地：地平线以下，波状上沿（上方透明，露出背景远山与山门）
  ctx.beginPath(); ctx.moveTo(0, HZ + 14);
  for (let x = 0; x <= W; x += 50) ctx.quadraticCurveTo(x + 25, HZ - 8 + Math.sin(x / 70) * 6, x + 50, HZ + 14);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.save(); ctx.clip();
  ctx.fillStyle = lg(ctx, 0, HZ, 0, H, [[0, C.grass[0]], [0.45, C.grass[1]], [1, C.grass[2]]]); ctx.fillRect(0, 0, W, H);
  const cx = t => W / 2 + Math.sin(t * 1.6) * 30 * (1 - t), wdt = t => 150 + 380 * t;
  lane(ctx, cx(0), wdt(0), cx(1), wdt(1), HZ + 6, H, C.path, C.pathEdge);
  tufts(ctx, W, HZ + 20, H - 30, 31 + n, C.tuft, t => cx(t));
  const r = rng(41 + n);
  for (let i = 0; i < 12; i++) { const t = r(), y = HZ + 20 + t * (H - HZ - 40), x = cx(t) + (r() > 0.5 ? 1 : -1) * (wdt(t) / 2 + 10 + r() * 30); const s = 5 + t * 12; ctx.fillStyle = n === 2 ? '#6a6a8a' : '#b8b0a0'; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(x - s * 0.3, y - s * 0.2, s * 0.4, s * 0.2, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = rg(ctx, W / 2, H * 0.7, W * 0.8, [[0, 'rgba(0,0,0,0)'], [0.7, 'rgba(0,0,0,0)'], [1, 'rgba(20,30,20,0.35)']]); ctx.fillRect(0, 0, W, H);
  ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = lg(ctx, 0, HZ - 4, 0, HZ + 24, [[0, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(0, HZ - 4, W, 30); ctx.restore();
  return canvas;
}

function tdBagzone(n) {
  const C = STAGES[n], W = 750, H = 667, { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = lg(ctx, 0, 0, 0, H, [[0, C.bag[0]], [1, C.bag[1]]]); ctx.fillRect(0, 0, W, H);
  // 顶部舞台边缘木梁
  ctx.fillStyle = UI.woodM; ctx.fillRect(0, 0, W, 14); ctx.fillStyle = UI.woodD; ctx.fillRect(0, 14, W, 6);
  ctx.fillStyle = lg(ctx, 0, 0, 0, 14, [[0, UI.woodXL], [1, UI.woodM]]); ctx.fillRect(0, 0, W, 12);
  // 云纹暗花
  ctx.save(); ctx.globalAlpha = 0.08; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  const r = rng(55 + n); for (let i = 0; i < 14; i++) { const x = r() * W, y = 60 + r() * (H - 100), s = 20 + r() * 30; ctx.beginPath(); ctx.arc(x, y, s, Math.PI * 0.8, Math.PI * 2.1); ctx.arc(x + s * 1.2, y + s * 0.2, s * 0.7, Math.PI, Math.PI * 2.2); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = rg(ctx, W / 2, H / 2, W * 0.75, [[0, 'rgba(0,0,0,0)'], [0.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.45)']]); ctx.fillRect(0, 0, W, H);
  return canvas;
}

function tdWall(n) {
  const C = STAGES[n], W = 750, H = 240, { canvas, ctx } = makeCanvas(W, H);
  const pen = new Pen(ctx, 0, H, 1);
  // 城墙
  const wallH = 90;
  pen.begin(); pen.roundRect(-10, 0, W + 20, wallH, 18); pen.fill(lg(ctx, 0, H - wallH, 0, H, [[0, lighten(C.wall, 0.12)], [1, C.wallDark]]));
  for (let x = 30; x < W; x += 110) { ctx.fillStyle = alpha(C.wallDark, 0.35); ctx.beginPath(); ctx.roundRect(x, H - wallH + 14, 60, wallH - 28, 10); ctx.fill(); }
  pen.begin(); pen.roundRect(-10, 0, W + 20, wallH, 18); pen.stroke(outlineFor(C.wall), 3.5);
  // 垛口
  for (let x = 10; x < W; x += 74) { pen.begin(); pen.roundRect(x, wallH - 4, 44, 28, 6); pen.fill(lg(ctx, 0, H - wallH - 24, 0, H - wallH + 10, [[0, lighten(C.wall, 0.2)], [1, C.wall]])); pen.stroke(outlineFor(C.wall), 3.2); }
  // 法阵
  const cy = wallH + 70;
  ctx.save(); ctx.shadowColor = C.glow; ctx.shadowBlur = 24; pen.begin(); pen.ellipse(W / 2, cy, 150, 44); pen.stroke(alpha(C.glow, 0.9), 5); pen.begin(); pen.ellipse(W / 2, cy, 110, 32); pen.stroke(alpha('#ffffff', 0.7), 2.5); ctx.restore();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; pen.begin(); pen.moveTo(W / 2 + Math.cos(a) * 110, cy + Math.sin(a) * 32); pen.lineTo(W / 2 + Math.cos(a) * 150, cy + Math.sin(a) * 44); pen.stroke(alpha(C.glow, 0.8), 3); }
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.4; pen.begin(); pen.circle(W / 2 + Math.cos(a) * 130, cy + Math.sin(a) * 38, 5); pen.fill('#fff6c8'); }
  // 两侧旗杆
  for (const x of [90, W - 90]) { pen.begin(); pen.capsule(x, wallH, x, wallH + 130, 7); pen.fill(UI.woodM); pen.stroke(UI.ink, 2.5); pen.begin(); pen.moveTo(x + (x < W / 2 ? 3 : -3), wallH + 126); pen.lineTo(x + (x < W / 2 ? 60 : -60), wallH + 108); pen.lineTo(x + (x < W / 2 ? 56 : -56), wallH + 60); pen.lineTo(x + (x < W / 2 ? 3 : -3), wallH + 72); pen.close(); pen.fill(C.banner); pen.stroke(outlineFor(C.banner), 2.5); pen.begin(); pen.circle(x + (x < W / 2 ? 30 : -30), wallH + 92, 8); pen.fill('#fff6c8'); }
  return canvas;
}

function tdFg(n) {
  const C = STAGES[n], W = 750, H = 420, { canvas, ctx } = makeCanvas(W, H);
  // 顶部两侧枝叶，中心留空
  const r = rng(61 + n);
  for (const side of [-1, 1]) {
    ctx.strokeStyle = C.trunk; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(side < 0 ? 0 : W, 30); ctx.quadraticCurveTo(W / 2 + side * 280, 60, W / 2 + side * 230, 120); ctx.stroke();
    for (let i = 0; i < 9; i++) { const x = W / 2 + side * (230 + r() * 150), y = 20 + r() * 160, s = 26 + r() * 30; ctx.fillStyle = i % 2 ? C.leaf : C.leafDark; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.6, r() * 3, 0, Math.PI * 2); ctx.fill(); }
  }
  // 两侧高草
  for (const side of [-1, 1]) for (let i = 0; i < 14; i++) { const x = side < 0 ? r() * 60 : W - r() * 60, y = 150 + r() * 260, s = 30 + r() * 40; ctx.strokeStyle = C.tuft[i % 3]; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + side * -20, y - s * 0.6, x + side * -30, y - s); ctx.stroke(); }
  return canvas;
}

// ───────────────────────── 庄园 ─────────────────────────
export const MANOR_PLOTS = { center: [375, 430], workshop: [140, 650], dojo: [610, 650], farm: [140, 980], mine: [610, 980], altar: [375, 1150] };

function manorBg() {
  const W = 750, H = 1334, { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = lg(ctx, 0, 0, 0, 700, [[0, '#ffd9a8'], [0.5, '#fff0d8'], [1, '#fffaf0']]); ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.shadowColor = '#fff2c8'; ctx.shadowBlur = 60; ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(600, 180, 60, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  cloud(ctx, 160, 160, 80, 'rgba(255,255,255,0.8)'); cloud(ctx, 480, 110, 60, 'rgba(255,255,255,0.7)'); cloud(ctx, 300, 260, 50, 'rgba(255,255,255,0.55)');
  hills(ctx, W, 800, 460, 140, '#d8b8d0', 2); hills(ctx, W, 800, 520, 120, '#b0c8b8', 5); hills(ctx, W, 800, 600, 90, '#8fbf9a', 9);
  // 漂浮小岛（仙府感）
  for (const [x, y, s] of [[120, 300, 40], [640, 330, 32]]) { ctx.fillStyle = '#9ac4a8'; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#7a9a6a'; ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x, y + s * 0.9); ctx.lineTo(x + s, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#c5f0e3'; ctx.beginPath(); ctx.arc(x + s * 0.3, y - s * 0.2, s * 0.18, 0, Math.PI * 2); ctx.fill(); }
  // 银杏树
  tree(ctx, 60, 640, 200, '#8a5a3a', '#ffd27a', '#e09a3a'); tree(ctx, 690, 650, 220, '#8a5a3a', '#ffb86b', '#e07a3a');
  return canvas;
}

function manorGround() {
  const W = 750, H = 1334, { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = lg(ctx, 0, 560, 0, H, [[0, '#b6e8a0'], [0.4, '#9be08a'], [1, '#6cc97a']]); ctx.fillRect(0, 560, W, H - 560);
  // 顶部草沿
  ctx.fillStyle = '#b6e8a0'; ctx.beginPath(); ctx.moveTo(0, 600); for (let x = 0; x <= W; x += 30) ctx.quadraticCurveTo(x + 15, 570 + Math.sin(x / 50) * 12, x + 30, 600); ctx.lineTo(W, 560); ctx.lineTo(0, 560); ctx.closePath(); ctx.fill();
  // 小径连接地基位
  const P = MANOR_PLOTS, LINKS = [['center', 'workshop'], ['center', 'dojo'], ['workshop', 'farm'], ['dojo', 'mine'], ['farm', 'altar'], ['mine', 'altar']];
  ctx.lineCap = 'round';
  const path = (a, b) => { ctx.beginPath(); ctx.moveTo(P[a][0], P[a][1] + 90); ctx.quadraticCurveTo((P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2 + 120, P[b][0], P[b][1] + 90); };
  ctx.strokeStyle = 'rgba(90,70,40,0.22)'; ctx.lineWidth = 34; for (const [a, b] of LINKS) { path(a, b); ctx.stroke(); }
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 26; for (const [a, b] of LINKS) { path(a, b); ctx.stroke(); }
  // 地基位：淡石圆
  for (const [k, [x, y]] of Object.entries(P)) { const r = k === 'center' ? 130 : 110; ctx.fillStyle = 'rgba(224,210,184,0.75)'; ctx.beginPath(); ctx.ellipse(x, y + 60, r, r * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y + 60, r * 0.9, r * 0.38, 0, 0, Math.PI * 2); ctx.stroke(); }
  // 溪流
  ctx.strokeStyle = '#7fd8ff'; ctx.lineWidth = 36; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-20, 1240); ctx.bezierCurveTo(200, 1180, 350, 1300, 780, 1250); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, 1235 + Math.sin(x / 40 + i * 2) * 18 + i * 6 - x * 0.01); ctx.stroke(); }
  // 草丛与花
  const r = rng(77); for (let i = 0; i < 160; i++) { const x = r() * W, y = 600 + r() * 560; if (Object.values(P).some(([px, py]) => Math.hypot(px - x, py + 60 - y) < 150)) continue; const s = 6 + r() * 8; ctx.strokeStyle = r() > 0.5 ? '#4fa86a' : '#5fbf74'; ctx.lineWidth = 2.5; for (const dx of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dx * 4, y - s * 0.6, x + dx * 7, y - s); ctx.stroke(); } if (r() > 0.75) { ctx.fillStyle = ['#ffd23f', '#ff8ac8', '#ffffff', '#c77dff'][Math.floor(r() * 4)]; ctx.beginPath(); ctx.arc(x + 4, y - s, 3.5, 0, Math.PI * 2); ctx.fill(); } }
  return canvas;
}

function manorFg() {
  const W = 750, H = 400, { canvas, ctx } = makeCanvas(W, H);
  const r = rng(91);
  for (let i = 0; i < 26; i++) { const x = r() * W, y = 300 + r() * 100, s = 40 + r() * 40; ctx.fillStyle = i % 2 ? '#5fbf74' : '#4fa86a'; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.55, 0, 0, Math.PI * 2); ctx.fill(); }
  for (let i = 0; i < 18; i++) { const x = r() * W, y = 320 + r() * 80; ctx.fillStyle = ['#ffd23f', '#ff8ac8', '#ffffff', '#ffa8d8'][Math.floor(r() * 4)]; for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6, 4, a, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); }
  return canvas;
}

function deco(i) {
  const S = 160, { canvas, ctx } = makeCanvas(S, S), pen = new Pen(ctx, 0, S, 1), ol = 3;
  const celBox = (x, y, w, h, r, col) => { pen.begin(); pen.roundRect(x, y, w, h, r); pen.fill(lg(ctx, 0, S - y - h, 0, S - y, [[0, lighten(col, 0.15)], [1, darken(col, 0.12)]])); pen.stroke(outlineFor(col), ol); };
  const cx = S / 2;
  switch (i) {
    case 1: celBox(cx - 10, 6, 20, 70, 5, '#8a8478'); celBox(cx - 26, 66, 52, 36, 10, '#c9b08c'); pen.begin(); pen.roundRect(cx - 14, 74, 28, 20, 5); pen.fill('#ffd98a'); celBox(cx - 30, 100, 60, 10, 5, '#8a8478'); break; // 石灯
    case 2: celBox(cx - 6, 4, 12, 60, 4, UI.woodM); celBox(cx - 44, 56, 88, 48, 10, UI.woodL); pen.begin(); pen.moveTo(cx - 30, 90); pen.lineTo(cx + 30, 90); pen.moveTo(cx - 24, 76); pen.lineTo(cx + 24, 76); pen.stroke(UI.woodD, 4); break; // 木牌
    case 3: for (const [x, y, c] of [[-24, 24, '#ff8ac8'], [10, 18, '#ffd23f'], [-6, 44, '#ffffff'], [26, 40, '#c77dff']]) { for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; pen.begin(); pen.ellipse(cx + x + Math.cos(a) * 9, y + Math.sin(a) * 9, 9, 5.5, a); pen.fill(c); pen.stroke(outlineFor(c), 2); } pen.begin(); pen.circle(cx + x, y, 5); pen.fill('#ffe9a8'); } pen.begin(); pen.ellipse(cx, 10, 40, 10); pen.fill('#5fbf74'); break; // 花丛
    case 4: for (let k = 0; k < 5; k++) celBox(16 + k * 28, 4, 12, 90 + (k % 2) * 16, 6, k % 2 ? '#9ac46a' : '#7ba64a'); celBox(8, 60, 140, 10, 5, UI.woodM); celBox(8, 100, 140, 10, 5, UI.woodM); break; // 竹篱
    case 5: pen.begin(); pen.ellipse(cx, 36, 46, 30); pen.fill(lg(ctx, 0, S - 70, 0, S - 10, [[0, '#8a5a3a'], [1, '#5a3a22']])); pen.stroke(UI.ink, ol); pen.begin(); pen.ellipse(cx, 66, 46, 16); pen.fill('#7fd8ff'); pen.stroke(UI.ink, ol); pen.begin(); pen.ellipse(cx - 14, 62, 14, 4, 0.3); pen.fill('rgba(255,255,255,0.6)'); break; // 水缸
    case 6: for (const [rot, s, c] of [[-0.7, 40, '#7bd36a'], [0.7, 40, '#9be08a'], [0, 52, '#5cc96b']]) { ctx.save(); ctx.translate(cx, S - 20); ctx.rotate(rot); pen.begin(); pen.moveTo(0, 0); pen.bezier(-s * 0.5, s * 0.5, -s * 0.4, s * 1.2, 0, s * 1.5); pen.bezier(s * 0.4, s * 1.2, s * 0.5, s * 0.5, 0, 0); pen.close(); pen.fill(c); pen.stroke(outlineFor(c), ol); ctx.restore(); } pen.begin(); pen.ellipse(cx, 14, 30, 10); pen.fill('#8a5e3a'); break; // 灵草
    case 7: pen.begin(); pen.ellipse(cx, 20, 44, 12); pen.fill('#c9b08c'); pen.stroke(UI.ink, ol); pen.begin(); pen.ellipse(cx, 70, 28, 22); pen.fill('#ffffff'); pen.stroke(UI.ink, ol); pen.begin(); pen.moveTo(cx + 10, 80); pen.bezier(30, 110, 20, 130, 0, 138); pen.stroke('#ffffff', 9); pen.stroke(UI.ink, 2.5); pen.begin(); pen.moveTo(cx + 10, 80); pen.lineTo(cx + 10, 118); pen.stroke('#ff7a3d', 5); pen.begin(); pen.circle(cx + 8, 136, 10); pen.fill('#ffffff'); pen.stroke(UI.ink, ol); pen.begin(); pen.moveTo(cx + 16, 136); pen.lineTo(cx + 30, 132); pen.stroke('#ffb347', 5); pen.begin(); pen.circle(cx + 10, 138, 2.5); pen.fill('#3a1d15'); break; // 仙鹤
    default: pen.begin(); pen.smooth([[cx - 44, 10, 0.3], [cx - 36, 60, 0.5], [cx, 80, 0.5], [cx + 40, 56, 0.5], [cx + 46, 12, 0.3]]); pen.fill('#c9c0b0'); pen.stroke(UI.ink, ol); ctx.save(); ctx.strokeStyle = alpha('#7fd1b9', 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx - 12, S - 44, 14, Math.PI * 0.8, Math.PI * 2.1); ctx.arc(cx + 8, S - 40, 9, Math.PI, Math.PI * 2.2); ctx.stroke(); ctx.restore(); break; // 云纹石
  }
  return canvas;
}

export async function buildScenes({ rows, savePng, saveJpg, log }) {
  let n = 0;
  const cache = {};
  for (const r of rows) {
    if (r.entity !== 'scene') continue;
    const k = r.key.split('/').pop();
    const m = k.match(/^td_stage_(\d)_(bg|ground|bagzone|wall|fg)$/);
    let cv;
    if (m) { const [_, st, layer] = m; cv = { bg: () => tdBg(+st), ground: () => tdGround(+st), bagzone: () => tdBagzone(+st), wall: () => tdWall(+st), fg: () => tdFg(+st) }[layer](); }
    else if (k === 'manor_bg') cv = manorBg();
    else if (k === 'manor_ground') cv = manorGround();
    else if (k === 'manor_fg') cv = manorFg();
    else if (k.startsWith('manor_deco_')) cv = deco(+k.slice(-2));
    else continue;
    if (r.type === 'jpg') saveJpg(cv, r.key, 86); else savePng(cv, r.key);
    n++;
  }
  log(`scenes: ${n}`);
}
