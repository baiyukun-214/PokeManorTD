// UI 条目渲染器：按清单 key 产出画布（设计尺寸作画，2× 导出）
import { createCanvas } from '@napi-rs/canvas';
import { makeCanvas, roundRect, lg, rg, panel, button, bar, bagCell, footprint, capsule, talentFrame, pill, goldBorder, woodGrain, jadeFill, stud, cloudOrnament, GlobalFonts } from './ui.js';
import { iconCanvas, typeBadge } from './icons.js';
import { UI, ELEMENT, lighten, darken, alpha, outlineFor, mix } from './color.js';

const FONT = '"Arial Rounded MT Bold", "Arial Black", "Helvetica"';
const CJK = '"Arial Unicode MS", "Hiragino Sans GB", "PingFang SC"';
function text(ctx, s, x, y, size, fill, { stroke = UI.ink, sw = 0, font = FONT, align = 'center', baseline = 'middle', weight = '' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`.trim(); ctx.textAlign = align; ctx.textBaseline = baseline;
  if (sw > 0) { ctx.lineJoin = 'round'; ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.strokeText(s, x, y); }
  ctx.fillStyle = fill; ctx.fillText(s, x, y);
}
const shadowed = (ctx, blur, color, fn) => { ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = blur; fn(); ctx.restore(); };

/** 9 宫格与固定件 */
export function renderUI(key, w, h) {
  const k = key.replace(/^common\/ui\//, '');
  const last = k.split('_').pop();
  const stem = k.replace(/_(n|p|d|selected|locked|highlight|normal|ok|deny|sold|done|current|lock|x1|x2|on|off|1|2|3)$/, '');
  // ── 九宫格 ──
  if (k.startsWith('bar_')) return bar(w, h, k.endsWith('_fill'));
  switch (stem) {
    case 'panel_window': return panel(w, h, { kind: 'wood', inset: 48, ornaments: true });
    case 'panel_drawer': return panel(w, h, { kind: 'wood', inset: 40, cornerMode: 'bottom-square', r: 40 });
    case 'panel_tooltip': {
      const { canvas, ctx } = makeCanvas(w, h);
      const tail = 40, body = h - tail;
      roundRect(ctx, 2, 2, w - 4, body - 2, 22); ctx.fillStyle = '#3a2a22'; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2; ctx.stroke();
      goldBorder(ctx, () => roundRect(ctx, 5, 5, w - 10, body - 10, 19), 1.4);
      ctx.beginPath(); ctx.moveTo(w / 2 - 16, body - 4); ctx.lineTo(w / 2, h - 3); ctx.lineTo(w / 2 + 16, body - 4); ctx.closePath(); ctx.fillStyle = '#3a2a22'; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w / 2 - 12, body - 4); ctx.lineTo(w / 2, h - 7); ctx.lineTo(w / 2 + 12, body - 4); ctx.closePath(); ctx.fillStyle = '#3a2a22'; ctx.fill();
      return canvas;
    }
    case 'panel_mask': { const { canvas, ctx } = makeCanvas(w, h); roundRect(ctx, 0, 0, w, h, 16); ctx.fillStyle = 'rgba(20,12,8,0.62)'; ctx.fill(); return canvas; }
    case 'panel_talent': return panel(w, h, { kind: 'dark', inset: 40, inner: false, ornaments: true, gold: 3.4 });
    case 'panel_building': return panel(w, h, { kind: 'jade', inset: 36, ornaments: true });
    case 'panel_pet_card': return panel(w, h, { kind: 'paper', inset: 20, studs: false, gold: 2.4, r: 22 });
    case 'btn_primary': case 'btn_secondary': case 'btn_ad': case 'btn_icon': case 'btn_buy':
      return button(w, h, { kind: stem.slice(4), state: last === stem ? 'n' : last });
    case 'bag_cell': return bagCell(w, last === stem ? 'normal' : last);
    case 'bag_footprint': return footprint(w, last === 'ok');
    case 'shop_slot': {
      const { canvas, ctx } = makeCanvas(w, h);
      roundRect(ctx, 1.5, 1.5, w - 3, h - 3, 24); ctx.fillStyle = lg(ctx, 0, 0, 0, h, [[0, '#c9b08c'], [1, '#b3966f']]); ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.2; ctx.stroke();
      roundRect(ctx, 8, 8, w - 16, h - 16, 18); ctx.fillStyle = 'rgba(58,42,34,0.25)'; ctx.fill();
      ctx.setLineDash([8, 7]); roundRect(ctx, 8, 8, w - 16, h - 16, 18); ctx.strokeStyle = alpha(UI.gold, 0.75); ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
      return canvas;
    }
    case 'shop_card': {
      const sold = last === 'sold';
      const c = panel(w, h, { kind: sold ? 'dark' : 'paper', inset: 20, studs: false, gold: 2.4, r: 24, inner: false });
      if (last === 'p') { const ctx = c.getContext('2d'); ctx.save(); ctx.scale(2, 2); roundRect(ctx, 0, 0, w, h, 24); ctx.fillStyle = 'rgba(58,42,34,0.18)'; ctx.fill(); ctx.restore(); }
      return c;
    }
    case 'capsule_res': return capsule(w, h, { iconSlot: 56 });
    case 'capsule_cost': return capsule(w, h, { state: last === 'deny' ? 'deny' : 'ok' });
    case 'frame_talent_common': case 'frame_talent_rare': case 'frame_talent_legend': {
      const rarity = k.includes('common') ? 'common' : k.includes('rare') ? 'rare' : 'legend';
      return talentFrame(w, h, rarity, last === 'selected');
    }
    case 'hud_plaque': return panel(w, h, { kind: 'wood', inset: 24, inner: false, ornaments: true, r: 22, gold: 2.6 });
    case 'tab_item': return pill(w, h, last === 'selected');
    case 'title_bar': {
      const c = panel(w, h, { kind: 'wood', inset: 30, inner: false, ornaments: true, r: 30, gold: 2.8 });
      return c;
    }
    case 'divider': {
      const { canvas, ctx } = makeCanvas(w, h);
      ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
      ctx.strokeStyle = darken(UI.goldD, 0.45); ctx.lineWidth = h - 2; ctx.stroke();
      ctx.strokeStyle = UI.goldD; ctx.lineWidth = h - 4; ctx.stroke();
      ctx.strokeStyle = UI.goldL; ctx.lineWidth = Math.max(1, h - 6.5); ctx.stroke();
      return canvas;
    }
    case 'toast_bg': {
      const { canvas, ctx } = makeCanvas(w, h);
      roundRect(ctx, 2, 2, w - 4, h - 4, h / 2 - 2); ctx.fillStyle = 'rgba(58,42,34,0.92)'; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2; ctx.stroke();
      goldBorder(ctx, () => roundRect(ctx, 5, 5, w - 10, h - 10, h / 2 - 5), 1.3);
      return canvas;
    }
    case 'bubble_speech': {
      const { canvas, ctx } = makeCanvas(w, h);
      const tail = 40, body = h - tail;
      roundRect(ctx, 2, 2, w - 4, body - 2, 26); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(34, body - 3); ctx.lineTo(22, h - 3); ctx.lineTo(60, body - 3); ctx.closePath(); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(36, body - 3); ctx.lineTo(26, h - 8); ctx.lineTo(58, body - 3); ctx.closePath(); ctx.fillStyle = '#fffaf0'; ctx.fill();
      return canvas;
    }
    case 'banner_wave': {
      const c = panel(w, h, { kind: 'wood', inset: 40, inner: false, ornaments: true, r: 36, gold: 3 });
      return c;
    }
    case 'pet_slot': return bagCell(w, last === 'selected' ? 'selected' : 'normal');
    case 'job_slot': return panel(w, h, { kind: 'paper', inset: 18, studs: false, gold: 2, r: 20, inner: false });
    default: break;
  }
  // ── 固定件 ──
  switch (k) {
    case 'bag_tray': {
      const { canvas, ctx } = makeCanvas(w, h);
      roundRect(ctx, 2, 2, w - 4, h - 4, 38); ctx.fillStyle = UI.woodD; ctx.fill();
      ctx.save(); roundRect(ctx, 5, 5, w - 10, h - 10, 35); ctx.clip(); woodGrain(ctx, 0, 0, w, h, UI.woodM, 9, 0.16); ctx.restore();
      // 内凹区
      const m = 14; roundRect(ctx, m, m, w - m * 2, h - m * 2, 28); ctx.fillStyle = lg(ctx, 0, m, 0, h - m, [[0, '#8a5e3a'], [1, '#a5713f']]); ctx.fill();
      ctx.save(); roundRect(ctx, m, m, w - m * 2, h - m * 2, 28); ctx.clip(); woodGrain(ctx, 0, 0, w, h, '#9c683d', 11, 0.1); ctx.restore();
      ctx.strokeStyle = alpha(UI.ink, 0.5); ctx.lineWidth = 6; roundRect(ctx, m - 1, m - 1, w - m * 2 + 2, h - m * 2 + 2, 28); ctx.stroke();
      goldBorder(ctx, () => roundRect(ctx, 4.5, 4.5, w - 9, h - 9, 34), 2.6);
      for (const [x, y, fx, fy] of [[60, 30, 1, 1], [w - 60, 30, -1, 1], [60, h - 30, 1, -1], [w - 60, h - 30, -1, -1]]) { ctx.save(); ctx.translate(x, y); ctx.scale(fx, fy); cloudOrnament(ctx, 0, 0, 1.2); ctx.restore(); }
      return canvas;
    }
    case 'tag_tier_1': case 'tag_tier_2': case 'tag_tier_3': {
      const { canvas, ctx } = makeCanvas(w, h);
      const n = Number(last), col = n === 3 ? '#ffb347' : n === 2 ? '#c77dff' : UI.jadeD;
      ctx.beginPath(); ctx.moveTo(w / 2, 2); ctx.lineTo(w - 4, 12); ctx.lineTo(w - 4, h * 0.62); ctx.lineTo(w / 2, h - 3); ctx.lineTo(4, h * 0.62); ctx.lineTo(4, 12); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, 0, 0, h, [[0, lighten(col, 0.35)], [1, darken(col, 0.2)]]); ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2; ctx.stroke();
      goldBorder(ctx, () => { ctx.beginPath(); ctx.moveTo(w / 2, 6); ctx.lineTo(w - 8, 14); ctx.lineTo(w - 8, h * 0.6); ctx.lineTo(w / 2, h - 7); ctx.lineTo(8, h * 0.6); ctx.lineTo(8, 14); ctx.closePath(); }, 1.2);
      text(ctx, ['I', 'II', 'III'][n - 1], w / 2, h * 0.44, n === 3 ? 17 : 19, '#fffaf0', { sw: 3, stroke: darken(col, 0.5) });
      return canvas;
    }
    case 'tag_lock': return iconCanvas('tag_lock', 40);
    case 'hud_bar': {
      const { canvas, ctx } = makeCanvas(w, h);
      const g = lg(ctx, 0, 0, 0, h, [[0, 'rgba(58,34,21,0.95)'], [0.72, 'rgba(90,52,30,0.88)'], [1, 'rgba(90,52,30,0)']]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h * 0.72); ctx.clip(); woodGrain(ctx, 0, 0, w, h * 0.72, '#6b4226', 4, 0.18); ctx.restore();
      const fade = (x0, x1) => { const gg = lg(ctx, x0, 0, x1, 0, [[0, 'rgba(0,0,0,0)'], [0.5, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']]); ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = gg; ctx.fillRect(0, 0, w, h); ctx.restore(); };
      // 底部金线
      ctx.fillStyle = lg(ctx, 0, h * 0.70, 0, h * 0.78, [[0, UI.goldL], [1, UI.goldD]]); ctx.fillRect(0, h * 0.70, w, h * 0.06);
      ctx.fillStyle = alpha(UI.ink, 0.9); ctx.fillRect(0, h * 0.76, w, 2);
      fade(0, w);
      return canvas;
    }
    case 'hud_speed_x1': case 'hud_speed_x2': {
      const { canvas, ctx } = makeCanvas(w, h);
      const on = last === 'x2';
      ctx.beginPath(); ctx.ellipse(w / 2, h / 2 + 2, w / 2 - 3, h / 2 - 5, 0, 0, Math.PI * 2); ctx.fillStyle = darken(UI.woodD, 0.2); ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(w / 2, h / 2 - 1, w / 2 - 3, h / 2 - 5, 0, 0, Math.PI * 2); ctx.fillStyle = lg(ctx, 0, 4, 0, h, [[0, on ? UI.goldL : UI.woodL], [1, on ? UI.goldD : UI.woodM]]); ctx.fill();
      goldBorder(ctx, () => { ctx.beginPath(); ctx.ellipse(w / 2, h / 2 - 1, w / 2 - 5, h / 2 - 7, 0, 0, Math.PI * 2); }, on ? 2 : 1.2);
      text(ctx, last === 'x1' ? '×1' : '×2', w / 2, h / 2 - 1, 30, on ? '#5a2a10' : '#fff4dc', { sw: on ? 0 : 4, stroke: UI.ink });
      return canvas;
    }
    case 'wave_node_done': case 'wave_node_current': case 'wave_node_lock': {
      const { canvas, ctx } = makeCanvas(w, h), c = w / 2;
      const col = last === 'done' ? UI.jadeD : last === 'current' ? UI.gold : '#8a8f98';
      shadowed(ctx, last === 'current' ? 10 : 0, UI.gold, () => { ctx.beginPath(); ctx.arc(c, c, c - 3, 0, Math.PI * 2); ctx.fillStyle = lg(ctx, 0, 2, 0, h - 2, [[0, lighten(col, 0.3)], [1, darken(col, 0.15)]]); ctx.fill(); });
      ctx.beginPath(); ctx.arc(c, c, c - 3, 0, Math.PI * 2); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(c, c, c - 6, 0, Math.PI * 2); ctx.strokeStyle = alpha('#ffffff', 0.5); ctx.lineWidth = 1.2; ctx.stroke();
      return canvas;
    }
    case 'wave_node_boss_done': case 'wave_node_boss_current': case 'wave_node_boss_lock': {
      const { canvas, ctx } = makeCanvas(w, h), c = w / 2;
      const on = last !== 'lock';
      const col = on ? (last === 'current' ? '#ff5a5a' : '#b564d6') : '#8a8f98';
      shadowed(ctx, last === 'current' ? 14 : 0, '#ff5a5a', () => { ctx.beginPath(); ctx.arc(c, c, c - 3, 0, Math.PI * 2); ctx.fillStyle = rg(ctx, c - 6, c - 6, w, [[0, lighten(col, 0.35)], [1, darken(col, 0.35)]]); ctx.fill(); });
      ctx.beginPath(); ctx.arc(c, c, c - 3, 0, Math.PI * 2); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2; ctx.stroke();
      // Q 版鬼脸：三角眼 + 锯齿嘴（非写实骷髅）
      ctx.fillStyle = on ? '#fff6dc' : '#d9d9d9';
      ctx.beginPath(); ctx.moveTo(c - 14, c - 8); ctx.lineTo(c - 4, c - 4); ctx.lineTo(c - 12, c + 2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(c + 14, c - 8); ctx.lineTo(c + 4, c - 4); ctx.lineTo(c + 12, c + 2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(c - 11, c + 8);
      for (let i = 0; i < 6; i++) ctx.lineTo(c - 11 + i * 4.4, c + (i % 2 ? 8 : 13)); ctx.lineTo(c + 11, c + 8); ctx.closePath(); ctx.fill();
      if (last === 'done') { ctx.strokeStyle = UI.jadeD; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(c - 10, c); ctx.lineTo(c - 2, c + 8); ctx.lineTo(c + 12, c - 9); ctx.stroke(); }
      return canvas;
    }
    case 'boss_warning': {
      const { canvas, ctx } = makeCanvas(w, h);
      ctx.fillStyle = lg(ctx, 0, 0, 0, h, [[0, 'rgba(120,20,20,0)'], [0.25, 'rgba(120,20,20,0.85)'], [0.75, 'rgba(120,20,20,0.85)'], [1, 'rgba(120,20,20,0)']]); ctx.fillRect(0, 0, w, h);
      ctx.save(); ctx.beginPath(); ctx.rect(0, h * 0.25, w, h * 0.5); ctx.clip();
      ctx.fillStyle = 'rgba(255,90,60,0.35)'; for (let x = -h; x < w + h; x += 60) { ctx.beginPath(); ctx.moveTo(x, h * 0.25); ctx.lineTo(x + 30, h * 0.25); ctx.lineTo(x - 30 + h * 0.5, h * 0.75); ctx.lineTo(x - 60 + h * 0.5, h * 0.75); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = lg(ctx, 0, h * 0.25, 0, h * 0.3, [[0, 'rgba(255,220,120,0)'], [1, UI.goldL]]); ctx.fillRect(0, h * 0.25, w, h * 0.05);
      ctx.fillStyle = lg(ctx, 0, h * 0.7, 0, h * 0.75, [[0, UI.goldL], [1, 'rgba(255,220,120,0)']]); ctx.fillRect(0, h * 0.7, w, h * 0.05);
      text(ctx, 'BOSS', w / 2, h * 0.52, 72, lg(ctx, 0, h * 0.3, 0, h * 0.7, [[0, '#fff3c4'], [1, '#ffb347']]), { sw: 9, stroke: '#4a1010' });
      return canvas;
    }
    case 'checkbox_on': case 'checkbox_off': {
      const { canvas, ctx } = makeCanvas(w, h), on = last === 'on';
      roundRect(ctx, 2, 2, w - 4, h - 4, 10); ctx.fillStyle = on ? lg(ctx, 0, 0, 0, h, [[0, UI.jadeL ?? '#c5f0e3'], [1, UI.jadeD]]) : lg(ctx, 0, 0, 0, h, [[0, '#8a7a6e'], [1, '#5a4a40']]); ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.4; ctx.stroke();
      if (on) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(12, h / 2); ctx.lineTo(21, h - 12); ctx.lineTo(w - 12, 12); ctx.stroke(); }
      return canvas;
    }
    default: break;
  }
  if (k.startsWith('type_')) return typeBadge(w, k.slice(5));
  if (k.startsWith('icon_')) return iconCanvas(k, w);
  throw new Error(`renderUI: 未实现的 key ${key}`);
}

/** 携带物（72 设计尺寸，画在 72 盒内） */
export function renderRelic(id, w) {
  const { canvas, ctx } = makeCanvas(w, w);
  const S = w / 72; ctx.save(); ctx.translate(w / 2, w / 2 + 2); ctx.scale(S, S);
  const ink = UI.ink, olw = 2.2;
  const o = (path, fill, olwv = olw) => { ctx.beginPath(); path(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = olwv; ctx.lineJoin = 'round'; ctx.stroke(); };
  const gl = (fill) => shadowed(ctx, 10, fill, () => { ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fillStyle = alpha(fill, 0.45); ctx.fill(); });
  const orb = (cx, cy, r, col) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = rg(ctx, cx - r * 0.35, cy - r * 0.4, r * 1.5, [[0, lighten(col, 0.35)], [0.55, col], [1, darken(col, 0.22)]]); ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = olw; ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx - r * 0.35, cy - r * 0.45, r * 0.32, r * 0.18, -0.6, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', 0.75); ctx.fill(); };
  switch (id) {
    case 'charcoal':
      gl('#ff7a3d');
      o(() => { ctx.moveTo(-22, 10); ctx.bezierCurveTo(-28, -6, -10, -16, 0, -8); ctx.bezierCurveTo(8, -20, 28, -10, 22, 6); ctx.bezierCurveTo(28, 20, 6, 26, -6, 20); ctx.bezierCurveTo(-16, 26, -20, 18, -22, 10); ctx.closePath(); }, '#3b3230');
      ctx.save(); ctx.beginPath(); ctx.moveTo(-22, 10); ctx.bezierCurveTo(-28, -6, -10, -16, 0, -8); ctx.bezierCurveTo(8, -20, 28, -10, 22, 6); ctx.bezierCurveTo(28, 20, 6, 26, -6, 20); ctx.bezierCurveTo(-16, 26, -20, 18, -22, 10); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = '#ff7a3d'; ctx.lineWidth = 2.4; ctx.shadowColor = '#ff7a3d'; ctx.shadowBlur = 6;
      for (const seg of [[-14, 2, -4, 10], [-4, 10, 8, 0], [8, 0, 14, 12], [-6, -6, 2, -12]]) { ctx.beginPath(); ctx.moveTo(...seg); ctx.lineTo(seg[2], seg[3]); ctx.stroke(); }
      ctx.restore();
      for (const [x, y] of [[-6, -18], [12, -20], [24, -8]]) { ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fillStyle = '#ffd23f'; ctx.fill(); }
      break;
    case 'fire-stone':
      gl('#ff5a3d');
      o(() => { ctx.moveTo(0, -28); ctx.lineTo(20, -14); ctx.lineTo(24, 10); ctx.lineTo(10, 26); ctx.lineTo(-12, 26); ctx.lineTo(-24, 6); ctx.lineTo(-20, -14); ctx.closePath(); }, lg(ctx, -24, -28, 24, 26, [[0, '#ffb08a'], [0.5, '#ff6a3d'], [1, '#b8301a']]));
      ctx.save(); ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(20, -14); ctx.lineTo(24, 10); ctx.lineTo(10, 26); ctx.lineTo(-12, 26); ctx.lineTo(-24, 6); ctx.lineTo(-20, -14); ctx.closePath(); ctx.clip();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(0, 16); ctx.bezierCurveTo(-12, 4, -6, -6, 0, -14); ctx.bezierCurveTo(2, -4, 10, 0, 8, 8); ctx.bezierCurveTo(6, 14, 4, 16, 0, 16); ctx.fill();
      ctx.fillStyle = '#fff3a0'; ctx.beginPath(); ctx.moveTo(0, 12); ctx.bezierCurveTo(-5, 4, -2, -2, 0, -6); ctx.bezierCurveTo(2, 0, 5, 4, 3, 9); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = alpha('#ffffff', 0.45); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(-2, -8); ctx.lineTo(-20, -14); ctx.moveTo(-2, -8); ctx.lineTo(-12, 26); ctx.stroke();
      break;
    case 'magnet':
      gl('#ffd23f');
      o(() => { ctx.moveTo(-22, -20); ctx.lineTo(-22, 6); ctx.arc(0, 6, 22, Math.PI, 0, true); ctx.lineTo(22, -20); ctx.lineTo(10, -20); ctx.lineTo(10, 6); ctx.arc(0, 6, 10, 0, Math.PI, false); ctx.lineTo(-10, -20); ctx.closePath(); }, '#e04a4a');
      o(() => roundRect(ctx, -23, -28, 14, 10, 2), '#d9dee6', 1.8); o(() => roundRect(ctx, 9, -28, 14, 10, 2), '#d9dee6', 1.8);
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, -30); ctx.lineTo(2, -22); ctx.lineTo(-3, -18); ctx.lineTo(4, -10); ctx.stroke();
      break;
    case 'scope-lens':
      gl('#4fb8ff');
      o(() => ctx.arc(0, 2, 22, 0, Math.PI * 2), lg(ctx, -22, -20, 22, 24, [[0, '#ffe9a8'], [1, UI.goldD]]));
      ctx.beginPath(); ctx.arc(0, 2, 16, 0, Math.PI * 2); ctx.fillStyle = rg(ctx, -6, -4, 24, [[0, '#dff6ff'], [0.6, '#7fd8ff'], [1, '#2f6fd6']]); ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.strokeStyle = alpha('#ffffff', 0.7); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-16, 2); ctx.lineTo(16, 2); ctx.moveTo(0, -14); ctx.lineTo(0, 18); ctx.stroke();
      ctx.beginPath(); ctx.arc(-6, -4, 3, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', 0.8); ctx.fill();
      o(() => { ctx.moveTo(14, 20); ctx.lineTo(26, 30); ctx.lineTo(22, 34); ctx.lineTo(10, 24); ctx.closePath(); }, UI.woodM, 1.8);
      break;
    case 'miracle-seed':
      gl('#5cc96b');
      o(() => { ctx.moveTo(0, 26); ctx.bezierCurveTo(-22, 14, -22, -14, 0, -22); ctx.bezierCurveTo(22, -14, 22, 14, 0, 26); ctx.closePath(); }, lg(ctx, -20, -20, 20, 26, [[0, '#c58b55'], [1, '#7a4a2a']]));
      ctx.strokeStyle = alpha('#ffdcb0', 0.5); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 24); ctx.stroke();
      o(() => { ctx.moveTo(0, -22); ctx.bezierCurveTo(-4, -34, -16, -36, -20, -30); ctx.bezierCurveTo(-12, -28, -4, -28, 0, -22); ctx.closePath(); }, '#7bd36a', 1.8);
      o(() => { ctx.moveTo(0, -22); ctx.bezierCurveTo(4, -34, 16, -36, 20, -30); ctx.bezierCurveTo(12, -28, 4, -28, 0, -22); ctx.closePath(); }, '#5cc96b', 1.8);
      break;
    case 'toxic-orb':
      gl('#b564d6');
      orb(0, 2, 22, '#b564d6');
      for (const [x, y, r] of [[-7, -4, 5], [6, 6, 4], [4, -9, 2.5], [-9, 10, 2.5]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = alpha('#e8c6ff', 0.8); ctx.fill(); ctx.strokeStyle = '#6a2a8a'; ctx.lineWidth = 1; ctx.stroke(); }
      break;
    case 'mystic-water':
      gl('#4fb8ff');
      o(() => { ctx.moveTo(0, -30); ctx.bezierCurveTo(-14, -8, -22, 2, -22, 10); ctx.arc(0, 10, 22, Math.PI, 0); ctx.bezierCurveTo(22, 2, 14, -8, 0, -30); ctx.closePath(); }, lg(ctx, -22, -30, 22, 32, [[0, '#dff6ff'], [0.45, '#7fd8ff'], [1, '#2f8fd6']]));
      ctx.beginPath(); ctx.ellipse(-8, 8, 5, 8, 0.3, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', 0.7); ctx.fill();
      break;
    case 'leftovers': // 养元丹：药瓶 + 丹丸
      o(() => roundRect(ctx, -16, -14, 32, 36, 8), lg(ctx, -16, -14, 16, 22, [[0, '#fff3dc'], [1, '#e8c89a']]));
      o(() => roundRect(ctx, -10, -26, 20, 14, 4), UI.woodM, 1.8);
      roundRect(ctx, -14, 0, 28, 14, 4); ctx.fillStyle = '#f6e9d2'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
      text(ctx, '丹', 0, 7, 12, UI.ink, { font: CJK, sw: 0 });
      orb(16, 20, 8, '#ffd27a');
      break;
    case 'lucky-egg':
      gl('#ffd23f');
      o(() => { ctx.moveTo(0, -30); ctx.bezierCurveTo(16, -30, 24, -6, 24, 8); ctx.arc(0, 8, 24, 0, Math.PI); ctx.bezierCurveTo(-24, -6, -16, -30, 0, -30); ctx.closePath(); }, lg(ctx, -24, -30, 24, 32, [[0, '#fff6c8'], [0.5, '#ffd27a'], [1, '#e09a3a']]));
      for (const [x, y] of [[-8, -10], [8, -4], [-4, 10], [10, 16], [-14, 6]]) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fillStyle = '#fff6c8'; ctx.fill(); }
      ctx.beginPath(); ctx.ellipse(-9, -14, 5, 8, 0.5, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', 0.7); ctx.fill();
      break;
    case 'quick-claw':
      gl('#7fd1b9');
      for (const [dx, rot] of [[-10, -0.35], [0, 0], [10, 0.35]]) {
        ctx.save(); ctx.translate(dx, 0); ctx.rotate(rot);
        o(() => { ctx.moveTo(-6, 22); ctx.bezierCurveTo(-10, 0, -4, -22, 4, -30); ctx.bezierCurveTo(6, -12, 10, 6, 6, 22); ctx.closePath(); }, lg(ctx, -8, -30, 8, 22, [[0, '#fffaf0'], [1, '#d9c7a8']]));
        ctx.restore();
      }
      ctx.strokeStyle = '#7fd1b9'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      for (const y of [-6, 4, 14]) { ctx.beginPath(); ctx.moveTo(-30, y); ctx.lineTo(-22, y); ctx.moveTo(22, y); ctx.lineTo(30, y); ctx.stroke(); }
      break;
    case 'focus-band':
      gl('#e5533d');
      o(() => { ctx.moveTo(-28, -6); ctx.bezierCurveTo(-10, -16, 10, -16, 28, -6); ctx.lineTo(26, 6); ctx.bezierCurveTo(10, -2, -10, -2, -26, 6); ctx.closePath(); }, lg(ctx, 0, -16, 0, 6, [[0, '#ff8a7a'], [1, '#d63a2a']]));
      o(() => { ctx.moveTo(-26, 4); ctx.lineTo(-40, 22); ctx.lineTo(-30, 20); ctx.lineTo(-34, 32); ctx.lineTo(-20, 10); ctx.closePath(); }, '#d63a2a', 1.8);
      o(() => { ctx.moveTo(-30, 6); ctx.lineTo(-42, 14); ctx.lineTo(-32, 16); ctx.lineTo(-36, 26); ctx.lineTo(-22, 10); ctx.closePath(); }, '#ff8a7a', 1.6);
      ctx.beginPath(); ctx.arc(6, -6, 5, 0, Math.PI * 2); ctx.fillStyle = '#fff3a0'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
      break;
    case 'shell-bell':
      gl('#7fd1b9');
      o(() => { ctx.moveTo(0, 26); ctx.bezierCurveTo(-24, 18, -28, -10, 0, -22); ctx.bezierCurveTo(28, -10, 24, 18, 0, 26); ctx.closePath(); }, lg(ctx, -26, -22, 26, 26, [[0, '#fff3dc'], [1, '#f0b89a']]));
      ctx.strokeStyle = '#d98a6a'; ctx.lineWidth = 1.6; for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) { ctx.beginPath(); ctx.moveTo(0, 24); ctx.quadraticCurveTo(Math.sin(a) * 14, 0, Math.sin(a) * 22, -14 + Math.abs(a) * 6); ctx.stroke(); }
      o(() => roundRect(ctx, -8, 22, 16, 10, 5), UI.gold, 1.8);
      break;
    default: throw new Error('unknown relic ' + id);
  }
  ctx.restore();
  return canvas;
}

/** 天赋卡面（200×280 设计）：背景 + 主题徽图，不含卡框、不含文字 */
export function renderTalent(id, name, rarity, archetype, description, w, h) {
  const { canvas, ctx } = makeCanvas(w, h);
  const arch = archetype ?? (description.includes('火') ? 'fire' : description.includes('电') ? 'electric' : description.includes('毒') || description.includes('草') ? 'grass' : description.includes('水') || description.includes('冰') ? 'water' : 'normal');
  const col = ELEMENT[arch] ?? '#c8c8b8', rc = rarity === 'legend' ? '#ffb347' : rarity === 'rare' ? '#8a6bff' : UI.jadeD;
  // 背景
  ctx.fillStyle = lg(ctx, 0, 0, 0, h, [[0, darken(col, 0.55)], [0.55, darken(col, 0.72)], [1, '#2b1b14']]); ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = rg(ctx, w / 2, h * 0.42, w * 0.75, [[0, alpha(col, 0.55)], [1, alpha(col, 0)]]); ctx.fillRect(0, 0, w, h);
  // 放射线
  ctx.save(); ctx.translate(w / 2, h * 0.42); ctx.fillStyle = alpha('#ffffff', 0.08);
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.9, -w * 0.08); ctx.lineTo(w * 0.9, w * 0.08); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  // 星点
  let s = 0; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h * 0.9, 0.6 + rnd() * 1.4, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', 0.25 + rnd() * 0.5); ctx.fill(); }
  // 中央徽图
  ctx.save(); ctx.translate(w / 2, h * 0.42);
  const glow = (c, r) => shadowed(ctx, 26, c, () => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = alpha(c, 0.35); ctx.fill(); });
  const disk = (c1, c2, r) => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = rg(ctx, -r * 0.3, -r * 0.35, r * 1.5, [[0, c1], [1, c2]]); ctx.fill(); ctx.strokeStyle = alpha(UI.gold, 0.9); ctx.lineWidth = 3; ctx.stroke(); };
  const star = (x, y, r, c) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = c; ctx.fill(); };
  const bolt = (c, wd) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(10, -60); ctx.lineTo(-28, 8); ctx.lineTo(-2, 12); ctx.lineTo(-14, 60); ctx.lineTo(30, -10); ctx.lineTo(4, -14); ctx.closePath(); ctx.fill(); ctx.strokeStyle = alpha('#ffffff', 0.7); ctx.lineWidth = 2; ctx.stroke(); };
  const flame = (sc) => { ctx.scale(sc, sc); ctx.fillStyle = '#ff7a3d'; ctx.beginPath(); ctx.moveTo(0, -70); ctx.bezierCurveTo(-50, -20, -40, 30, 0, 60); ctx.bezierCurveTo(12, 30, 40, 34, 32, 6); ctx.bezierCurveTo(56, -6, 34, -40, 0, -70); ctx.fill(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(0, -30); ctx.bezierCurveTo(-22, 0, -16, 30, 0, 46); ctx.bezierCurveTo(6, 26, 22, 28, 16, 10); ctx.bezierCurveTo(28, 2, 16, -18, 0, -30); ctx.fill(); ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.moveTo(0, -4); ctx.bezierCurveTo(-8, 10, -6, 28, 0, 34); ctx.bezierCurveTo(6, 24, 8, 12, 4, 6); ctx.fill(); };
  const shield = (c1, c2) => { ctx.beginPath(); ctx.moveTo(0, -62); ctx.bezierCurveTo(30, -50, 50, -46, 56, -44); ctx.bezierCurveTo(56, 10, 30, 48, 0, 66); ctx.bezierCurveTo(-30, 48, -56, 10, -56, -44); ctx.bezierCurveTo(-50, -46, -30, -50, 0, -62); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, -62, 0, 66, [[0, c1], [1, c2]]); ctx.fill(); ctx.strokeStyle = UI.gold; ctx.lineWidth = 4; ctx.stroke(); };
  const swirl = (c, r0, r1, turns) => { ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); for (let t = 0; t <= 1; t += 0.02) { const a = t * Math.PI * 2 * turns, r = r0 + (r1 - r0) * t; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.stroke(); };
  const vine = (c) => { ctx.strokeStyle = c; ctx.lineWidth = 9; ctx.lineCap = 'round'; for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sgn * 20, 70); ctx.bezierCurveTo(sgn * 70, 20, -sgn * 50, -10, sgn * 30, -70); ctx.stroke(); for (let i = 0; i < 4; i++) { const t = 0.15 + i * 0.22; const x = sgn * (20 + (1 - t) * 0 + Math.sin(t * 6) * 40), y = 70 - t * 140; ctx.beginPath(); ctx.ellipse(x + sgn * 14, y, 16, 8, sgn * 0.6, 0, Math.PI * 2); ctx.fillStyle = '#7bd36a'; ctx.fill(); ctx.strokeStyle = '#2f6b3a'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 9; } } };
  const bubble = (x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = alpha(c, 0.85); ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.25, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', 0.7); ctx.fill(); };
  const compass = () => { disk('#fff3dc', '#d9a96b', 56); ctx.strokeStyle = UI.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke(); for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(5, -40); ctx.lineTo(-5, -40); ctx.closePath(); ctx.fillStyle = UI.woodD; ctx.fill(); ctx.restore(); } ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(12, 0); ctx.lineTo(0, 40); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fillStyle = '#e04a4a'; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.4; ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fillStyle = UI.gold; ctx.fill(); ctx.stroke(); };
  const eye = () => { ctx.beginPath(); ctx.moveTo(-66, 0); ctx.quadraticCurveTo(0, -56, 66, 0); ctx.quadraticCurveTo(0, 56, -66, 0); ctx.closePath(); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 3.5; ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fillStyle = rg(ctx, -8, -10, 40, [[0, '#9be0ff'], [1, '#2f6fd6']]); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fillStyle = '#1a1a2a'; ctx.fill(); ctx.beginPath(); ctx.arc(-8, -8, 5, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); star(46, -30, 10, '#ffd23f'); };
  const helm = () => { shield('#9be0ff', '#3fa88c'); ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(8, -6); ctx.lineTo(32, -6); ctx.lineTo(12, 10); ctx.lineTo(20, 36); ctx.lineTo(0, 20); ctx.lineTo(-20, 36); ctx.lineTo(-12, 10); ctx.lineTo(-32, -6); ctx.lineTo(-8, -6); ctx.closePath(); ctx.fillStyle = UI.gold; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.4; ctx.stroke(); };
  const chain = () => { for (let i = 0; i < 5; i++) { const x = -60 + i * 30, y = Math.sin(i * 1.3) * 30; ctx.beginPath(); ctx.ellipse(x, y, 20, 12, i % 2 ? 0.9 : -0.4, 0, Math.PI * 2); ctx.strokeStyle = i % 2 ? '#ffd23f' : '#c77dff'; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = alpha('#ffffff', 0.5); ctx.lineWidth = 2; ctx.stroke(); } bolt('#fff6c8', 0); };
  const lotus = () => { glow('#ff7a3d', 70); flame(1.15); for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.beginPath(); ctx.ellipse(0, -54, 12, 30, 0, 0, Math.PI * 2); ctx.fillStyle = alpha('#ff9a6a', 0.9); ctx.fill(); ctx.strokeStyle = '#8a2a1a'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); } flame(0.9); };
  const mist = () => { for (const [x, y, r] of [[-36, 20, 26], [10, 34, 30], [42, -4, 22], [-20, -22, 24], [26, -34, 18]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = alpha('#b564d6', 0.55); ctx.fill(); } ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fillStyle = rg(ctx, -10, -10, 50, [[0, '#e8c6ff'], [1, '#8a2ab0']]); ctx.fill(); ctx.strokeStyle = '#4a1a6a'; ctx.lineWidth = 3; ctx.stroke(); for (const [x, y, r] of [[-10, -8, 6], [10, 8, 4], [6, -12, 3]]) bubble(x, y, r, '#ffffff'); };
  const wrap = () => { vine('#5cc96b'); ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fillStyle = rg(ctx, -10, -10, 44, [[0, '#9be07a'], [1, '#3f9a4a']]); ctx.fill(); ctx.strokeStyle = '#1f5a2a'; ctx.lineWidth = 3; ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, -4, 6, 10, 0.4, 0, Math.PI * 2); ctx.fillStyle = alpha('#ffffff', 0.5); ctx.fill(); };
  const wave = () => { shield('#dff6ff', '#2f8fd6'); ctx.save(); ctx.beginPath(); ctx.moveTo(0, -62); ctx.bezierCurveTo(30, -50, 50, -46, 56, -44); ctx.bezierCurveTo(56, 10, 30, 48, 0, 66); ctx.bezierCurveTo(-30, 48, -56, 10, -56, -44); ctx.bezierCurveTo(-50, -46, -30, -50, 0, -62); ctx.closePath(); ctx.clip(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; for (const y of [-20, 0, 20, 40]) { ctx.beginPath(); for (let x = -60; x <= 60; x += 6) ctx.lineTo(x, y + Math.sin((x / 60) * Math.PI * 2 + y) * 6); ctx.stroke(); } ctx.restore(); };
  switch (id) {
    case 't-haste-all': glow('#7fd1b9', 60); for (const [y, r] of [[-30, 1], [0, 0.8], [30, 0.6]]) { ctx.save(); ctx.scale(r, 1); ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-70, y); ctx.lineTo(20, y); ctx.quadraticCurveTo(60, y, 60, y - 18); ctx.stroke(); ctx.restore(); } star(40, -40, 12, '#fff6c8'); break;
    case 't-dmg-all': glow('#ff7a3d', 70); ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fillStyle = rg(ctx, -12, -12, 54, [[0, '#fff3c4'], [1, '#ff7a3d']]); ctx.fill(); ctx.strokeStyle = UI.gold; ctx.lineWidth = 4; ctx.stroke(); for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.fillStyle = alpha('#ffd23f', 0.85); ctx.beginPath(); ctx.moveTo(-8, -40); ctx.lineTo(0, -72); ctx.lineTo(8, -40); ctx.closePath(); ctx.fill(); ctx.restore(); } break;
    case 't-crit-all': eye(); break;
    case 't-wall-heal': helm(); for (const [x, y] of [[-44, -40], [44, 34], [40, -50]]) star(x, y, 9, '#9be0ff'); break;
    case 't-gold-rush': compass(); star(48, 36, 10, '#ffd23f'); break;
    case 't-fire-mastery': glow('#ff7a3d', 80); ctx.save(); ctx.translate(-26, 10); ctx.scale(0.8, 0.8); flame(1); ctx.restore(); ctx.save(); ctx.translate(30, 16); ctx.scale(0.7, 0.7); flame(1); ctx.restore(); ctx.save(); ctx.translate(4, -30); ctx.scale(1.05, 1.05); flame(1); ctx.restore(); break;
    case 't-burn-detonate': lotus(); break;
    case 't-elec-chain': chain(); break;
    case 't-elec-mastery': glow('#ffd23f', 70); ctx.save(); ctx.scale(1.3, 1.3); bolt('#fff6c8'); ctx.restore(); for (const [x, y] of [[-46, -40], [50, 30], [-40, 40]]) star(x, y, 10, '#ffd23f'); break;
    case 't-grass-poison': mist(); break;
    case 't-grass-mastery': wrap(); break;
    case 't-water-shield': wave(); break;
    default: compass();
  }
  ctx.restore();
  // 稀有度顶光与底部渐暗（给文字留位）
  ctx.fillStyle = lg(ctx, 0, 0, 0, h * 0.22, [[0, alpha(rc, 0.55)], [1, alpha(rc, 0)]]); ctx.fillRect(0, 0, w, h * 0.22);
  ctx.fillStyle = lg(ctx, 0, h * 0.62, 0, h, [[0, 'rgba(43,27,20,0)'], [1, 'rgba(43,27,20,0.95)']]); ctx.fillRect(0, h * 0.62, w, h * 0.38);
  return canvas;
}

/** 段位徽章（96 设计）：灵玉 + 金环，阶数越高纹饰越多 */
export function renderRank(n, w) {
  const { canvas, ctx } = makeCanvas(w, w), c = w / 2, S = w / 96;
  ctx.save(); ctx.translate(c, c); ctx.scale(S, S);
  shadowed(ctx, 12, n >= 4 ? '#ffb347' : UI.jade, () => { ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fillStyle = alpha(n >= 4 ? '#ffb347' : UI.jade, 0.4); ctx.fill(); });
  // 外环
  ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fillStyle = lg(ctx, 0, -42, 0, 42, [[0, UI.goldL], [1, UI.goldD]]); ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.4; ctx.stroke();
  // 灵玉
  const jadeCols = [['#dff6ff', '#7fd1b9'], ['#c5f0e3', '#3fa88c'], ['#ffe9c8', '#e09a3a'], ['#ffd0f0', '#c77dff'], ['#ffe0a8', '#ff7a3d']];
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fillStyle = rg(ctx, -10, -12, 52, [[0, jadeCols[n - 1][0]], [0.6, jadeCols[n - 1][1]], [1, darken(jadeCols[n - 1][1], 0.3)]]); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = lg(ctx, 0, -34, 0, 0, [[0, alpha('#ffffff', 0.55)], [1, alpha('#ffffff', 0)]]); ctx.fillRect(-40, -40, 80, 40);
  ctx.strokeStyle = alpha('#ffffff', 0.5); ctx.lineWidth = 1.6;
  for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(0, 0, 10 + i * 5, -0.6, 2.4); ctx.stroke(); }
  ctx.restore();
  // 中心符号：仙
  text(ctx, ['气', '基', '丹', '婴', '劫'][n - 1], 0, 1, 26, '#fffaf0', { font: CJK, sw: 4, stroke: darken(jadeCols[n - 1][1], 0.6) });
  // 顶部星数
  for (let i = 0; i < n; i++) { const a = -Math.PI * 0.85 + i * (Math.PI * 0.7 / Math.max(1, n - 1)); const x = Math.cos(a) * 42, y = Math.sin(a) * 42; ctx.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? 3 : 7, b = -Math.PI / 2 + k * Math.PI / 5; ctx.lineTo(x + Math.cos(b) * rr, y + Math.sin(b) * rr); } ctx.closePath(); ctx.fillStyle = UI.goldL; ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 1.4; ctx.stroke(); }
  if (n >= 4) { for (const sgn of [-1, 1]) { ctx.save(); ctx.scale(sgn, 1); ctx.beginPath(); ctx.moveTo(44, -8); ctx.quadraticCurveTo(62, -30, 54, -44); ctx.quadraticCurveTo(50, -24, 40, -14); ctx.closePath(); ctx.fillStyle = lg(ctx, 40, -44, 60, 0, [[0, '#fff3c4'], [1, '#ffb347']]); ctx.fill(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); } }
  ctx.restore();
  return canvas;
}

/** BMFont：返回 { png: canvas, fnt: string } */
export function makeFont(style, glyphH) {
  const glyphs = '0123456789+-×.%KM'.split('');
  const cfg = {
    num_white: { fill: ['#ffffff', '#f0f0f0'], stroke: '#4a2f23', sw: 0.26, shadow: 0.1 },
    num_crit: { fill: ['#fff6c8', '#ffc83a'], stroke: '#c0431e', sw: 0.3, shadow: 0.14 },
    num_gold: { fill: ['#fff3c4', '#f2c864'], stroke: '#7a3a10', sw: 0.26, shadow: 0.1 },
    num_heal: { fill: ['#eaffd8', '#7be08a'], stroke: '#1f6a3a', sw: 0.26, shadow: 0.1 },
    num_red: { fill: ['#ffd8d0', '#ff5a4a'], stroke: '#6a1a1a', sw: 0.26, shadow: 0.12 },
  }[style];
  const size = glyphH * 0.78, fontPx = size; // Arial Rounded cap ≈ 0.72 em
  // 逐字渲染到独立画布并测包围盒
  const cells = glyphs.map(ch => {
    const pad = Math.ceil(glyphH * 0.5);
    const cv = createCanvas(glyphH + pad * 2, glyphH + pad * 2), c = cv.getContext('2d');
    c.font = `${fontPx}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const cx = cv.width / 2, cy = cv.height / 2;
    if (cfg.shadow) { c.fillStyle = alpha('#000000', cfg.shadow); c.fillText(ch, cx + glyphH * 0.04, cy + glyphH * 0.06); }
    c.lineJoin = 'round'; c.lineWidth = glyphH * cfg.sw; c.strokeStyle = cfg.stroke; c.strokeText(ch, cx, cy);
    c.fillStyle = lg(c, 0, cy - glyphH * 0.5, 0, cy + glyphH * 0.5, [[0, cfg.fill[0]], [1, cfg.fill[1]]]); c.fillText(ch, cx, cy);
    // 高光线
    c.save(); c.globalAlpha = 0.35; c.fillStyle = '#ffffff'; c.fillText(ch, cx, cy - glyphH * 0.02); c.restore();
    const d = c.getImageData(0, 0, cv.width, cv.height).data;
    let x0 = cv.width, x1 = -1, y0 = cv.height, y1 = -1;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const out = createCanvas(w, h), oc = out.getContext('2d'); oc.drawImage(cv, x0, y0, w, h, 0, 0, w, h);
    return { ch, canvas: out, w, h, cy, y0 };
  });
  // 简单行打包
  const W = 512; let x = 1, y = 1, rowH = 0; const atlas = createCanvas(W, W), ac = atlas.getContext('2d');
  const adv = glyphH * 0.68;
  const base = Math.round(glyphH * 0.9), lineH = Math.round(glyphH * 1.15);
  const lines = [];
  for (const g of cells) {
    if (x + g.w + 1 > W) { x = 1; y += rowH + 1; rowH = 0; }
    ac.drawImage(g.canvas, x, y);
    const yoff = Math.round(base - (g.cy - g.y0));
    lines.push(`char id=${g.ch.codePointAt(0)} x=${x} y=${y} width=${g.w} height=${g.h} xoffset=${Math.round((adv - g.w) / 2)} yoffset=${yoff} xadvance=${Math.round(g.w + glyphH * 0.18)} page=0 chnl=0`);
    x += g.w + 2; rowH = Math.max(rowH, g.h);
  }
  const H = Math.ceil((y + rowH + 1) / 64) * 64;
  const finalAtlas = createCanvas(W, H), fc = finalAtlas.getContext('2d'); fc.drawImage(atlas, 0, 0);
  const fnt = [`info face="${style}" size=${Math.round(glyphH)} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=1 aa=1 padding=0,0,0,0 spacing=1,1`,
    `common lineHeight=${lineH} base=${base} scaleW=${W} scaleH=${H} pages=1 packed=0`, `page id=0 file="${style}.png"`, `chars count=${cells.length}`, ...lines,
    'kernings count=0'].join('\n') + '\n';
  return { png: finalAtlas, fnt };
}
