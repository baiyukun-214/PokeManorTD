#!/usr/bin/env node
// 把 docs/art_manifest.csv 导出为 TypeScript 数据：assets/scripts/view/generated/ArtManifest.ts
// view 层直接 import，拿到每个资源键的类型、交付像素尺寸、序列帧数、动画名、九宫格内缩（贴图像素 = 设计值 × 2）。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadManifest } from './generate.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '..', '..', 'assets', 'scripts', 'view', 'generated', 'ArtManifest.ts');
const rows = loadManifest();
const LOOP = /^(chain_arc|chain_node|synergy_line_|synergy_node)/;

const entries = rows.map(r => {
  const parts = [`phase: ${r.phase}`, `type: '${r.type}'`];
  if (r.type === 'spine') parts.push(`anims: [${r.animations.split('|').map(a => `'${a}'`).join(', ')}]`);
  else if (r.type === 'fnt') parts.push(`h: ${Number(r.design_h) * 2}`);
  else parts.push(`w: ${r.export_w}`, `h: ${r.export_h}`);
  if (r.type === 'sequence') parts.push(`frames: ${r.frames}`);
  if (r.entity === 'ui-9slice') parts.push(`insets: [${r.variants.split(',').map(v => Number(v) * 2).join(', ')}]`);
  if (LOOP.test(r.key.split('/').pop())) parts.push('loop: true');
  return `  '${r.key}': { ${parts.join(', ')} },`;
});

const ts = `/* eslint-disable */
// 由 tools/art/export-manifest-ts.mjs 自动生成，勿手改。来源：docs/art_manifest.csv（${rows.length} 项）。
// 用法：ART['original-xianfu/units/charmander_t1'] → { phase, type, w, h, insets, frames, anims, loop }
export type ArtType = 'png' | 'jpg' | 'spine' | 'sequence' | 'fnt';
export interface ArtEntry {
  phase: 1 | 2;
  type: ArtType;
  /** 交付像素尺寸（= 设计尺寸 × 2） */
  w?: number;
  h?: number;
  /** 序列帧帧数（文件名 <key>_NN.png，两位补零） */
  frames?: number;
  /** 序列帧是否循环 */
  loop?: boolean;
  /** Spine 动画名 */
  anims?: string[];
  /** 九宫格内缩 [L, T, R, B]，贴图像素 */
  insets?: [number, number, number, number];
}
export const ART: Readonly<Record<string, ArtEntry>> = {
${entries.join('\n')}
};
`;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, ts, 'utf8');
console.log(`已写入 ${OUT}（${rows.length} 条）`);
