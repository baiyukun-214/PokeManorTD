// Spine 批量生成：清单中 entity ∈ unit-spine / enemy-spine / Boss-spine / trainer-spine（建筑由 buildings.js 处理）。
import { buildRecipes, ELEMENT_OF } from '../creatures/recipes.js';
import { buildSkeleton } from './rig.js';
import { validate } from './validate.js';
import { buildBuildingSkeleton } from './buildings.js';

const WALK_TIME = { bat_shadow: 0.5, imp_ember: 0.55, slime_leaf: 0.6, golem_rock: 0.85, boss_viper: 0.9, boss_drake: 1.0 };

export async function buildSpine({ rows, savePng, saveText, log, OUT, only = null }) {
  const recipes = buildRecipes();
  let n = 0, bad = 0;
  const report = [];
  for (const r of rows) {
    if (r.entity === 'building-spine') {
      const key = r.key.split('/').pop();
      const sk = buildBuildingSkeleton(r.id, key);
      const jsonText = JSON.stringify(sk.json);
      const v = validate(jsonText, sk.atlasText, { animations: ['idle', 'work', 'upgrade'], skins: ['lv1', 'lv2', 'lv3'] });
      report.push({ key, ok: v.ok, errors: v.errors, info: v.info });
      if (!v.ok) { bad++; console.error(`  ✗ ${key}: ${v.errors.join(' | ')}`); }
      saveText(jsonText, r.key, '.json'); saveText(sk.atlasText, r.key, '.atlas');
      sk.pages.forEach((pg, i) => savePng(pg.canvas, i === 0 ? r.key : `${r.key}${i + 1}`));
      n++; continue;
    }
    if (!/^(unit|enemy|Boss|trainer)-spine$/.test(r.entity)) continue;
    const key = r.key.split('/').pop();
    if (only && !only.includes(key)) continue;
    const rec = recipes[key];
    if (!rec) throw new Error('no recipe for ' + key);
    const isBoss = r.entity === 'Boss-spine', isEnemy = r.entity === 'enemy-spine';
    const height = isBoss ? 520 : isEnemy ? 320 : 400;
    const sk = buildSkeleton(rec, {
      key, height, element: ELEMENT_OF[r.id] ?? 'grass', anims: r.animations.split('|'), boss: isBoss,
      walkTime: WALK_TIME[r.id],
    });
    const jsonText = JSON.stringify(sk.json), atlasText = sk.atlasText;
    const v = validate(jsonText, atlasText, { animations: r.animations.split('|'), height: sk.widthLimited ? null : height });
    report.push({ key, ok: v.ok, errors: v.errors, info: v.info });
    if (!v.ok) { bad++; console.error(`  ✗ ${key}: ${v.errors.join(' | ')}`); }
    saveText(jsonText, r.key, '.json'); saveText(atlasText, r.key, '.atlas'); savePng(sk.png, r.key);
    n++;
  }
  log(`spine: ${n} 套（运行时校验失败 ${bad}）`);
  return report;
}
