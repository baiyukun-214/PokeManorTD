#!/usr/bin/env node
// 资产生成总入口：读取 docs/art_manifest.csv，按 entity 分发到各生成器，输出到 assets/resources/<key>。
//   node generate.mjs ui          UI / 图标 / BMFont / 携带物 / 天赋 / 段位
//   node generate.mjs creatures   生物静态图标
//   node generate.mjs scenes      场景分层
//   node generate.mjs fx          特效序列帧
//   node generate.mjs spine       Spine 骨骼（含建筑）
//   node generate.mjs all
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { renderUI, renderRelic, renderTalent, renderRank, makeFont } from './src/kit/items.js';
import { renderRecipe } from './src/creatures/static.js';
import { buildRecipes, ELEMENT_OF, EMBLEM } from './src/creatures/recipes.js';
import { ELEMENT, lighten } from './src/kit/color.js';
import { buildScenes } from './src/scenes.js';
import { buildFx } from './src/fx.js';
import { buildBuildings } from './src/buildings.js';
import { buildSpine } from './src/spine/build.js';
import { applyOverrides } from './apply-overrides.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, '..', '..');
export const OUT = join(ROOT, 'assets', 'resources');
import { loadManifest } from './manifest.mjs';
export { loadManifest } from './manifest.mjs';

export function savePng(canvas, key) {
  const file = join(OUT, key + '.png');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, canvas.encodeSync('png'));
  return file;
}
export function saveJpg(canvas, key, quality = 88) {
  const file = join(OUT, key + '.jpg');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, canvas.encodeSync('jpeg', quality));
  return file;
}
export function saveText(text, key, ext) {
  const file = join(OUT, key + ext);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
}

async function genUi(rows, log) {
  let n = 0;
  const relicInfo = {
    charcoal: '离火炭', 'fire-stone': '朱焰石', magnet: '引雷磁石', 'scope-lens': '锐目天镜', 'miracle-seed': '青木灵种', 'toxic-orb': '蚀毒珠',
    'mystic-water': '沧澜水滴', leftovers: '养元丹', 'lucky-egg': '福缘蛋', 'quick-claw': '疾风爪', 'focus-band': '凝神带', 'shell-bell': '回魂铃',
  };
  for (const r of rows) {
    const w = +r.design_w, h = +r.design_h || w;
    switch (r.entity) {
      case 'ui-9slice': case 'ui-fixed': savePng(renderUI(r.key, w, h), r.key); break;
      case 'relic-icon': savePng(renderRelic(r.id, w), r.key); break;
      case 'talent-card': {
        const talent = TALENTS[r.id]; if (!talent) throw new Error('no talent ' + r.id);
        savePng(renderTalent(r.id, talent.name, talent.rarity, talent.archetype, talent.desc, w, h), r.key); break;
      }
      case 'rank-emblem': savePng(renderRank(+r.id.slice(5), w), r.key); break;
      case 'art-font': {
        const { png, fnt } = makeFont(r.id, +r.design_h * 2);
        savePng(png, r.key); saveText(fnt, r.key, '.fnt'); break;
      }
      default: continue;
    }
    n++;
  }
  log(`ui: ${n} 项`);
}

const TALENTS = {
  't-haste-all': { name: '疾风神韵', rarity: 'common', desc: '全队攻击速度提升 15%' },
  't-dmg-all': { name: '聚灵强攻', rarity: 'common', desc: '全队伤害提升 18%' },
  't-crit-all': { name: '锐眼聚焦', rarity: 'common', desc: '全队暴击率提升 12%' },
  't-wall-heal': { name: '翡翠护阵', rarity: 'common', desc: '防线立即恢复 35 点耐久' },
  't-gold-rush': { name: '寻宝罗盘', rarity: 'common', desc: '立即获得 12 枚局内晶币' },
  't-fire-mastery': { name: '离火燎原', rarity: 'rare', archetype: 'fire', desc: '火系伙伴伤害 +32%' },
  't-burn-detonate': { name: '红莲爆燃', rarity: 'legend', archetype: 'fire', desc: '灼烧引爆伤害额外提升 50%' },
  't-elec-chain': { name: '九霄雷链', rarity: 'legend', archetype: 'electric', desc: '电系弹射目标额外 +2' },
  't-elec-mastery': { name: '奔雷激荡', rarity: 'rare', archetype: 'electric', desc: '电系攻速提升 24%' },
  't-grass-poison': { name: '万毒噬心', rarity: 'legend', archetype: 'grass', desc: '剧毒持续伤害翻倍' },
  't-grass-mastery': { name: '青藤缠绕', rarity: 'rare', archetype: 'grass', desc: '草毒伙伴伤害 +30%' },
  't-water-shield': { name: '碧波重盾', rarity: 'rare', archetype: 'water', desc: '水冰流派伤害 +30% 且恢复防线 25' },
};

async function genCreatures(rows, log, opts) {
  const recipes = buildRecipes();
  let n = 0;
  for (const r of rows) {
    if (!['unit-icon', 'enemy-icon', 'Boss-icon', 'trainer-portrait'].includes(r.entity)) continue;
    const id = r.id, key = r.key.split('/').pop();
    const rec = recipes[key];
    if (!rec) throw new Error(`no recipe for ${key}`);
    const w = +r.export_w, h = +r.export_h;
    const plan = r.entity === 'trainer-portrait' ? 'portrait' : 'icon';
    const el = ELEMENT_OF[id] ?? 'grass';
    const c = renderRecipe(rec, w, h, {
      pad: plan === 'portrait' ? 0.12 : 0.03, shadow: plan !== 'portrait', align: plan === 'portrait' ? 'center' : 'bottom',
      emblem: plan === 'portrait' ? null : EMBLEM[el], emblemColor: lighten(ELEMENT[el], 0.15),
    });
    savePng(c, r.key); n++;
  }
  log(`creatures: ${n} 项`);
}

async function main() {
  const what = process.argv[2] ?? 'all';
  const log = s => console.log('  ' + s);
  const rows = loadManifest();
  const want = k => what === 'all' || what === k;
  const t0 = Date.now();
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  if (want('ui')) await genUi(rows, log);
  if (want('creatures')) await genCreatures(rows, log, {});
  if (want('scenes')) await buildScenes({ rows, savePng, saveJpg, log });
  if (want('fx')) await buildFx({ rows, savePng, log });
  if (want('buildings')) await buildBuildings({ rows, savePng, log });
  if (want('spine')) await buildSpine({ rows, savePng, saveText, log, OUT });
  if (want('ui') || want('creatures') || want('scenes') || want('buildings') || want('spine')) {
    await applyOverrides({ outDir: OUT, log });
  }
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s → ${OUT}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(e => { console.error(e.stack || e); process.exit(1); });
}
