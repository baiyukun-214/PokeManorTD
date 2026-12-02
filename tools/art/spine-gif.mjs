#!/usr/bin/env node
// 用官方运行时逐帧渲染并用 ffmpeg 编码 GIF：node spine-gif.mjs
import { writeFileSync, mkdirSync, rmSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderFrames } from './src/spine/preview.js';
import { loadFromDisk } from './src/spine/validate.js';

const OUT = '../../assets/resources', DST = '../../docs/art_preview';
mkdirSync(DST, { recursive: true });
const jobs = [
  ['original-xianfu/spine', 'charmander_t1', 'idle', 2.6, '#f3ead8'], ['original-xianfu/spine', 'charmander_t1', 'attack', 0.42, '#f3ead8'], ['original-xianfu/spine', 'charmander_t1', 'skill', 1.0, '#f3ead8'],
  ['original-xianfu/spine', 'pikachu_t3', 'idle', 2.6, '#f3ead8'], ['original-xianfu/spine', 'trainer_t1', 'throw', 0.6, '#f3ead8'],
  ['original-xianfu/spine', 'slime_leaf_t1', 'walk', 0.6, '#f3ead8'], ['original-xianfu/spine', 'boss_drake_t1', 'attack', 0.42, '#f3ead8'], ['original-xianfu/spine', 'boss_viper_t1', 'skill', 1.0, '#f3ead8'],
  ['original-xianfu/buildings', 'spine_workshop', 'work', 1.6, '#f3ead8', 'lv3'], ['original-xianfu/buildings', 'spine_center', 'upgrade', 1.0, '#f3ead8', 'lv2'],
];
const fps = 16;
for (const [dir, key, anim, dur, bg, skin] of jobs) {
  const sk = loadFromDisk(join(OUT, dir), key);
  const N = Math.max(4, Math.round(dur * fps));
  const times = Array.from({ length: N }, (_, i) => (dur * i) / N);
  const { frames } = await renderFrames(sk, anim, times, { scale: 0.4, bg, skin: skin ?? null });
  const tmp = mkdtempSync(join(tmpdir(), 'spinegif-'));
  frames.forEach((f, i) => writeFileSync(join(tmp, `${String(i).padStart(4, '0')}.png`), f.encodeSync('png')));
  const out = join(DST, `${key}_${anim}${skin ? '_' + skin : ''}.gif`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(fps), '-i', join(tmp, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse', out]);
  rmSync(tmp, { recursive: true });
  console.log('gif', out, `${N}f`);
}
