// Spine 3.8 骨骼生成：配方部件 → 独立贴图 → 图集打包 → JSON（骨骼/插槽/皮肤/动画）。
// 坐标约定：骨架空间 = 750 基准设计 px（y-up，root 在脚底中心）；贴图 = 设计 × 2（等价于 Spine 图片目录 Scale 0.5）。
import { createCanvas } from '@napi-rs/canvas';
import { createHash } from 'node:crypto';
import { collectParts, measure } from '../creatures/static.js';
import { Pen } from '../kit/pen.js';
import { ELEMENT, lighten } from '../kit/color.js';
import { aura as drawAura } from '../creatures/parts.js';
import { buildAnimations } from './anims.js';

export const TEX_SCALE = 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;

/** 单个部件渲染成紧贴贴图：返回 { canvas, x0, y0, w, h }（x0,y0 = 左下角，相对枢轴，单位 y-up） */
export function renderPart(p, St, ol, phase = 0, cover = 160) {
  const L = 2, SZL = Math.min(2048, Math.max(512, Math.ceil((cover * 1.3 * St) / L / 64) * 64));
  const low = createCanvas(SZL, SZL), lg = low.getContext('2d');
  const sLow = St / L, c = SZL / 2;
  const penL = new Pen(lg, c, c, sLow); // 画布中心 = 枢轴（部件按骨骼局部坐标绘制）
  p.draw(penL, { ol, phase });
  const d = lg.getImageData(0, 0, SZL, SZL).data;
  let minX = SZL, maxX = -1, minY = SZL, maxY = -1;
  for (let y = 0; y < SZL; y++) { const row = y * SZL * 4; for (let x = 0; x < SZL; x++) if (d[row + x * 4 + 3] > 4) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; } }
  if (maxX < 0) return null;
  if (minX <= 1 || minY <= 1 || maxX >= SZL - 2 || maxY >= SZL - 2) console.warn(`  [rig] 部件 ${p.name} 触到测量画布边缘`);
  const pad = 3; // 贴图像素
  const x0 = (minX - 1 - c) / sLow, y0 = (c - maxY - 2) / sLow, w = (maxX - minX + 3) / sLow, h = (maxY - minY + 3) / sLow; // 相对画布中心（枢轴）
  const W = Math.ceil(w * St) + pad * 2, H = Math.ceil(h * St) + pad * 2;
  const cv = createCanvas(W, H), g = cv.getContext('2d');
  p.draw(new Pen(g, pad - x0 * St, H - pad + y0 * St, St), { ol, phase });
  return { canvas: cv, x0: x0 - pad / St, y0: y0 - pad / St, w: W / St, h: H / St };
}

/** 行打包图集：返回 { size, pos[] }（pos[i] = [x,y] 左上角，按输入顺序） */
export function packAtlas(items) {
  for (const size of [512, 1024, 2048]) {
    const sorted = items.map((it, i) => ({ ...it, i })).sort((a, b) => b.canvas.height - a.canvas.height);
    let x = 1, y = 1, rowH = 0; const pos = new Array(items.length); let ok = true;
    for (const it of sorted) {
      if (x + it.canvas.width + 1 > size) { x = 1; y += rowH + 2; rowH = 0; }
      if (y + it.canvas.height + 1 > size) { ok = false; break; }
      pos[it.i] = [x, y]; x += it.canvas.width + 2; rowH = Math.max(rowH, it.canvas.height);
    }
    if (ok) return { size, pos };
  }
  throw new Error('图集超过 2048×2048');
}

/** 骨骼父级规则 */
function parentOf(name, has) {
  if (name === 'root') return null;
  if (/^(hand_l)$/.test(name)) return has('arm_l') ? 'arm_l' : 'root';
  if (/^(hand_r|staff|torch)$/.test(name)) return has('arm_r') ? 'arm_r' : 'root';
  if (name === 'head') return has('body') ? 'body' : has('torso') ? 'torso' : 'root';
  if (/^(tail|wing_far|wing_near|leg_fl|leg_fr|leg_bl|leg_br|flipper_far|flipper_near)$/.test(name)) return has('body') ? 'body' : 'root';
  if (/^(ear_|horn_|sprout|shell)/.test(name)) return has('head') ? 'head' : has('body') ? 'body' : 'root';
  return 'root';
}

/**
 * 生成一套骨骼。opts: { key, height(设计 px), element, anims:[...], ol }
 */
export function buildSkeleton(recipe, opts) {
  const { key, height, element = 'grass' } = opts;
  const { box } = measure(recipe, { ol: 3, phase: 0 });
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  const S = Math.min(height / bh, (opts.maxW ?? 600) / bw), St = S * TEX_SCALE; // 宽体生物按宽度 600 上限归一
  const cover = Math.max(bw, bh);
  const shiftX = -(box.x0 + box.x1) / 2;
  const ol = opts.ol ?? clamp(bh * St * 0.024, 2.6, 12) / St;

  const parts = collectParts(recipe, { ol, phase: 0 });
  for (const [name, st] of [['face_blink', { blink: true }], ['face_open', { mouthOpen: true }]]) {
    const f = collectParts(recipe, { ol, phase: 0, ...st }).find(p => p.name === 'face');
    if (f) parts.push({ ...f, name, slot: 'face', variant: true });
  }
  if (!parts.some(p => p.name === 'aura')) {
    const col = lighten(ELEMENT[element] ?? '#8fd98a', 0.1);
    parts.unshift({ name: 'fx_aura', bone: 'fx_aura', pivot: [0, 0], hidden: true, draw: pen => drawAura(pen, bh * 0.42, col, { phase: 0 }) });
  }
  for (const p of parts) { if (p.name === 'aura') p.bone = 'aura'; p.slot ??= p.name; }

  const regions = [];
  for (const p of parts) { const img = renderPart(p, St, ol, 0, /aura|halo/.test(p.name) ? cover * 2 : cover); if (img) regions.push({ name: p.name, part: p, ...img }); }
  const { size, pos } = packAtlas(regions);
  const atlas = createCanvas(size, size), ag = atlas.getContext('2d');
  regions.forEach((r, i) => { ag.drawImage(r.canvas, pos[i][0], pos[i][1]); r.pos = pos[i]; });

  // ── 骨骼：绝对位置（单位）→ 局部位置（设计 px）
  const boneAbs = new Map([['root', [0, 0]]]);
  for (const r of regions) if (!boneAbs.has(r.part.bone)) boneAbs.set(r.part.bone, r.part.pivot);
  const has = n => boneAbs.has(n);
  const ax = n => (boneAbs.get(n)[0] + (n === 'root' ? 0 : shiftX)) * S;
  const ay = n => boneAbs.get(n)[1] * S;
  const def = [...boneAbs.keys()].map(n => ({ n, parent: parentOf(n, has) }));
  const bones = [];
  const pending = def.slice();
  while (pending.length) { // 父先于子
    const i = pending.findIndex(d => !d.parent || bones.some(b => b.name === d.parent));
    if (i < 0) throw new Error('骨骼层级成环: ' + pending.map(d => d.n).join(','));
    const d = pending.splice(i, 1)[0];
    bones.push({ name: d.n, parent: d.parent ?? undefined, length: 0, x: r2(ax(d.n) - (d.parent ? ax(d.parent) : 0)), y: r2(ay(d.n) - (d.parent ? ay(d.parent) : 0)), rotation: 0, scaleX: 1, scaleY: 1 });
  }

  // ── 插槽与附件（按绘制顺序）
  const slotList = [], attachments = {};
  regions.forEach(r => {
    if (!slotList.some(s => s.name === r.part.slot)) slotList.push({ name: r.part.slot, bone: r.part.bone, attachment: r.part.variant || r.part.hidden ? null : r.name });
    attachments[r.part.slot] ??= {};
    attachments[r.part.slot][r.name] = {
      x: r2((r.part.pivot[0] + shiftX + r.x0 + r.w / 2) * S - ax(r.part.bone)),
      y: r2((r.part.pivot[1] + r.y0 + r.h / 2) * S - ay(r.part.bone)),
      width: r2(r.canvas.width / TEX_SCALE), height: r2(r.canvas.height / TEX_SCALE),
    };
  });

  const minX = Math.min(...regions.map(r => (r.part.pivot[0] + shiftX + r.x0) * S)), maxX = Math.max(...regions.map(r => (r.part.pivot[0] + shiftX + r.x0 + r.w) * S));
  const minY = Math.min(...regions.map(r => (r.part.pivot[1] + r.y0) * S)), maxY = Math.max(...regions.map(r => (r.part.pivot[1] + r.y0 + r.h) * S));
  const json = {
    skeleton: { hash: createHash('md5').update(key).digest('hex').slice(0, 8), spine: '3.8.99', x: r2(minX), y: r2(minY), width: r2(maxX - minX), height: r2(maxY - minY), images: './images/', audio: '' },
    bones, slots: slotList,
    skins: [{ name: 'default', attachments }],
    events: { fire: {}, footstep: {}, hit_peak: {}, skill_peak: {} },
    animations: buildAnimations(boneAbs.keys(), opts.anims ?? ['idle', 'attack', 'hit', 'skill'], { ...opts, face: regions.some(r => r.part.slot === 'face'), fx: regions.some(r => r.part.slot === 'fx_aura') }),
  };
  const atlasText = [`${key}.png`, `size: ${size},${size}`, 'format: RGBA8888', 'filter: Linear,Linear', 'repeat: none'];
  for (const r of regions) atlasText.push(r.name, '  rotate: false', `  xy: ${r.pos[0]}, ${r.pos[1]}`, `  size: ${r.canvas.width}, ${r.canvas.height}`, `  orig: ${r.canvas.width}, ${r.canvas.height}`, '  offset: 0, 0', '  index: -1');
  return { json, atlasText: atlasText.join('\n') + '\n', png: atlas, bones: boneAbs, regions, S, St, height: bh * S, key, widthLimited: S * bh < height - 1 };
}
