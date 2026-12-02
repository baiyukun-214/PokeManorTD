// 静态渲染：配方 → 任意尺寸画布（自动测量包围盒、等比适配、脚底贴底、恒定像素描边）。
import { createCanvas } from '@napi-rs/canvas';
import { Pen, groundShadow } from '../kit/pen.js';
import { alpha } from '../kit/color.js';
import { PLANS } from './plans.js';
import { motif as motifDraw } from './parts.js';
const P = { motif: motifDraw };

export function collectParts(recipe, o) {
  const parts = [];
  const sink = { part: (name, bone, pivot, draw) => parts.push({ name, bone, pivot, draw }) };
  const plan = PLANS[recipe.plan];
  if (!plan) throw new Error(`unknown plan ${recipe.plan}`);
  plan(sink, recipe, o);
  return parts;
}

export function drawAll(parts, ctx, ox, oy, s, o) {
  const pen = new Pen(ctx, ox, oy, s);
  for (const p of parts) p.draw(pen.clone(pen.X(p.pivot[0]), pen.Y(p.pivot[1]), s), o);
}

/** 测量配方包围盒（y-up 局部坐标） */
export function measure(recipe, o = { ol: 3 }) {
  const parts = collectParts(recipe, o);
  const S = 1000;
  const c = createCanvas(S, S), g = c.getContext('2d');
  const ox = S / 2, oy = S * 0.8;
  drawAll(parts, g, ox, oy, 1, o);
  const d = g.getImageData(0, 0, S, S).data;
  let minX = S, maxX = -1, minY = S, maxY = -1;
  for (let y = 0; y < S; y++) {
    const row = y * S * 4;
    for (let x = 0; x < S; x++) {
      if (d[row + x * 4 + 3] > 6) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
  }
  if (maxX < 0) throw new Error('empty recipe');
  return { parts, box: { x0: minX - ox, x1: maxX + 1 - ox, y0: oy - (maxY + 1), y1: oy - minY } };
}

/**
 * 渲染到 w×h 像素画布。
 * opts: pad( proportion ) / shadow / phase / blink / mouthOpen / olPx / align ('bottom'|'center')
 */
export function renderRecipe(recipe, w, h, opts = {}) {
  const o0 = { ol: 3, phase: opts.phase ?? 0, blink: !!opts.blink, mouthOpen: !!opts.mouthOpen };
  const { parts, box } = measure(recipe, o0);
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  const padX = Math.round(w * (opts.padX ?? opts.pad ?? 0.04)), padY = Math.round(h * (opts.padY ?? opts.pad ?? 0.05));
  const s = Math.min((w - padX * 2) / bw, (h - padY * 2) / bh);
  const olPx = opts.olPx ?? Math.max(2.6, Math.min(10, bh * s * 0.026));
  const o = { ol: olPx / s, phase: opts.phase ?? 0, blink: !!opts.blink, mouthOpen: !!opts.mouthOpen };
  const c = createCanvas(w, h), g = c.getContext('2d');
  const cx = (box.x0 + box.x1) / 2;
  const ox = w / 2 - cx * s;
  // 底对齐：脚底（局部 y = box.y0）落在画布 h - padY；Y(y) = oy - y*s  →  oy = (h - padY) + box.y0*s
  const oy = opts.align === 'center' ? h / 2 + (box.y0 + box.y1) / 2 * s : (h - padY) + box.y0 * s + (opts.rise ?? 0);
  const pen0 = new Pen(g, ox, oy, s);
  if (opts.shadow !== false) groundShadow(pen0, cx, Math.min(box.y0, 0) + 2, bw * 0.44, Math.max(2.5, bh * 0.045), 0.3);
  drawAll(parts, g, ox, oy, s, o);
  // 竖长 / 横宽画布：用元素徽记填充生物占不到的区域（1×2 / 2×1 占格）
  if (opts.emblem) {
    const usedW = bw * s, usedH = bh * s;
    const penE = new Pen(g, 0, h, 1); // y-up 整画布坐标
    const emblem = (ex, ey, size, col) => {
      g.save(); g.shadowColor = col; g.shadowBlur = size * 0.6;
      P.motif(penE, ex, ey, size, opts.emblem, col, {});
      g.restore();
      penE.begin(); penE.circle(ex, ey, size * 1.55);
      g.strokeStyle = alpha(col, 0.35); g.lineWidth = Math.max(1.5, size * 0.12); g.setLineDash([size * 0.35, size * 0.3]); g.stroke(); g.setLineDash([]);
      for (const [dx, dy, rr] of [[-1.25, 0.55, 0.16], [1.2, -0.4, 0.12], [1.05, 0.8, 0.09]]) { penE.begin(); penE.circle(ex + dx * size, ey + dy * size, rr * size); g.fillStyle = alpha('#ffffff', 0.85); g.fill(); }
    };
    if (h / w > 1.4 && (h - 2 * padY - usedH) > h * 0.22) { // 竖长：徽记在上方
      const freeTop = h - 2 * padY - usedH;
      emblem(w / 2, h - padY - usedH - freeTop * 0.42, Math.min(w * 0.26, freeTop * 0.34), opts.emblemColor);
    } else if (w / h > 1.4 && (w - 2 * padX - usedW) > w * 0.3) { // 横宽：两侧各一
      const free = (w - 2 * padX - usedW) / 2;
      const size = Math.min(h * 0.22, free * 0.5);
      emblem(padX + free * 0.5, h * 0.5, size, opts.emblemColor);
      emblem(w - padX - free * 0.5, h * 0.5, size, opts.emblemColor);
    }
  }
  return c;
}

export async function saveCanvas(canvas, file) {
  const { writeFileSync, mkdirSync } = await import('node:fs');
  const { dirname } = await import('node:path');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, await canvas.encode('png'));
}
