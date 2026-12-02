// 图标：功能图标 / 资源 / 缚灵珠 / 属性徽章（64 与 48 设计尺寸，中心 32/24，2 设计 px 描边，左上光）
import { makeCanvas, roundRect, lg, rg, goldBorder } from './ui.js';
import { UI, ELEMENT, lighten, darken, alpha, outlineFor } from './color.js';

const OL = 2.2;

function base(size, fill, path) {
  return null;
}
/** 赛璐璐小球体 */
function orb(ctx, cx, cy, r, col, o = {}) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = rg(ctx, cx - r * 0.35, cy - r * 0.4, r * 1.5, [[0, lighten(col, 0.35)], [0.55, col], [1, darken(col, 0.22)]]); ctx.fill();
  ctx.strokeStyle = o.ol ?? outlineFor(col); ctx.lineWidth = o.olw ?? OL; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx - r * 0.35, cy - r * 0.45, r * 0.32, r * 0.18, -0.6, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', o.gloss ?? 0.75); ctx.fill();
}

/** 在 size×size 设计画布中按名字绘制图标 */
export function drawIcon(ctx, name, size = 64) {
  const c = size / 2; // 中心
  const S = size / 64; // 以 64 为基准缩放
  ctx.save(); ctx.translate(c, c); ctx.scale(S, S);
  const ink = UI.ink;
  const o = (path, fill, olw = OL) => { ctx.beginPath(); path(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = olw; ctx.lineJoin = 'round'; ctx.stroke(); };
  switch (name) {
    case 'icon_settings': {
      const teeth = 8, R = 24, r = 18;
      const p = () => { for (let i = 0; i < teeth * 2; i++) { const a = (i / (teeth * 2)) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r : R; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.closePath(); };
      o(p, lg(ctx, 0, -R, 0, R, [[0, '#dfe6ee'], [1, '#8f9baa']]));
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fillStyle = '#5b6674'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = OL; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fillStyle = '#f4f6f8'; ctx.fill();
      break;
    }
    case 'icon_speed':
      for (const dx of [-9, 9]) o(() => { ctx.moveTo(dx - 8, -16); ctx.lineTo(dx + 10, 0); ctx.lineTo(dx - 8, 16); ctx.lineTo(dx - 2, 0); ctx.closePath(); }, lg(ctx, 0, -16, 0, 16, [[0, UI.goldL], [1, UI.goldD]]));
      break;
    case 'icon_refresh': {
      o(() => { ctx.arc(0, 0, 19, -Math.PI * 0.15, Math.PI * 1.15); ctx.arc(0, 0, 9, Math.PI * 1.15, -Math.PI * 0.15, true); ctx.closePath(); }, lg(ctx, 0, -20, 0, 20, [[0, lighten(UI.jadeD, 0.3)], [1, UI.jadeD]]));
      o(() => { ctx.moveTo(14, -22); ctx.lineTo(26, -6); ctx.lineTo(8, -8); ctx.closePath(); }, UI.jadeD);
      break;
    }
    case 'icon_close':
      ctx.lineCap = 'round'; ctx.strokeStyle = ink; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-16, -16); ctx.lineTo(16, 16); ctx.moveTo(16, -16); ctx.lineTo(-16, 16); ctx.stroke();
      ctx.strokeStyle = UI.cream; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-16, -16); ctx.lineTo(16, 16); ctx.moveTo(16, -16); ctx.lineTo(-16, 16); ctx.stroke();
      break;
    case 'icon_back':
      o(() => { ctx.moveTo(10, -20); ctx.lineTo(-12, 0); ctx.lineTo(10, 20); ctx.lineTo(14, 14); ctx.lineTo(-2, 0); ctx.lineTo(14, -14); ctx.closePath(); }, UI.cream);
      break;
    case 'icon_ad_video':
      o(() => { ctx.moveTo(-24, -14); ctx.lineTo(14, -14); ctx.quadraticCurveTo(22, -14, 22, -6); ctx.lineTo(22, 6); ctx.quadraticCurveTo(22, 14, 14, 14); ctx.lineTo(-24, 14); ctx.quadraticCurveTo(-30, 14, -30, 6); ctx.lineTo(-30, -6); ctx.quadraticCurveTo(-30, -14, -24, -14); ctx.closePath(); }, lg(ctx, 0, -14, 0, 14, [[0, UI.goldL], [1, UI.goldD]]));
      o(() => { ctx.moveTo(24, -8); ctx.lineTo(32, -14); ctx.lineTo(32, 14); ctx.lineTo(24, 8); ctx.closePath(); }, UI.goldD, 1.6);
      ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(8, 0); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fillStyle = ink; ctx.fill();
      break;
    case 'icon_pause':
      for (const dx of [-9, 9]) o(() => roundRect(ctx, dx - 5, -16, 10, 32, 4), UI.cream);
      break;
    case 'icon_bag':
      o(() => { ctx.moveTo(-20, -10); ctx.quadraticCurveTo(-22, 20, -12, 22); ctx.lineTo(12, 22); ctx.quadraticCurveTo(22, 20, 20, -10); ctx.quadraticCurveTo(20, -18, 12, -18); ctx.lineTo(-12, -18); ctx.quadraticCurveTo(-20, -18, -20, -10); ctx.closePath(); }, lg(ctx, 0, -18, 0, 22, [[0, UI.woodL], [1, UI.woodM]]));
      o(() => { ctx.moveTo(-20, -10); ctx.lineTo(20, -10); ctx.quadraticCurveTo(20, 4, 12, 4); ctx.lineTo(-12, 4); ctx.quadraticCurveTo(-20, 4, -20, -10); ctx.closePath(); }, UI.woodD, 1.8);
      o(() => { ctx.arc(0, 0, 5, 0, Math.PI); ctx.lineTo(5, 6); ctx.lineTo(-5, 6); ctx.closePath(); }, UI.gold, 1.6);
      ctx.beginPath(); ctx.moveTo(-12, -18); ctx.quadraticCurveTo(-10, -28, 0, -28); ctx.quadraticCurveTo(10, -28, 12, -18); ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.stroke();
      break;
    case 'icon_home':
      o(() => { ctx.moveTo(-22, -2); ctx.lineTo(0, -24); ctx.lineTo(22, -2); ctx.lineTo(16, -2); ctx.lineTo(16, 22); ctx.lineTo(-16, 22); ctx.lineTo(-16, -2); ctx.closePath(); }, lg(ctx, 0, -24, 0, 22, [[0, '#fff3dc'], [1, '#f0d7b3']]));
      o(() => { ctx.moveTo(-26, 0); ctx.lineTo(0, -26); ctx.lineTo(26, 0); ctx.lineTo(20, 2); ctx.lineTo(0, -18); ctx.lineTo(-20, 2); ctx.closePath(); }, lg(ctx, 0, -26, 0, 2, [[0, '#ff9a6a'], [1, '#e05a3a']]));
      o(() => roundRect(ctx, -6, 4, 12, 18, 3), UI.woodM, 1.8);
      break;
    case 'icon_gold':
      orb(ctx, 0, 0, 22, UI.gold);
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.strokeStyle = UI.goldD; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(9, 0); ctx.lineTo(0, 11); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fillStyle = UI.goldL; ctx.fill(); ctx.strokeStyle = UI.goldD; ctx.lineWidth = 1.6; ctx.stroke();
      break;
    case 'icon_berries': {
      o(() => { ctx.ellipse(2, -22, 10, 5, 0.5, 0, Math.PI * 2); ctx.moveTo(0, -18); ctx.quadraticCurveTo(0, -26, 4, -30); }, '#6cc96b', 1.8);
      orb(ctx, -10, 4, 13, '#ff6b81', { olw: 2 }); orb(ctx, 11, 6, 13, '#7a6bff', { olw: 2 }); orb(ctx, 0, -8, 12, '#ffb347', { olw: 2 });
      for (const [x, y] of [[-14, -1], [7, 0], [-4, -13]]) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', 0.6); ctx.fill(); }
      break;
    }
    case 'icon_stone':
      o(() => { ctx.moveTo(0, -26); ctx.lineTo(16, -10); ctx.lineTo(12, 18); ctx.lineTo(0, 26); ctx.lineTo(-12, 18); ctx.lineTo(-16, -10); ctx.closePath(); }, lg(ctx, -16, -26, 16, 26, [[0, '#d8f6ff'], [0.5, '#7fd8ff'], [1, '#5b8cff']]));
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 26); ctx.moveTo(-16, -10); ctx.lineTo(0, -2); ctx.lineTo(16, -10); ctx.moveTo(0, -2); ctx.lineTo(-12, 18); ctx.moveTo(0, -2); ctx.lineTo(12, 18); ctx.strokeStyle = alpha('#ffffff', 0.6); ctx.lineWidth = 1.6; ctx.stroke();
      break;
    case 'icon_ball_normal': case 'icon_ball_great': case 'icon_ball_ultra': {
      const cols = name === 'icon_ball_normal' ? ['#f4fff9', UI.jade, UI.jadeD] : name === 'icon_ball_great' ? ['#e8f4ff', '#4fa8ff', '#1f5fd6'] : ['#2a2340', '#8a6bff', '#f2c864'];
      orb(ctx, 0, 0, 23, cols[1], { olw: 2.4 });
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.clip();
      ctx.beginPath(); ctx.ellipse(0, -8, 24, 14, 0.25, 0, Math.PI * 2); ctx.fillStyle = cols[0]; ctx.fill();
      ctx.beginPath(); ctx.ellipse(2, 10, 26, 12, 0.25, 0, Math.PI * 2); ctx.strokeStyle = cols[2]; ctx.lineWidth = 3.2; ctx.stroke();
      ctx.restore();
      orb(ctx, 2, 2, 7, cols[2], { olw: 1.6, gloss: 0.9 });
      break;
    }
    case 'icon_capture':
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.strokeStyle = ink; ctx.lineWidth = OL + 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.strokeStyle = UI.gold; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.strokeStyle = UI.jade; ctx.lineWidth = 3; ctx.stroke();
      orb(ctx, 0, 0, 7, UI.jadeD, { olw: 1.6 });
      for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { ctx.beginPath(); ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22); ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.strokeStyle = ink; ctx.lineWidth = OL + 2; ctx.stroke(); ctx.strokeStyle = UI.gold; ctx.lineWidth = 2.4; ctx.stroke(); }
      break;
    case 'icon_evolve_arrow':
      o(() => { ctx.moveTo(0, -28); ctx.lineTo(20, -6); ctx.lineTo(9, -6); ctx.lineTo(9, 20); ctx.lineTo(-9, 20); ctx.lineTo(-9, -6); ctx.lineTo(-20, -6); ctx.closePath(); }, lg(ctx, 0, -28, 0, 20, [[0, UI.goldL], [1, UI.goldD]]));
      for (const [x, y, s] of [[-22, -20, 5], [24, -16, 4], [18, 16, 3.5]]) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? s * 0.45 : s, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = '#fff6cc'; ctx.fill(); ctx.strokeStyle = UI.goldD; ctx.lineWidth = 1.2; ctx.stroke(); }
      break;
    case 'icon_info':
      orb(ctx, 0, 0, 23, '#4fa8ff', { olw: 2.2 });
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -11, 4, 0, Math.PI * 2); ctx.fill(); roundRect(ctx, -4, -3, 8, 16, 4); ctx.fill();
      break;
    case 'icon_speedup':
      o(() => { ctx.moveTo(-16, -22); ctx.lineTo(16, -22); ctx.lineTo(16, -16); ctx.quadraticCurveTo(16, -6, 3, 0); ctx.quadraticCurveTo(16, 6, 16, 16); ctx.lineTo(16, 22); ctx.lineTo(-16, 22); ctx.lineTo(-16, 16); ctx.quadraticCurveTo(-16, 6, -3, 0); ctx.quadraticCurveTo(-16, -6, -16, -16); ctx.closePath(); }, 'rgba(200,235,255,0.9)');
      ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(12, -14); ctx.lineTo(0, -2); ctx.closePath(); ctx.fillStyle = UI.gold; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-12, 18); ctx.lineTo(12, 18); ctx.lineTo(12, 14); ctx.quadraticCurveTo(0, 6, -12, 14); ctx.closePath(); ctx.fillStyle = UI.gold; ctx.fill();
      o(() => roundRect(ctx, -20, -26, 40, 5, 2), UI.woodM, 1.6); o(() => roundRect(ctx, -20, 21, 40, 5, 2), UI.woodM, 1.6);
      break;
    case 'icon_affinity':
      o(() => { for (let i = 0; i < 10; i++) { const rr = i % 2 ? 12 : 26, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); }, lg(ctx, 0, -26, 0, 26, [[0, '#fff2a8'], [1, UI.goldD]]));
      ctx.beginPath(); ctx.arc(-7, -9, 3, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', 0.85); ctx.fill();
      break;
    case 'icon_assign':
      o(() => roundRect(ctx, -22, 4, 44, 20, 6), lg(ctx, 0, 4, 0, 24, [[0, UI.woodL], [1, UI.woodM]]));
      o(() => { ctx.moveTo(0, -28); ctx.lineTo(14, -10); ctx.lineTo(6, -10); ctx.lineTo(6, 8); ctx.lineTo(-6, 8); ctx.lineTo(-6, -10); ctx.lineTo(-14, -10); ctx.closePath(); }, lg(ctx, 0, -28, 0, 8, [[0, UI.jadeL ?? '#c5f0e3'], [0.5, UI.jade], [1, UI.jadeD]]));
      break;
    case 'icon_lock':
    case 'tag_lock':
      o(() => roundRect(ctx, -16, -2, 32, 26, 6), lg(ctx, 0, -2, 0, 24, [[0, UI.goldL], [1, UI.goldD]]));
      ctx.beginPath(); ctx.arc(0, -4, 10, Math.PI, 0); ctx.lineTo(10, 2); ctx.lineTo(-10, 2); ctx.lineTo(-10, -4); ctx.closePath(); ctx.fillStyle = '#8a8f98'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = OL; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 10, 4, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill(); roundRect(ctx, -2, 10, 4, 8, 2); ctx.fill();
      break;
    default: break;
  }
  ctx.restore();
}

/** 属性徽章符号（以 0,0 为中心，单位≈size） */
function typeSymbol(ctx, t, s) {
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(58,29,21,0.55)'; ctx.lineWidth = s * 0.06;
  const path = f => { ctx.beginPath(); f(); ctx.fill(); ctx.stroke(); };
  switch (t) {
    case 'fire': path(() => { ctx.moveTo(0, -s); ctx.bezierCurveTo(-s * 0.9, -s * 0.2, -s * 0.75, s * 0.5, 0, s); ctx.bezierCurveTo(s * 0.2, s * 0.5, s * 0.6, s * 0.6, s * 0.55, s * 0.1); ctx.bezierCurveTo(s * 0.85, -s * 0.1, s * 0.5, -s * 0.6, 0, -s); }); break;
    case 'water': path(() => { ctx.moveTo(0, s); ctx.bezierCurveTo(-s * 0.95, 0, -s * 0.8, -s, 0, -s); ctx.bezierCurveTo(s * 0.8, -s, s * 0.95, 0, 0, s); }); break;
    case 'grass': path(() => { ctx.moveTo(0, s); ctx.bezierCurveTo(-s, s * 0.4, -s * 0.8, -s * 0.8, 0, -s); ctx.bezierCurveTo(s * 0.8, -s * 0.8, s, s * 0.4, 0, s); }); break;
    case 'electric': path(() => { ctx.moveTo(s * 0.3, -s); ctx.lineTo(-s * 0.5, s * 0.15); ctx.lineTo(-s * 0.05, s * 0.2); ctx.lineTo(-s * 0.3, s); ctx.lineTo(s * 0.5, -s * 0.15); ctx.lineTo(s * 0.05, -s * 0.2); ctx.closePath(); }); break;
    case 'poison': for (const [x, y, r] of [[-s * 0.35, s * 0.25, s * 0.4], [s * 0.3, s * 0.3, s * 0.32], [0, -s * 0.35, s * 0.45]]) path(() => ctx.arc(x, y, r, 0, Math.PI * 2)); break;
    case 'ice': { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = s * 0.2; ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.stroke(); ctx.rotate(Math.PI / 3); } break; }
    case 'steel': path(() => { for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); } ctx.closePath(); }); ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(0, 0, s * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); break;
    case 'flying': path(() => { ctx.moveTo(0, s * 0.3); ctx.bezierCurveTo(-s * 0.4, -s * 0.2, -s, -s * 0.2, -s, -s * 0.7); ctx.bezierCurveTo(-s * 0.4, -s * 0.6, s * 0.1, -s * 0.9, s, -s * 0.6); ctx.bezierCurveTo(s * 0.6, s * 0.1, s * 0.3, s * 0.2, 0, s * 0.3); }); break;
    case 'rock': path(() => { ctx.moveTo(-s, -s * 0.3); ctx.lineTo(-s * 0.5, -s * 0.9); ctx.lineTo(s * 0.6, -s * 0.8); ctx.lineTo(s, s * 0.2); ctx.lineTo(s * 0.3, s * 0.9); ctx.lineTo(-s * 0.7, s * 0.7); ctx.closePath(); }); break;
    case 'ground': path(() => { ctx.moveTo(-s, s * 0.7); ctx.lineTo(-s * 0.3, -s * 0.5); ctx.lineTo(s * 0.2, s * 0.1); ctx.lineTo(s * 0.5, -s * 0.6); ctx.lineTo(s, s * 0.7); ctx.closePath(); }); break;
    case 'dragon': path(() => { ctx.moveTo(-s * 0.9, s * 0.6); ctx.bezierCurveTo(-s, -s * 0.6, s * 0.1, -s, s * 0.8, -s * 0.7); ctx.bezierCurveTo(s * 0.3, -s * 0.5, s * 0.1, s * 0.2, s * 0.5, s * 0.7); ctx.bezierCurveTo(0, s * 0.4, -s * 0.4, s * 0.6, -s * 0.9, s * 0.6); }); break;
    case 'dark': path(() => ctx.arc(0, 0, s * 0.9, 0, Math.PI * 2)); ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(s * 0.4, -s * 0.2, s * 0.75, 0, Math.PI * 2); ctx.fill(); ctx.restore(); break;
    case 'fairy': path(() => { for (let i = 0; i < 10; i++) { const rr = i % 2 ? s * 0.5 : s, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); }); break;
    case 'bug': path(() => { ctx.ellipse(0, s * 0.25, s * 0.55, s * 0.75, 0, 0, Math.PI * 2); }); ctx.beginPath(); ctx.arc(0, -s * 0.6, s * 0.38, 0, Math.PI * 2); ctx.fill(); break;
    case 'fighting': path(() => { ctx.moveTo(-s * 0.8, -s * 0.2); ctx.quadraticCurveTo(-s * 0.9, s * 0.8, 0, s * 0.9); ctx.quadraticCurveTo(s * 0.9, s * 0.8, s * 0.8, -s * 0.1); ctx.lineTo(s * 0.4, -s * 0.8); ctx.lineTo(s * 0.1, -s * 0.5); ctx.lineTo(-s * 0.3, -s * 0.85); ctx.closePath(); }); break;
    case 'psychic': path(() => ctx.ellipse(0, 0, s, s * 0.6, 0, 0, Math.PI * 2)); ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2); ctx.fill(); ctx.restore(); path(() => ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2)); break;
    case 'ghost': path(() => { ctx.arc(0, -s * 0.2, s * 0.8, Math.PI, 0); ctx.lineTo(s * 0.8, s * 0.8); ctx.lineTo(s * 0.4, s * 0.5); ctx.lineTo(0, s * 0.85); ctx.lineTo(-s * 0.4, s * 0.5); ctx.lineTo(-s * 0.8, s * 0.8); ctx.closePath(); }); break;
    default: path(() => { for (let i = 0; i < 10; i++) { const rr = i % 2 ? s * 0.5 : s, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); }); break;
  }
}

export function typeBadge(size, type) {
  const { canvas, ctx } = makeCanvas(size, size);
  const c = size / 2, r = size / 2 - 2.5;
  const col = ELEMENT[type] ?? '#c8c8b8';
  ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fillStyle = lg(ctx, 0, 2, 0, size - 2, [[0, UI.goldL], [1, UI.goldD]]); ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.beginPath(); ctx.arc(c, c, r - 3, 0, Math.PI * 2); ctx.fillStyle = rg(ctx, c - r * 0.3, c - r * 0.35, r * 1.6, [[0, lighten(col, 0.3)], [0.6, col], [1, darken(col, 0.3)]]); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(c, c, r - 3, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = lg(ctx, 0, 2, 0, size * 0.5, [[0, alpha('#ffffff', 0.45)], [1, alpha('#ffffff', 0)]]); ctx.fillRect(0, 0, size, size / 2);
  ctx.restore();
  ctx.save(); ctx.translate(c, c + size * 0.02); typeSymbol(ctx, type, size * 0.3); ctx.restore();
  return canvas;
}

/** 导出单张图标 */
export function iconCanvas(name, size) {
  const { canvas, ctx } = makeCanvas(size, size);
  drawIcon(ctx, name, size);
  return canvas;
}
