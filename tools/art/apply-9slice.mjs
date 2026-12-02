#!/usr/bin/env node
/**
 * Cocos 导入后运行：按清单写入九宫格边距，并关闭所有非字体 SpriteFrame 的自动裁边。
 * 仅修改 subMetas 的 userData；保留资源与全部子资源 UUID。
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadManifest, MANIFEST, ROOT } from './manifest.mjs';

export function applyNineSlice({ outDir = join(ROOT, 'assets', 'resources'), manifestFile = MANIFEST, log = console.log } = {}) {
  const sliced = new Map(loadManifest(manifestFile).filter(row => row.entity === 'ui-9slice').map(row => [row.key, row]));
  let borders = 0, trimmed = 0, updated = 0;
  function visitDirectory(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = join(directory, entry.name);
      if (entry.isDirectory()) { visitDirectory(file); continue; }
      if (!entry.name.endsWith('.meta')) continue;
      const key = relative(outDir, file).replaceAll('\\', '/').replace(/\.[^.]+\.meta$/, '');
      if (key.startsWith('common/font/')) continue;
      const original = readFileSync(file, 'utf8');
      const meta = JSON.parse(original);
      const row = sliced.get(key);
      let changed = false;
      function updateSubMetas(parent) {
        if (parent.importer === 'sprite-frame') {
          const userData = parent.userData ?? (parent.userData = {});
          if (userData.trimType !== 'none') { userData.trimType = 'none'; trimmed++; changed = true; }
          if (row) {
            const values = row.variants.split(',').map(value => Number(value) * 2);
            if (values.length !== 4 || values.some(value => !Number.isFinite(value) || value < 0)) throw new Error(`无效九宫格边距: ${key}`);
            for (const [i, property] of ['borderLeft', 'borderTop', 'borderRight', 'borderBottom'].entries()) {
              if (userData[property] !== values[i]) { userData[property] = values[i]; changed = true; }
            }
            borders++;
          }
        }
        for (const child of Object.values(parent.subMetas ?? {})) updateSubMetas(child);
      }
      updateSubMetas(meta);
      if (changed) { writeFileSync(file, JSON.stringify(meta, null, 2)); updated++; }
    }
  }
  if (existsSync(outDir)) visitDirectory(outDir);
  const missing = [...sliced.keys()].filter(key => !existsSync(join(outDir, `${key}.png.meta`))).length;
  log(`九宫格已核对 ${borders} 个，修正 trimType ${trimmed} 个，更新 ${updated} 个 .meta${missing ? `；${missing} 个缺少 .meta（请先用 Cocos Creator 打开工程）` : ''}`);
  return { borders, trimmed, updated, missing };
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  try { applyNineSlice(); } catch (error) { console.error(error); process.exit(1); }
}
