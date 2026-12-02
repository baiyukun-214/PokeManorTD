// 预览渲染：用官方运行时求值骨骼世界坐标，再用 Canvas 把图集区域贴到四边形上（等价于运行时的 region 绘制）。
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { runtime, worldBounds, atlasSize } from './validate.js';

/** 渲染某动画在 times[] 的帧序列，返回 { frames: canvas[], bounds } */
export async function renderFrames({ jsonText, atlasText, pngPath }, anim, times, { scale = 0.5, pad = 12, bg = null, skin = null } = {}) {
  const sp = runtime();
  const img = await loadImage(pngPath);
  const [aw, ah] = atlasSize(atlasText);
  const atlas = new sp.TextureAtlas(atlasText, () => new sp.__FakeTex(aw, ah));
  const data = new sp.SkeletonJson(new sp.AtlasAttachmentLoader(atlas)).readSkeletonData(JSON.parse(jsonText));
  const skeleton = new sp.Skeleton(data);
  if (skin) { skeleton.setSkinByName(skin); skeleton.setSlotsToSetupPose(); }
  const a = data.findAnimation(anim);
  if (!a) throw new Error('no animation ' + anim);
  // 先求所有帧的整体包围盒，保证序列对齐
  let bb = { x: Infinity, y: Infinity, X: -Infinity, Y: -Infinity };
  for (const t of times) { skeleton.setBonesToSetupPose(); a.apply(skeleton, 0, t, false, [], 1, sp.MixBlend.first, sp.MixDirection.in); skeleton.updateWorldTransform(); const b = worldBounds(skeleton); bb = { x: Math.min(bb.x, b.x), y: Math.min(bb.y, b.y), X: Math.max(bb.X, b.x + b.w), Y: Math.max(bb.Y, b.y + b.h) }; }
  const W = Math.ceil((bb.X - bb.x) * scale) + pad * 2, H = Math.ceil((bb.Y - bb.y) * scale) + pad * 2;
  const toC = (x, y) => [pad + (x - bb.x) * scale, H - pad - (y - bb.y) * scale];
  const frames = [], verts = [];
  for (const t of times) {
    const cv = createCanvas(W, H), g = cv.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    skeleton.setBonesToSetupPose(); a.apply(skeleton, 0, t, false, [], 1, sp.MixBlend.first, sp.MixDirection.in); skeleton.updateWorldTransform();
    for (const slot of skeleton.drawOrder) {
      const att = slot.getAttachment();
      if (!(att instanceof sp.RegionAttachment)) continue;
      att.computeWorldVertices(slot.bone, verts, 0, 2);
      const P = [0, 1, 2, 3].map(i => toC(verts[i * 2], verts[i * 2 + 1]));
      const U = att.uvs;
      let iTL = 0, iTR = 0, iBL = 0;
      for (let i = 1; i < 4; i++) {
        if (U[i * 2 + 1] < U[iTL * 2 + 1] - 1e-6 || (Math.abs(U[i * 2 + 1] - U[iTL * 2 + 1]) < 1e-6 && U[i * 2] < U[iTL * 2])) iTL = i;
        if (U[i * 2 + 1] < U[iTR * 2 + 1] - 1e-6 || (Math.abs(U[i * 2 + 1] - U[iTR * 2 + 1]) < 1e-6 && U[i * 2] > U[iTR * 2])) iTR = i;
        if (U[i * 2 + 1] > U[iBL * 2 + 1] + 1e-6 || (Math.abs(U[i * 2 + 1] - U[iBL * 2 + 1]) < 1e-6 && U[i * 2] < U[iBL * 2])) iBL = i;
      }
      const sx = U[iTL * 2] * img.width, sy = U[iTL * 2 + 1] * img.height, sw = (U[iTR * 2] - U[iTL * 2]) * img.width, sh = (U[iBL * 2 + 1] - U[iTL * 2 + 1]) * img.height;
      const [ex, ey] = P[iTL], xa = [P[iTR][0] - ex, P[iTR][1] - ey], ya = [P[iBL][0] - ex, P[iBL][1] - ey];
      g.save(); g.setTransform(xa[0] / sw, xa[1] / sw, ya[0] / sh, ya[1] / sh, ex, ey);
      g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh); g.restore();
    }
    frames.push(cv);
  }
  return { frames, bounds: bb };
}

/** 把帧拼成一行 */
export function strip(frames, gap = 6, bg = '#f3ead8') {
  const w = frames[0].width, h = frames[0].height;
  const c = createCanvas(frames.length * w + (frames.length - 1) * gap, h), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  frames.forEach((f, i) => g.drawImage(f, i * (w + gap), 0));
  return c;
}
