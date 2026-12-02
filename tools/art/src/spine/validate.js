// 用官方 spine-ts 3.8 运行时（vendor/spine-core.js）解析生成的骨骼：JSON + Atlas + 动画全部走一遍。
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

let spine = null;
export function runtime() {
  if (spine) return spine;
  const code = readFileSync(new URL('../../vendor/spine-core.js', import.meta.url), 'utf8');
  vm.runInThisContext('var spine;', { filename: 'spine-core-bootstrap.js' });
  vm.runInThisContext(code, { filename: 'spine-core.js' });
  spine = globalThis.spine;
  // 运行时会读取 page.texture.getImage().width：给一个只带尺寸的假纹理
  spine.__FakeTex = class extends spine.Texture {
    constructor(w, h) { super({ width: w, height: h }); }
    setFilters() {} setWraps() {} dispose() {}
  };
  return spine;
}
/** 从 atlas 文本取第一页尺寸 */
export function atlasSize(atlasText) {
  const m = atlasText.match(/size:\s*(\d+)\s*,\s*(\d+)/);
  return m ? [+m[1], +m[2]] : [1024, 1024];
}

/**
 * 解析并校验：返回 { ok, errors[], info } 。info 含 setup 高度、各动画时长、骨骼/插槽/附件数、事件名。
 */
export function validate(jsonText, atlasText, expect = {}) {
  const sp = runtime();
  const errors = [];
  try {
    const [aw, ah] = atlasSize(atlasText);
    const atlas = new sp.TextureAtlas(atlasText, () => new sp.__FakeTex(aw, ah));
    const loader = new sp.AtlasAttachmentLoader(atlas);
    const parser = new sp.SkeletonJson(loader);
    const data = parser.readSkeletonData(JSON.parse(jsonText));
    const skeleton = new sp.Skeleton(data);
    skeleton.setToSetupPose(); skeleton.updateWorldTransform();
    // setup 包围盒
    const bbox = worldBounds(skeleton);
    const anims = {};
    const parsed = JSON.parse(jsonText);
    for (const a of data.animations) {
      const events = [];
      for (let t = 0; t <= a.duration + 1e-6; t += Math.max(0.05, a.duration / 12)) {
        skeleton.setToSetupPose();
        a.apply(skeleton, 0, Math.min(t, a.duration), false, events, 1, sp.MixBlend.first, sp.MixDirection.in);
        skeleton.updateWorldTransform();
      }
      anims[a.name] = { duration: +a.duration.toFixed(2), timelines: a.timelines.length, events: [...new Set(events.map(e => e.data.name))] };
    }
    for (const n of expect.animations ?? []) if (!data.findAnimation(n)) errors.push(`缺少动画 ${n}`);
    for (const n of expect.skins ?? []) if (!data.findSkin(n)) errors.push(`缺少皮肤 ${n}`);
    if (expect.height && Math.abs(bbox.h - expect.height) / expect.height > 0.08) errors.push(`setup 高度 ${bbox.h.toFixed(0)} ≠ ${expect.height}（±8%）`);
    // 所有附件名都能在图集找到区域
    const regionNames = new Set(atlas.regions.map(x => x.name));
    for (const skin of parsed.skins) for (const [slot, atts] of Object.entries(skin.attachments)) for (const [an, a] of Object.entries(atts)) {
      const region = a.path ?? an; // path 指向图集区域；缺省与附件同名
      if (!regionNames.has(region)) errors.push(`附件 ${slot}/${an} 找不到图集区域 ${region}`);
    }
    for (const s of parsed.slots) if (!s.name) errors.push('插槽缺少 name');
    return { ok: errors.length === 0, errors, info: { bones: data.bones.length, slots: data.slots.length, skins: data.skins.map(s => s.name), bbox, anims, atlasPages: atlas.pages.length, regions: atlas.regions.length } };
  } catch (e) {
    errors.push(e.stack || String(e));
    return { ok: false, errors, info: null };
  }
}

export function worldBounds(skeleton) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const verts = [];
  for (const slot of skeleton.drawOrder) {
    const att = slot.getAttachment();
    if (att instanceof runtime().RegionAttachment) {
      att.computeWorldVertices(slot.bone, verts, 0, 2);
      for (let i = 0; i < 8; i += 2) { minX = Math.min(minX, verts[i]); maxX = Math.max(maxX, verts[i]); minY = Math.min(minY, verts[i + 1]); maxY = Math.max(maxY, verts[i + 1]); }
    }
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** 读取一份已写出的骨骼（用于校验 / 预览） */
export function loadFromDisk(dir, key) {
  return { jsonText: readFileSync(join(dir, key + '.json'), 'utf8'), atlasText: readFileSync(join(dir, key + '.atlas'), 'utf8'), pngPath: join(dir, key + '.png') };
}
