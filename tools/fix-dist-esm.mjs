#!/usr/bin/env node
/**
 * 将 tsc 编译输出的 dist-test 相对无后缀 import/export 自动补上 .js，
 * 使源码 assets/scripts 可无后缀原生兼容 Cocos Creator 3.8.x，同时保证 Node ESM 单测运行正常。
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist-test');

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      walk(p);
    } else if (p.endsWith('.js')) {
      const raw = readFileSync(p, 'utf8');
      const next = raw.replace(
        /(from\s+['"])(\.\.?\/[^'"]+?)(['"])/g,
        (_m, pre, spec, suf) => (spec.endsWith('.js') ? `${pre}${spec}${suf}` : `${pre}${spec}.js${suf}`),
      );
      if (next !== raw) {
        writeFileSync(p, next);
      }
    }
  }
}

walk(DIST);
