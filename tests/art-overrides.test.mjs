import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { applyOverrides, cutoutWhiteBackground } from '../tools/art/apply-overrides.mjs';
import { applyNineSlice } from '../tools/art/apply-9slice.mjs';

const requireArt = createRequire(new URL('../tools/art/package.json', import.meta.url));
const { createCanvas, loadImage } = requireArt('@napi-rs/canvas');

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'pokemanor-overrides-test-'));
  const sourcesDir = join(root, 'sources');
  const outDir = join(root, 'output');
  await mkdir(sourcesDir);
  await mkdir(outDir);
  t.after(() => rm(root, { recursive: true, force: true }));
  return { root, sourcesDir, outDir };
}

// 纯色几何块只作为像素算法的诊断样本，不生成或替代任何游戏成品美术。
async function whiteFixture(file) {
  const canvas = createCanvas(96, 96);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 96, 96);
  ctx.fillStyle = '#684427'; ctx.fillRect(20, 16, 56, 64);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(34, 32, 28, 30);
  await mkdir(join(file, '..'), { recursive: true });
  await writeFile(file, canvas.encodeSync('png'));
  return canvas;
}

async function pixels(file) {
  const image = await loadImage(file);
  const canvas = createCanvas(image.width, image.height);
  canvas.getContext('2d').drawImage(image, 0, 0);
  return { width: image.width, height: image.height, data: canvas.getContext('2d').getImageData(0, 0, image.width, image.height).data };
}

test('white cutout removes only edge-connected white and preserves enclosed white subject detail', async () => {
  const canvas = createCanvas(80, 80);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 80, 80);
  ctx.fillStyle = '#57351e'; ctx.fillRect(15, 15, 50, 50);
  ctx.fillStyle = 'white'; ctx.fillRect(30, 30, 20, 20);
  const result = cutoutWhiteBackground(canvas);
  const data = result.canvas.getContext('2d').getImageData(0, 0, 80, 80).data;
  assert.equal(data[3], 0);
  assert.equal(data[(40 * 80 + 40) * 4 + 3], 255);
  assert.equal(data[(40 * 80 + 40) * 4], 255);
  assert.deepEqual(result.bbox, { x: 15, y: 15, w: 50, h: 50 });
});

test('native alpha preserves white silhouettes and soft alpha edges', () => {
  const canvas = createCanvas(80, 80);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white'; ctx.fillRect(20, 20, 40, 40);
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(19, 20, 1, 40);
  const result = cutoutWhiteBackground(canvas);
  const data = result.canvas.getContext('2d').getImageData(0, 0, 80, 80).data;
  assert.equal(data[(40 * 80 + 40) * 4 + 3], 255);
  assert.ok(Math.abs(data[(40 * 80 + 19) * 4 + 3] - 128) <= 1);
  assert.equal(data[3], 0);
});

test('blank white source is rejected instead of silently producing an empty override', () => {
  const canvas = createCanvas(16, 16);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 16, 16);
  assert.throws(() => cutoutWhiteBackground(canvas), /为空/);
});

test('manifest controls all footprint sizes and every actor gets a separate HD portrait; meta files stay byte-identical', async t => {
  const { root, sourcesDir, outDir } = await fixture(t);
  const expected = {
    charmander_t1: [144, 144], charmander_t2: [144, 316],
    pikachu_t3: [316, 144], charmander_t3: [316, 316], trainer_t1: [384, 384],
  };
  for (const stem of Object.keys(expected)) await whiteFixture(join(sourcesDir, `${stem}.png`));
  await whiteFixture(join(sourcesDir, 'workshop_lv3.png'));
  await whiteFixture(join(sourcesDir, 'relics', 'fire-stone.png'));
  const metaPath = join(outDir, 'original-xianfu', 'units', 'charmander_t1.png.meta');
  await mkdir(join(metaPath, '..'), { recursive: true });
  const meta = '{"uuid":"keep-root","subMetas":{"sf":{"importer":"sprite-frame","uuid":"keep-sprite"}}}';
  await writeFile(metaPath, meta);
  const indexFile = join(root, 'ArtOverrides.ts');
  const count = await applyOverrides({ sourcesDir, outDir, indexFile, log: () => {} });
  assert.equal(count, 12);
  for (const [stem, [width, height]] of Object.entries(expected)) {
    const icon = await pixels(join(outDir, 'original-xianfu', 'units', `${stem}.png`));
    assert.deepEqual([icon.width, icon.height], [width, height]);
    assert.equal(icon.data[3], 0);
    const portrait = await pixels(join(outDir, 'original-xianfu', 'portraits', `${stem}.png`));
    assert.deepEqual([portrait.width, portrait.height], [800, 800]);
  }
  const building = await pixels(join(outDir, 'original-xianfu', 'buildings', 'workshop_lv3.png'));
  assert.deepEqual([building.width, building.height], [800, 800]);
  const relic = await pixels(join(outDir, 'original-xianfu', 'relics', 'fire-stone.png'));
  assert.deepEqual([relic.width, relic.height], [144, 144]);
  assert.equal(await readFile(metaPath, 'utf8'), meta);
  const index = await readFile(indexFile, 'utf8');
  assert.match(index, /PAINTED_PORTRAIT_SIZE = 800/);
  assert.match(index, /original-xianfu\/portraits\/charmander_t2/);
  assert.doesNotMatch(index, /bulbasaur_t1/);
});

test('battle panorama crops the lower half continuously and blanks every legacy obstruction at manifest dimensions', async t => {
  const { sourcesDir, outDir } = await fixture(t);
  const canvas = createCanvas(150, 267);
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 267);
  gradient.addColorStop(0, '#ffe1a3'); gradient.addColorStop(1, '#244c51');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 150, 267);
  for (const stage of [1, 2]) await writeFile(join(sourcesDir, `td_stage_${stage}_bg.png`), canvas.encodeSync('png'));
  assert.equal(await applyOverrides({ sourcesDir, outDir, log: () => {} }), 9);
  for (const stage of [1, 2]) {
    const scene = await pixels(join(outDir, 'common', 'scenes', `td_stage_${stage}_bg.jpg`));
    const bag = await pixels(join(outDir, 'common', 'scenes', `td_stage_${stage}_bagzone.jpg`));
    assert.deepEqual([scene.width, scene.height, bag.width, bag.height], [1500, 2668, 1500, 1334]);
    for (const y of [0, 28, 600, 1333]) for (const x of [10, 750, 1480]) for (let channel = 0; channel < 3; channel++) {
      assert.ok(Math.abs(scene.data[((y + 1334) * 1500 + x) * 4 + channel] - bag.data[(y * 1500 + x) * 4 + channel]) <= 6);
    }
    for (const [suffix, height] of [['ground', 1120], ['wall', 480], ...(stage === 1 ? [['fg', 840]] : [])]) {
      const layer = await pixels(join(outDir, 'common', 'scenes', `td_stage_${stage}_${suffix}.png`));
      assert.deepEqual([layer.width, layer.height], [1500, height]);
      for (let alpha = 3; alpha < layer.data.length; alpha += 4) assert.equal(layer.data[alpha], 0);
    }
  }
});

test('9-slice fixes every non-font SpriteFrame while preserving all UUIDs and font trim settings', async t => {
  const { outDir } = await fixture(t);
  const fixtures = ['common/ui/btn_primary_n.png.meta', 'original-xianfu/units/charmander_t1.png.meta', 'common/font/num_gold.png.meta'];
  for (const [i, file] of fixtures.entries()) {
    const path = join(outDir, file);
    await mkdir(join(path, '..'), { recursive: true });
    await writeFile(path, JSON.stringify({ uuid: `root-${i}`, subMetas: { image: { uuid: `texture-${i}`, importer: 'texture' }, sf: { uuid: `sf-${i}`, importer: 'sprite-frame', userData: { trimType: 'auto' } } } }));
  }
  const result = applyNineSlice({ outDir, log: () => {} });
  assert.equal(result.trimmed, 2);
  assert.equal(result.borders, 1);
  for (const [i, file] of fixtures.entries()) {
    const meta = JSON.parse(await readFile(join(outDir, file), 'utf8'));
    assert.equal(meta.uuid, `root-${i}`);
    assert.equal(meta.subMetas.image.uuid, `texture-${i}`);
    assert.equal(meta.subMetas.sf.uuid, `sf-${i}`);
    assert.equal(meta.subMetas.sf.userData.trimType, i === 2 ? 'auto' : 'none');
    if (i === 0) assert.deepEqual(
      ['borderLeft', 'borderTop', 'borderRight', 'borderBottom'].map(key => meta.subMetas.sf.userData[key]), [96, 64, 96, 64],
    );
  }
});
