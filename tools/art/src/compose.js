// 场景合成预览：node src/compose.js
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const R = '../../assets/resources/common/scenes/', B = '../../assets/resources/original-xianfu/buildings/';
const c = createCanvas(1500, 1334), g = c.getContext('2d'), s = 0.5;
const put = async (path, X, dx, dy) => { const im = await loadImage(resolve(path)); g.drawImage(im, X + dx * s, dy * s, im.width * s, im.height * s); };
for (const [i, st] of [1, 2].entries()) {
  const X = i * 750;
  await put(R + `td_stage_${st}_bg.jpg`, X, 0, 0); await put(R + `td_stage_${st}_bagzone.jpg`, X, 0, 667);
  await put(R + `td_stage_${st}_ground.png`, X, 0, 107); await put(R + `td_stage_${st}_wall.png`, X, 0, 430); if (st === 1) await put(R + `td_stage_${st}_fg.png`, X, 0, 0);
}
writeFileSync('.out/stages.png', c.encodeSync('png'));
const m = createCanvas(750, 1334), mg = m.getContext('2d');
for (const n of ['manor_bg.jpg', 'manor_ground.png']) { const im = await loadImage(resolve(R + n)); mg.drawImage(im, 0, 0, im.width * s, im.height * s); }
for (const [k, [x, y]] of Object.entries({ center: [375, 430], workshop: [140, 650], dojo: [610, 650], farm: [140, 980], mine: [610, 980], altar: [375, 1150] })) {
  const im = await loadImage(resolve(B + k + '_lv2.png')); mg.drawImage(im, (x - 200) * s, (y - 360) * s, im.width * s, im.height * s);
}
const fg = await loadImage(resolve(R + 'manor_fg.png')); mg.drawImage(fg, 0, (1334 - 400) * s, fg.width * s, fg.height * s);
writeFileSync('.out/manor.png', m.encodeSync('png'));
console.log('composites ok');
