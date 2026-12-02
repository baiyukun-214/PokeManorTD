#!/usr/bin/env node
/**
 * 手绘原图覆写管线：这里只做抠图、缩放、柔和接地投影和全景裁切，不绘制成品美术。
 * 原图放在 tools/art/overrides/sources/，尺寸由 docs/art_manifest.csv 决定。
 * 不写入或重建已有 .meta；运行后用 apply-9slice.mjs 维护导入设置。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { loadManifest, MANIFEST, ROOT } from './manifest.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_SOURCES = join(HERE, 'overrides', 'sources');
const DEFAULT_OUT = join(ROOT, 'assets', 'resources');
const DEFAULT_INDEX = join(ROOT, 'assets', 'scripts', 'view', 'generated', 'ArtOverrides.ts');
const ACTOR_ENTITIES = new Set(['unit-icon', 'enemy-icon', 'Boss-icon', 'trainer-portrait']);
const PORTRAIT_SIZE = 800;

function findSource(sourcesDir, stem) {
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const file = join(sourcesDir, stem + ext);
    if (existsSync(file)) return file;
  }
  return null;
}

function writeImage(canvas, file, type = 'png') {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, type === 'jpg' ? canvas.encodeSync('jpeg', 96) : canvas.encodeSync('png'));
}

function dimensions(row) {
  const width = Number(row?.export_w);
  const height = Number(row?.export_h);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error(`清单缺少有效输出尺寸: ${row?.key ?? 'unknown'}`);
  }
  return { width, height };
}

/** 只移除与画布边缘连通的白底，保留主体内的白色毛发、衣服和高光。 */
export function cutoutWhiteBackground(img) {
  const width = img.width, height = img.height;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const total = width * height;
  const background = new Uint8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let start = 0, end = 0;

  // 原生透明 PNG 保持原有 alpha，不再对白色主体做二次抠图。
  let transparent = 0;
  for (let i = 0; i < total; i++) if (data[i * 4 + 3] < 16) transparent++;
  const hasAlpha = transparent > total * 0.005;
  const isBackground = index => {
    const offset = index * 4;
    if (data[offset + 3] < 16) return true;
    if (hasAlpha) return false;
    const r = data[offset], g = data[offset + 1], b = data[offset + 2];
    return Math.min(r, g, b) > 228 && Math.max(r, g, b) - Math.min(r, g, b) < 28;
  };
  const enqueue = index => {
    if (visited[index]) return;
    visited[index] = 1;
    if (isBackground(index)) { background[index] = 1; queue[end++] = index; }
  };
  for (let x = 0; x < width; x++) { enqueue(x); enqueue((height - 1) * width + x); }
  for (let y = 1; y < height - 1; y++) { enqueue(y * width); enqueue(y * width + width - 1); }
  while (start < end) {
    const index = queue[start++];
    const x = index % width, y = Math.floor(index / width);
    if (x > 0) enqueue(index - 1);
    if (x + 1 < width) enqueue(index + 1);
    if (y > 0) enqueue(index - width);
    if (y + 1 < height) enqueue(index + width);
  }

  // 由背景向内扩展两像素；广度优先保证结果不受扫描方向影响。
  const distance = new Uint8Array(total);
  distance.fill(255);
  start = 0; end = 0;
  for (let i = 0; i < total; i++) {
    if (background[i]) { distance[i] = 0; data[i * 4 + 3] = 0; queue[end++] = i; }
  }
  while (start < end) {
    const index = queue[start++];
    if (distance[index] >= 2) continue;
    const x = index % width, y = Math.floor(index / width);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const neighbor = ny * width + nx;
      if (distance[neighbor] !== 255) continue;
      distance[neighbor] = distance[index] + 1;
      queue[end++] = neighbor;
    }
  }
  if (!hasAlpha) {
    for (let i = 0; i < total; i++) {
      if (distance[i] !== 1 && distance[i] !== 2) continue;
      const offset = i * 4;
      const min = Math.min(data[offset], data[offset + 1], data[offset + 2]);
      const max = Math.max(data[offset], data[offset + 1], data[offset + 2]);
      if (min < 195 || max - min > 65) continue;
      const coverage = Math.max(0.08, Math.min(1, (255 - min) / 60));
      // 反解白底预混合，避免半透明边缘保留白色 RGB 后在深底上泛白。
      for (let channel = 0; channel < 3; channel++) {
        data[offset + channel] = Math.max(0, Math.min(255, Math.round((data[offset + channel] - 255 * (1 - coverage)) / coverage)));
      }
      data[offset + 3] = Math.round(data[offset + 3] * coverage);
    }
  }

  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] <= 24) continue;
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  if (maxX < minX || maxY < minY) throw new Error('原图抠图后为空，请检查白底与主体');
  ctx.putImageData(image, 0, 0);
  return { canvas, bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
}

function drawGroundShadow(ctx, x, y, radiusX, radiusY) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radiusX, radiusY);
  const gradient = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
  gradient.addColorStop(0, 'rgba(62, 39, 24, 0.23)');
  gradient.addColorStop(0.45, 'rgba(62, 39, 24, 0.12)');
  gradient.addColorStop(1, 'rgba(62, 39, 24, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function renderObject(cutout, width, height, { grounded = true } = {}) {
  const { canvas, bbox } = cutout;
  const out = createCanvas(width, height);
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const scale = Math.min(width * 0.86 / bbox.w, height * 0.82 / bbox.h);
  const drawWidth = bbox.w * scale, drawHeight = bbox.h * scale;
  const bottom = grounded ? height * 0.90 : (height + drawHeight) / 2;
  if (grounded) drawGroundShadow(ctx, width / 2, bottom - height * 0.009, Math.min(width * 0.38, drawWidth * 0.48), Math.max(2, height * 0.026));
  ctx.drawImage(canvas, bbox.x, bbox.y, bbox.w, bbox.h, (width - drawWidth) / 2, bottom - drawHeight, drawWidth, drawHeight);
  return out;
}

async function renderScene(srcFile, width, height) {
  const img = await loadImage(srcFile);
  const out = createCanvas(width, height);
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const scale = Math.max(width / img.width, height / img.height);
  const drawWidth = img.width * scale, drawHeight = img.height * scale;
  ctx.drawImage(img, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  return out;
}

function writeOverrideIndex(file, entries) {
  const body = Object.entries(entries).sort(([a], [b]) => a.localeCompare(b))
    .map(([key, entry]) => `  '${key}': ${JSON.stringify(entry)},`).join('\n');
  const text = `/* eslint-disable */\n// 由 tools/art/apply-overrides.mjs 生成，仅记录确有手绘原图的资源。\nexport const PAINTED_PORTRAIT_SIZE = ${PORTRAIT_SIZE};\nexport interface ArtOverride {\n  w: number;\n  h: number;\n  portraitKey?: string;\n}\nexport const ART_OVERRIDES: Readonly<Record<string, ArtOverride | undefined>> = {\n${body}\n};\n`;
  mkdirSync(dirname(file), { recursive: true });
  if (!existsSync(file) || readFileSync(file, 'utf8') !== text) writeFileSync(file, text);
}

export async function applyOverrides({
  sourcesDir = DEFAULT_SOURCES,
  outDir = DEFAULT_OUT,
  manifestFile = MANIFEST,
  indexFile = resolve(outDir) === resolve(DEFAULT_OUT) ? DEFAULT_INDEX : null,
  log = console.log,
} = {}) {
  const rows = loadManifest(manifestFile);
  const byKey = new Map(rows.map(row => [row.key, row]));
  const overrides = {};
  let count = 0;
  const output = (canvas, key, type = 'png') => {
    writeImage(canvas, join(outDir, `${key}.${type}`), type);
    count++;
  };
  const blank = key => {
    const { width, height } = dimensions(byKey.get(key));
    output(createCanvas(width, height), key);
  };
  if (!existsSync(sourcesDir)) {
    if (indexFile) writeOverrideIndex(indexFile, overrides);
    log('overrides: 未找到 sources 目录，跳过');
    return 0;
  }

  const manorSource = findSource(sourcesDir, 'manor_bg');
  if (manorSource) {
    const key = 'common/scenes/manor_bg';
    const { width, height } = dimensions(byKey.get(key));
    output(await renderScene(manorSource, width, height), key, 'jpg');
    blank('common/scenes/manor_ground');
    blank('common/scenes/manor_fg');
    overrides[key] = { w: width, h: height };
    log(`overrides: manor_bg (${width}×${height}) + 透明 manor_ground/manor_fg`);
  }

  for (const stage of [1, 2]) {
    const key = `common/scenes/td_stage_${stage}_bg`;
    const src = findSource(sourcesDir, basename(key));
    if (!src) continue;
    const { width, height } = dimensions(byKey.get(key));
    const scene = await renderScene(src, width, height);
    output(scene, key, 'jpg');
    const bagKey = `common/scenes/td_stage_${stage}_bagzone`;
    const bagSize = dimensions(byKey.get(bagKey));
    const bag = createCanvas(bagSize.width, bagSize.height);
    // 从同一张已缩放全景的下半部裁切，保证 y=667 接缝和纹理严格连续。
    bag.getContext('2d').drawImage(scene, 0, height - bagSize.height, width, bagSize.height, 0, 0, bagSize.width, bagSize.height);
    output(bag, bagKey, 'jpg');
    blank(`common/scenes/td_stage_${stage}_ground`);
    blank(`common/scenes/td_stage_${stage}_wall`);
    if (stage === 1) blank('common/scenes/td_stage_1_fg');
    overrides[key] = { w: width, h: height };
    log(`overrides: td_stage_${stage} 全景 + 下半部 bagzone + 透明遮挡层`);
  }

  for (const row of rows) {
    const isActor = ACTOR_ENTITIES.has(row.entity);
    const isBuilding = row.entity === 'building-icon';
    const isRelic = row.entity === 'relic-icon';
    const isDecoration = row.entity === 'scene' && row.key.includes('/manor_deco_');
    if (!isActor && !isBuilding && !isRelic && !isDecoration) continue;
    const stem = basename(row.key);
    const src = (isRelic ? findSource(sourcesDir, join('relics', stem)) : null) ?? findSource(sourcesDir, stem);
    if (!src) continue;
    const { width, height } = dimensions(row);
    const cutout = cutoutWhiteBackground(await loadImage(src));
    output(renderObject(cutout, width, height, { grounded: !isRelic }), row.key);
    const entry = { w: width, h: height };
    if (isActor) {
      const portraitKey = `${row.skin}/portraits/${stem}`;
      output(renderObject(cutout, PORTRAIT_SIZE, PORTRAIT_SIZE), portraitKey);
      entry.portraitKey = portraitKey;
    }
    overrides[row.key] = entry;
    log(`overrides: ${stem} (${width}×${height}${isActor ? ', 800×800 高清立绘' : ''})`);
  }
  if (indexFile) writeOverrideIndex(indexFile, overrides);
  return count;
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  applyOverrides()
    .then(count => console.log(`apply-overrides done (${count} files updated)`))
    .catch(error => { console.error(error); process.exit(1); });
}
