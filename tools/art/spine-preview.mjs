#!/usr/bin/env node
// 生成并预览指定骨骼：node spine-preview.mjs charmander_t1 pikachu_t3 ...
import { writeFileSync, mkdirSync } from 'node:fs';
import { loadManifest, savePng, saveText, OUT } from './generate.mjs';
import { buildSpine } from './src/spine/build.js';
import { renderFrames, strip } from './src/spine/preview.js';
import { loadFromDisk, validate } from './src/spine/validate.js';

const only = process.argv.slice(2);
const rows = loadManifest().filter(r => /-spine$/.test(r.entity) && !/building/.test(r.entity) && (!only.length || only.some(k => r.key.endsWith('/' + k))));
const log = s => console.log(s);
const t0 = Date.now();
const report = await buildSpine({ rows, savePng, saveText, log, OUT, only: only.length ? only : null });
mkdirSync(new URL('./.out/', import.meta.url), { recursive: true });
for (const r of rows) {
  const key = r.key.split('/').pop();
  const sk = loadFromDisk(OUT + '/original-xianfu/spine', key);
  const v = validate(sk.jsonText, sk.atlasText, { animations: r.animations.split('|') });
  console.log(`${v.ok ? '✔' : '✗'} ${key}  bones=${v.info?.bones} slots=${v.info?.slots} regions=${v.info?.regions} setupH=${v.info?.bbox.h.toFixed(0)} atlas=${v.info?.atlasPages}p  ${v.errors.join(' | ')}`);
  for (const [anim, info] of Object.entries(v.info?.anims ?? {})) console.log(`     ${anim.padEnd(6)} ${info.duration}s  timelines=${info.timelines}  events=${info.events.join(',')}`);
  for (const anim of r.animations.split('|')) {
    const v2 = validate(sk.jsonText, sk.atlasText, {});
    const dur = v2.info.anims[anim].duration;
    const N = anim === 'idle' ? 6 : anim === 'walk' ? 8 : anim === 'skill' ? 8 : 6;
    const loop = anim === 'idle' || anim === 'walk';
    const times = Array.from({ length: N }, (_, i) => (dur * i) / (loop ? N : N - 1));
    const { frames } = await renderFrames(sk, anim, times, { scale: 0.45, bg: '#f3ead8' });
    const s = strip(frames);
    writeFileSync(new URL(`./.out/spine_${key}_${anim}.png`, import.meta.url), s.encodeSync('png'));
  }
}
console.log(`done ${rows.length} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
