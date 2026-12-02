// 建筑 Spine：同一骨架、三个皮肤（lv1/lv2/lv3），动画 idle / work / upgrade。
import { createCanvas } from '@napi-rs/canvas';
import { createHash } from 'node:crypto';
import { buildingParts } from '../buildings.js';
import { Pen } from '../kit/pen.js';
import { renderPart } from './rig.js';
import { buildAnimations } from './anims.js';

const r2 = v => Math.round(v * 100) / 100;
const SLOT_ORDER = ['base', 'back', 'glow', 'body', 'smoke', 'ring', 'ring2', 'wheel', 'banner', 'banner2', 'deco', 'fx'];
const OL = 3;

/** 多页行打包（每页 2048），返回 pages: [{ size, pos: Map(name→[x,y]), canvas }] */
function packPages(items) {
  const size = 2048, pages = [];
  let rest = items.slice();
  while (rest.length) {
    const page = { size, pos: new Map(), canvas: createCanvas(size, size) };
    const g = page.canvas.getContext('2d');
    const sorted = rest.slice().sort((a, b) => b.canvas.height - a.canvas.height);
    let x = 1, y = 1, rowH = 0; const placed = new Set();
    for (const it of sorted) {
      if (x + it.canvas.width + 1 > size) { x = 1; y += rowH + 2; rowH = 0; }
      if (y + it.canvas.height + 1 > size) continue;
      page.pos.set(it.name, [x, y]); g.drawImage(it.canvas, x, y); x += it.canvas.width + 2; rowH = Math.max(rowH, it.canvas.height); placed.add(it.name);
    }
    if (!placed.size) throw new Error('单个部件超过 2048');
    rest = rest.filter(it => !placed.has(it.name));
    pages.push(page);
  }
  return pages;
}

export function buildBuildingSkeleton(id, key = `spine_${id}`) {
  // ── 三阶部件 → 贴图（设计 px = 1 单位，贴图 ×2）
  const regions = []; // { name, slot, bone, pivot, canvas, x0, y0, w, h, level }
  for (let lv = 1; lv <= 3; lv++) {
    for (const p of buildingParts(id, lv)) {
      if (p.slot === 'fx' && lv > 1) continue; // 升级特效三阶共用一张，附件名统一为 'fx'
      const name = p.slot === 'fx' ? 'fx' : `${p.slot}_lv${lv}`;
      const img = renderPart({ name, pivot: p.pivot, draw: p.draw }, 2, OL, 0, 600);
      if (img) regions.push({ name, slot: p.slot, bone: p.bone, pivot: p.pivot, level: p.slot === 'fx' ? 0 : lv, ...img });
    }
  }
  const pages = packPages(regions);
  regions.forEach(r => { const [x, y] = pages.find(pg => pg.pos.has(r.name)).pos.get(r.name); r.pos = [x, y]; r.page = pages.findIndex(pg => pg.pos.has(r.name)); });

  // ── 骨骼：每种骨骼取首个部件的枢轴
  const boneAbs = new Map([['root', [0, 0]]]);
  for (const r of regions) if (!boneAbs.has(r.bone)) boneAbs.set(r.bone, r.pivot);
  if (!boneAbs.has('fx')) boneAbs.set('fx', [0, 90]);
  const boneOrder = ['root', 'body', 'back', 'smoke', 'glow', 'ring', 'ring2', 'wheel', 'banner', 'banner2', 'fx'];
  const bones = [...boneAbs.keys()].sort((a, b) => boneOrder.indexOf(a) - boneOrder.indexOf(b)).map(n => ({ name: n, parent: n === 'root' ? undefined : 'root', length: 0, x: r2(boneAbs.get(n)[0]), y: r2(boneAbs.get(n)[1]), rotation: 0, scaleX: 1, scaleY: 1 }));

  // ── 插槽（固定顺序）与三套皮肤
  const present = new Set(regions.map(r => r.slot));
  const slotBone = {}; for (const r of regions) slotBone[r.slot] ??= r.bone;
  const slots = SLOT_ORDER.filter(s => present.has(s)).map(s => ({ name: s, bone: slotBone[s], attachment: s === 'fx' ? null : s }));
  const skins = [1, 2, 3].map(lv => {
    const att = {};
    for (const r of regions.filter(x => x.level === lv || x.level === 0)) {
      const [bx, by] = boneAbs.get(r.bone);
      // 附件键 = 插槽名（三皮肤同名，便于 setSkin + setSlotsToSetupPose），path = 图集区域名（带阶数）
      (att[r.slot] ??= {})[r.slot] = { path: r.name, x: r2(r.pivot[0] + r.x0 + r.w / 2 - bx), y: r2(r.pivot[1] + r.y0 + r.h / 2 - by), width: r2(r.canvas.width / 2), height: r2(r.canvas.height / 2) };
    }
    return { name: `lv${lv}`, attachments: att };
  });
  // default 皮肤 = lv1 的副本（无皮肤时也能显示）
  skins.unshift({ name: 'default', attachments: JSON.parse(JSON.stringify(skins[0].attachments)) });

  const xs = regions.map(r => r.pivot[0] + r.x0), xe = regions.map(r => r.pivot[0] + r.x0 + r.w), ys = regions.map(r => r.pivot[1] + r.y0), ye = regions.map(r => r.pivot[1] + r.y0 + r.h);
  const json = {
    skeleton: { hash: createHash('md5').update(key).digest('hex').slice(0, 8), spine: '3.8.99', x: r2(Math.min(...xs)), y: r2(Math.min(...ys)), width: r2(Math.max(...xe) - Math.min(...xs)), height: r2(Math.max(...ye) - Math.min(...ys)), images: './images/', audio: '' },
    bones, slots, skins, events: { fire: {}, footstep: {}, hit_peak: {}, skill_peak: {} },
    animations: buildAnimations(boneAbs.keys(), ['idle', 'work', 'upgrade'], { building: true, face: false, fx: true }),
  };
  // ── atlas 文本（多页）
  const lines = [];
  pages.forEach((pg, i) => {
    lines.push(i === 0 ? `${key}.png` : `${key}${i + 1}.png`, `size: ${pg.size},${pg.size}`, 'format: RGBA8888', 'filter: Linear,Linear', 'repeat: none');
    for (const r of regions.filter(x => x.page === i)) lines.push(r.name, '  rotate: false', `  xy: ${r.pos[0]}, ${r.pos[1]}`, `  size: ${r.canvas.width}, ${r.canvas.height}`, `  orig: ${r.canvas.width}, ${r.canvas.height}`, '  offset: 0, 0', `  index: ${i}`);
  });
  return { json, atlasText: lines.join('\n') + '\n', pages, regions, key };
}
