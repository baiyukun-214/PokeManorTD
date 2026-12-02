#!/usr/bin/env node
/**
 * 美术资源清单生成 / 交付验收工具（配套 docs/ART_BRIEF.md《美术外包需求书》）
 *
 *   node tools/art-manifest.mjs                            # 生成 docs/art_manifest.csv（需先 npm run build）
 *   node tools/art-manifest.mjs --skin proto-pokemon       # 按指定皮肤生成（键空间相同，仅显示名不同）
 *   node tools/art-manifest.mjs --check <交付根目录>        # 按清单验收：命名 / 尺寸 / Spine 动画名
 *   node tools/art-manifest.mjs --check <dir> --phase 1    # 只验收一期
 *   node tools/art-manifest.mjs --check <dir> --json       # 机器可读结果
 *
 * 两种运行模式：
 *   生成模式  —— 从 dist-test（catalog.ts / SkinRegistry.ts 的编译产物）读取 defId、阶数、占格与显示名，
 *               并断言清单键与 SkinRegistry 解析出的 iconKey / spineKey 逐字相等。仅甲方在仓库内使用。
 *   验收模式  —— 只读取 docs/art_manifest.csv，不依赖游戏源码；乙方可仅凭
 *               `tools/art-manifest.mjs` + `docs/art_manifest.csv` 两个文件自检。
 *
 * 尺寸约定：design = 750×1334 竖屏基准下的逻辑像素；export = 交付 PNG 的真实像素（恒为 design × 2）。
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKINS = ['proto-pokemon', 'original-xianfu'];
const DEFAULT_SKIN = 'original-xianfu';

/** 一期采购范围（与 ART_BRIEF.md §7 一致） */
const PHASE1_UNITS = ['charmander', 'pikachu', 'bulbasaur', 'squirtle'];
const PHASE1_ENEMIES = ['slime_leaf', 'bat_shadow', 'golem_rock', 'imp_ember', 'boss_viper'];

/** 背包格规格（750 基准）：格 80px、缝 6px、图标内缩 4px */
const CELL = 80;
const GAP = 6;
const INSET = 4;
const EXPORT_SCALE = 2;

const UNIT_ANIMS = ['idle', 'attack', 'hit', 'skill'];
const ENEMY_EXTRA_ANIMS = ['walk'];
const TRAINER_EXTRA_ANIMS = ['throw'];
const BUILDING_ANIMS = ['idle', 'work', 'upgrade'];
const BUILDING_SKINS = ['lv1', 'lv2', 'lv3'];

/**
 * 断言清单键与 SkinRegistry.ts 的解析结果逐字相等——
 * 这是不在手抄一份显示名表的前提下，仍能保证"清单 = 代码"的唯一手段。
 */
function assertKeyMatch(expected, actual, label) {
  if (expected !== actual) {
    throw new Error(`[art-manifest] 键不一致 ${label}：清单 ${expected} ≠ 代码 ${actual}（请先 npm run build）`);
  }
}

const ELEMENT_LABEL = {
  fire: '火', water: '水', grass: '草', electric: '电', poison: '毒', ice: '冰', steel: '钢', flying: '飞行',
  rock: '岩石', ground: '地面', dragon: '龙', dark: '恶', fairy: '妖精', bug: '虫', fighting: '格斗',
  psychic: '超能', ghost: '幽灵', normal: '一般',
};

// ───────────────────────────── 清单构建 ─────────────────────────────

function shapeLabel(shape) {
  const cols = Math.max(...shape.map(o => o.dx)) + 1;
  const rows = Math.max(...shape.map(o => o.dy)) + 1;
  return `${cols}x${rows}`;
}

/** 背包图标设计尺寸 = 占格外框 − 四周内缩 */
function footprintSize(shape) {
  const cols = Math.max(...shape.map(o => o.dx)) + 1;
  const rows = Math.max(...shape.map(o => o.dy)) + 1;
  const w = cols * CELL + (cols - 1) * GAP - INSET * 2;
  const h = rows * CELL + (rows - 1) * GAP - INSET * 2;
  return [w, h];
}

function push(rows, entry) {
  rows.push({
    skin: '', id: '', entity: '', display: '', shape: '', frames: '', variants: '',
    animations: '', spine_skins: '', note: '',
    ...entry,
    export_w: entry.export_w ?? (entry.design_w ? entry.design_w * EXPORT_SCALE : ''),
    export_h: entry.export_h ?? (entry.design_h ? entry.design_h * EXPORT_SCALE : ''),
  });
}

async function buildManifest(skin) {
  // 动态加载：验收模式不依赖游戏源码，乙方无需拿到 dist-test
  const [{ BUILDING_DEFS, ENEMY_DEFS, RELIC_DEFS, TALENT_DEFS, UNIT_DEFS }, { resolveBuildingDisplay, resolveUnitDisplay, resolveRelicDisplay }] =
    await Promise.all([import('../dist-test/core/catalog.js'), import('../dist-test/core/SkinRegistry.js')]);

  const rows = [];
  const label = (def) => def.types.map(t => ELEMENT_LABEL[t]).join('/');

  // ── 精灵：12 链 × 3 阶（图标 + Spine）
  for (const def of Object.values(UNIT_DEFS)) {
    const phase = PHASE1_UNITS.includes(def.id) ? 1 : 2;
    for (const spec of def.tiers) {
      const t = spec.tier;
      const meta = resolveUnitDisplay(def.id, t, skin);
      const iconKey = `${skin}/units/${def.id}_t${t}`;
      const spineKey = `${skin}/spine/${def.id}_t${t}`;
      assertKeyMatch(iconKey, meta.iconKey, `${def.id} t${t} icon`);
      assertKeyMatch(spineKey, meta.spineKey, `${def.id} t${t} spine`);
      const [w, h] = footprintSize(spec.shape);
      push(rows, {
        phase, type: 'png', key: iconKey, skin, id: def.id, entity: 'unit-icon',
        display: meta.name, design_w: w, design_h: h, shape: shapeLabel(spec.shape),
        variants: '1', note: `背包/商店静态图标，画布比例须匹配占格 ${shapeLabel(spec.shape)}；${label(def)}`,
      });
      push(rows, {
        phase, type: 'spine', key: spineKey, skin, id: def.id, entity: 'unit-spine',
        display: meta.name, shape: shapeLabel(spec.shape), variants: '1',
        animations: UNIT_ANIMS.join('|'),
        note: `作画基准高 400px；attack ≤0.45s 且含 fire 事件；弹道元素 ${ELEMENT_LABEL[def.types[0]]}`,
      });
    }
  }

  // ── 敌怪 / Boss：仅 t1（EnemyInstance 无阶数字段）
  for (const def of Object.values(ENEMY_DEFS)) {
    const phase = PHASE1_ENEMIES.includes(def.id) ? 1 : 2;
    const meta = resolveUnitDisplay(def.id, 1, skin);
    const iconKey = `${skin}/units/${def.id}_t1`;
    const spineKey = `${skin}/spine/${def.id}_t1`;
    assertKeyMatch(iconKey, meta.iconKey, `${def.id} icon`);
    assertKeyMatch(spineKey, meta.spineKey, `${def.id} spine`);
    const isBoss = !!def.isBoss;
    const kind = isBoss ? 'Boss' : 'enemy';
    push(rows, {
      phase, type: 'png', key: iconKey, skin, id: def.id, entity: `${kind}-icon`,
      display: meta.name, design_w: CELL - INSET * 2, design_h: CELL - INSET * 2, shape: '1x1', variants: '1',
      note: `图鉴/波次预告用图标；${label(def)}`,
    });
    push(rows, {
      phase, type: 'spine', key: spineKey, skin, id: def.id, entity: `${kind}-spine`,
      display: meta.name, variants: '1',
      animations: [...UNIT_ANIMS, ...ENEMY_EXTRA_ANIMS].join('|'),
      note: isBoss
        ? `作画基准高 520px；图集 ≤2048×2048；skill = Boss 大招；${label(def)}`
        : `作画基准高 320px；walk 循环 ${def.speed >= 12 ? '≈0.5s' : '≈0.9s'}（速度 ${def.speed}）；${label(def)}`,
    });
  }

  // ── 携带物：12 件，全部 1×1
  for (const def of Object.values(RELIC_DEFS)) {
    const meta = resolveRelicDisplay(def.id, skin);
    const key = `${skin}/relics/${def.id}`;
    assertKeyMatch(key, meta.iconKey, `${def.id} relic icon`);
    push(rows, {
      phase: 1, type: 'png', key, skin, id: def.id, entity: 'relic-icon',
      display: meta.name, design_w: CELL - INSET * 2, design_h: CELL - INSET * 2,
      shape: '1x1', variants: '1',
      note: `${def.targetType ? ELEMENT_LABEL[def.targetType] + '系加成' : '全队加成'} · 费用 ${def.cost}`,
    });
  }

  // ── 建筑：6 座 × 3 阶 PNG + 每座 1 套 Spine（含 3 个皮肤）
  for (const def of Object.values(BUILDING_DEFS)) {
    const names = [];
    for (let lv = 1; lv <= def.maxLevel; lv++) {
      const meta = resolveBuildingDisplay(def.id, lv, skin);
      const iconKey = `${skin}/buildings/${def.id}_lv${lv}`;
      assertKeyMatch(iconKey, meta.iconKey, `${def.id} lv${lv} icon`);
      assertKeyMatch(`${skin}/buildings/spine_${def.id}`, meta.spineKey, `${def.id} spine`);
      names.push(meta.name);
      push(rows, {
        phase: 2, type: 'png', key: iconKey, skin, id: def.id, entity: 'building-icon',
        display: meta.name, design_w: 400, design_h: 400, variants: '1',
        note: `庄园场景静态外观（锚点底边中央 0.5/0.1）；亲和 ${def.affinityTypes.map(t => ELEMENT_LABEL[t]).join('/')}`,
      });
    }
    push(rows, {
      phase: 2, type: 'spine', key: `${skin}/buildings/spine_${def.id}`, skin, id: def.id, entity: 'building-spine',
      display: names.join(' → '), variants: '1',
      animations: BUILDING_ANIMS.join('|'), spine_skins: BUILDING_SKINS.join('|'),
      note: '同一骨架内以 lv1/lv2/lv3 三个皮肤切换三阶外观；idle/work 循环，upgrade 单次',
    });
  }

  // ── 训练家：立绘 + Spine（代码中暂无 def，键沿用 units/spine 命名空间以便零改动接入）
  push(rows, {
    phase: 1, type: 'png', key: `${skin}/units/trainer_t1`, skin, id: 'trainer', entity: 'trainer-portrait',
    display: skin === 'original-xianfu' ? '庄园主人（修士）' : '训练家', design_w: 192, design_h: 192, variants: '1',
    note: 'UI 头像/立绘（圆形头像框内使用）',
  });
  push(rows, {
    phase: 1, type: 'spine', key: `${skin}/spine/trainer_t1`, skin, id: 'trainer', entity: 'trainer-spine',
    display: skin === 'original-xianfu' ? '庄园主人（修士）' : '训练家', variants: '1',
    animations: [...UNIT_ANIMS, ...TRAINER_EXTRA_ANIMS].join('|'),
    note: '作画基准高 400px；attack = 举杖施法，skill = 欢呼（波次突破），throw = 掷精灵球（Boss 捕获）',
  });

  // ── 段位徽章：5 阶（皮肤相关）
  for (let r = 1; r <= 5; r++) {
    push(rows, {
      phase: 2, type: 'png', key: `${skin}/ranks/rank_${r}`, skin, id: `rank_${r}`, entity: 'rank-emblem',
      display: `段位 ${r}`, design_w: 96, design_h: 96, variants: '1', note: '段位/境界徽章，HUD 与渡劫面板共用',
    });
  }

  // ── 天赋卡面：12 张（皮肤无关，代码中天赋名两套皮肤通用）
  for (const t of TALENT_DEFS) {
    push(rows, {
      phase: 1, type: 'png', key: `common/talents/${t.id}`, skin: 'common', id: t.id, entity: 'talent-card',
      display: t.name, design_w: 200, design_h: 280, variants: '1',
      note: `${t.rarity} · ${t.description}${t.targetArchetype ? ` · ${ELEMENT_LABEL[t.targetArchetype]}系` : ''}`,
    });
  }

  // ── 通用 UI：九宫格（可拉伸）与固定件
  const ui9 = (key, dw, dh, insets, variants, display, phase, note) => {
    for (const v of variants) {
      push(rows, {
        phase, type: 'png', key: `${key}${v.suffix}`, skin: 'common', id: key.split('/').pop() + v.suffix,
        entity: 'ui-9slice', display: `${display}${v.label}`, design_w: dw, design_h: dh,
        variants: insets.join(','), note: note || '',
      });
    }
  };
  const uiFixed = (key, dw, dh, variants, display, phase, note) => {
    for (const v of variants) {
      push(rows, {
        phase, type: 'png', key: `${key}${v.suffix}`, skin: 'common', id: key.split('/').pop() + v.suffix,
        entity: 'ui-fixed', display: `${display}${v.label}`, design_w: dw, design_h: dh, note: note || '',
      });
    }
  };
  const N = { suffix: '', label: '' };
  const NPD = [
    { suffix: '_n', label: '·常态' }, { suffix: '_p', label: '·按下' }, { suffix: '_d', label: '·禁用' },
  ];
  const SEL2 = [{ suffix: '_n', label: '·常态' }, { suffix: '_selected', label: '·选中' }];

  ui9('common/ui/panel_window', 600, 800, [48, 48, 48, 48], [N], '通用窗口底板', 1);
  ui9('common/ui/panel_drawer', 750, 900, [40, 40, 40, 0], [N], '底部抽屉底板', 1, '底边贴屏幕，无全屏黑幕');
  ui9('common/ui/panel_tooltip', 320, 120, [24, 24, 24, 48], [N], '提示气泡', 1, '尾巴在底边中央，底内缩需 ≥ 尾巴高');
  ui9('common/ui/panel_mask', 400, 400, [16, 16, 16, 16], [N], '局部压暗底', 1, '半透明黑 55%，仅用于局部聚焦');
  ui9('common/ui/panel_talent', 750, 420, [40, 40, 40, 40], [N], '三选一底板', 1);
  ui9('common/ui/panel_building', 520, 360, [36, 36, 36, 36], [N], '建筑信息卡', 2);
  ui9('common/ui/panel_pet_card', 160, 200, [20, 20, 20, 20], [N], '宠物卡底', 2);

  ui9('common/ui/btn_primary', 300, 96, [48, 32, 48, 32], NPD, '主按钮', 1);
  ui9('common/ui/btn_secondary', 300, 96, [48, 32, 48, 32], NPD, '次按钮', 1);
  ui9('common/ui/btn_ad', 360, 96, [110, 32, 48, 32], NPD, '广告按钮', 1, '左侧 96px 为视频图标区，文字区居右');
  ui9('common/ui/btn_icon', 80, 80, [24, 24, 24, 24], NPD, '圆形图标按钮底', 1);
  ui9('common/ui/btn_buy', 160, 72, [36, 24, 36, 24], NPD, '购买/升级小按钮', 2);

  ui9('common/ui/bar_bg', 400, 24, [12, 12, 12, 12], [N], '通用进度条底', 1);
  ui9('common/ui/bar_fill', 400, 24, [12, 12, 12, 12], [N], '通用进度条填充（白，程序染色）', 1);
  ui9('common/ui/bar_wave_bg', 420, 32, [16, 16, 16, 16], [N], '波次进度条底', 1);
  ui9('common/ui/bar_wave_fill', 420, 32, [16, 16, 16, 16], [N], '波次进度条填充', 1);
  ui9('common/ui/bar_hp_bg', 120, 16, [8, 8, 8, 8], [N], '敌方血条底', 1);
  ui9('common/ui/bar_hp_fill', 120, 16, [8, 8, 8, 8], [N], '敌方血条填充（白，程序染色）', 1);
  ui9('common/ui/bar_boss_bg', 600, 36, [18, 18, 18, 18], [N], 'Boss 血条底', 1);
  ui9('common/ui/bar_boss_fill', 600, 36, [18, 18, 18, 18], [N], 'Boss 血条填充', 1);
  ui9('common/ui/bar_wall_bg', 500, 40, [20, 20, 20, 20], [N], '防线耐久条底', 1);
  ui9('common/ui/bar_wall_fill', 500, 40, [20, 20, 20, 20], [N], '防线耐久条填充', 1);

  ui9('common/ui/bag_cell', 80, 80, [12, 12, 12, 12], [
    { suffix: '_normal', label: '·常态' }, { suffix: '_locked', label: '·未解锁' },
    { suffix: '_highlight', label: '·可放置高亮' }, { suffix: '_selected', label: '·选中' },
  ], '背包格底', 1);
  ui9('common/ui/bag_footprint', 80, 80, [12, 12, 12, 12], [
    { suffix: '_ok', label: '·合法' }, { suffix: '_deny', label: '·非法' },
  ], '占格轮廓高亮', 1, '拖拽时按 1×2 / 2×1 / 2×2 九宫格拉伸');
  uiFixed('common/ui/bag_tray', 640, 460, [N], '能量背包盘（容纳 7×5）', 1);
  ui9('common/ui/shop_slot', 224, 136, [20, 20, 20, 20], [N], '商店空槽底', 1);
  ui9('common/ui/shop_card', 224, 136, [20, 20, 20, 20], [
    { suffix: '_n', label: '·常态' }, { suffix: '_p', label: '·按下' }, { suffix: '_sold', label: '·已售' },
  ], '商店卡牌底', 1);
  ui9('common/ui/capsule_res', 180, 56, [28, 20, 28, 20], [N], '资源胶囊', 1, '左侧 56px 为图标槽');
  ui9('common/ui/capsule_cost', 120, 44, [22, 16, 22, 16], [
    { suffix: '_ok', label: '·买得起' }, { suffix: '_deny', label: '·不足' },
  ], '消耗胶囊', 1);
  uiFixed('common/ui/tag_tier', 44, 44, [
    { suffix: '_1', label: ' I' }, { suffix: '_2', label: ' II' }, { suffix: '_3', label: ' III' },
  ], '阶数角标', 1);
  uiFixed('common/ui/tag_lock', 40, 40, [N], '未解锁锁标', 1);

  ui9('common/ui/frame_talent_common', 210, 300, [24, 24, 24, 24], SEL2, '天赋卡框·普通', 1);
  ui9('common/ui/frame_talent_rare', 210, 300, [24, 24, 24, 24], SEL2, '天赋卡框·稀有', 1);
  ui9('common/ui/frame_talent_legend', 210, 300, [24, 24, 24, 24], SEL2, '天赋卡框·传说', 1);

  uiFixed('common/ui/hud_bar', 750, 108, [N], '顶部 HUD 背板', 1);
  ui9('common/ui/hud_plaque', 300, 80, [120, 24, 120, 24], [N], '关卡牌（木纹金边）', 1);
  uiFixed('common/ui/hud_speed', 80, 72, [
    { suffix: '_x1', label: ' ×1' }, { suffix: '_x2', label: ' ×2' },
  ], '倍速牌', 1);
  uiFixed('common/ui/wave_node', 32, 32, [
    { suffix: '_done', label: '·已过' }, { suffix: '_current', label: '·当前' }, { suffix: '_lock', label: '·未到' },
  ], '波次节点·普通', 1);
  uiFixed('common/ui/wave_node_boss', 48, 48, [
    { suffix: '_done', label: '·已过' }, { suffix: '_current', label: '·当前' }, { suffix: '_lock', label: '·未到' },
  ], '波次节点·Boss', 1, 'Q 版鬼脸/面具，禁用写实骷髅');
  ui9('common/ui/tab_item', 160, 72, [24, 20, 24, 20], SEL2, '页签', 1);
  ui9('common/ui/title_bar', 420, 88, [120, 30, 120, 30], [N], '标题条', 1);
  ui9('common/ui/divider', 600, 8, [200, 4, 200, 4], [N], '分割线', 1);
  ui9('common/ui/toast_bg', 480, 80, [32, 24, 32, 24], [N], '轻提示底', 1);
  ui9('common/ui/bubble_speech', 200, 120, [24, 24, 24, 40], [N], '头顶气泡', 2);
  ui9('common/ui/banner_wave', 500, 120, [120, 40, 120, 40], [N], '波次横幅底', 1);
  uiFixed('common/ui/boss_warning', 750, 160, [N], 'Boss 来袭警示条', 1);
  ui9('common/ui/pet_slot', 96, 96, [14, 14, 14, 14], SEL2, '宠物格', 2);
  ui9('common/ui/job_slot', 120, 120, [18, 18, 18, 18], [N], '任务队列槽', 2);
  uiFixed('common/ui/checkbox', 48, 48, [
    { suffix: '_on', label: '·开' }, { suffix: '_off', label: '·关' },
  ], '复选框', 1);

  // 图标：9 个功能图标 + 资源 + 精灵球 + 属性徽章 + 杂项
  const ICONS_P1 = [
    ['icon_settings', '设置'], ['icon_speed', '倍速'], ['icon_refresh', '刷新'], ['icon_close', '关闭'],
    ['icon_back', '返回'], ['icon_ad_video', '广告视频'], ['icon_pause', '暂停'], ['icon_bag', '背包/商店'],
    ['icon_home', '庄园/首页'], ['icon_gold', '晶币'], ['icon_berries', '树果'], ['icon_stone', '晶石'],
    ['icon_ball_normal', '精灵球'], ['icon_ball_great', '超级球'], ['icon_ball_ultra', '高级球'],
    ['icon_capture', '捕获'], ['icon_evolve_arrow', '进化箭头'], ['icon_info', '说明'],
  ];
  for (const [k, label] of ICONS_P1) uiFixed(`common/ui/${k}`, 64, 64, [N], `图标·${label}`, 1, k === 'icon_evolve_arrow' ? '' : '功能图标统一 64×64，透明底');
  const TYPES_P1 = ['fire', 'water', 'grass', 'electric', 'poison', 'ice', 'steel', 'flying', 'rock', 'ground', 'dragon', 'dark'];
  const TYPES_P2 = ['fairy', 'bug', 'fighting', 'psychic', 'ghost', 'normal'];
  for (const t of TYPES_P1) uiFixed(`common/ui/type_${t}`, 48, 48, [N], `属性徽章·${ELEMENT_LABEL[t]}`, 1, '主色见 ART_BRIEF §3.4 属性色板');
  for (const t of TYPES_P2) uiFixed(`common/ui/type_${t}`, 48, 48, [N], `属性徽章·${ELEMENT_LABEL[t]}`, 2, '建筑亲和用');
  for (const [k, label] of [['icon_speedup', '加速沙漏'], ['icon_affinity', '亲和星标'], ['icon_assign', '派遣']]) {
    uiFixed(`common/ui/${k}`, 64, 64, [N], `图标·${label}`, 2);
  }

  // 艺术数字：BMFont（.fnt + .png）
  for (const [k, label, dh] of [
    ['num_white', '普通伤害·白', 48], ['num_crit', '暴击·黄（大号）', 64], ['num_gold', '资源·金', 48],
    ['num_heal', '治疗·绿', 48], ['num_red', '防线受损·红', 48],
  ]) {
    push(rows, {
      phase: 1, type: 'fnt', key: `common/font/${k}`, skin: 'common', id: k, entity: 'art-font',
      display: `艺术数字·${label}`, design_h: dh, variants: '16', frames: '',
      note: '字形集 0-9 + - × . % K M（16 个）；交付 .fnt + .png 图集；图集字高 = design_h × 2',
    });
  }

  // ── 场景（皮肤无关）
  const scene = (key, dw, dh, phase, display, note, type = 'png') => push(rows, {
    phase, type, key, skin: 'common', id: key.split('/').pop(), entity: 'scene', display,
    design_w: dw, design_h: dh, variants: '1', note,
  });
  scene('common/scenes/td_stage_1_bg', 750, 1334, 1, '秘境 1·翡翠山门试炼 — 远景+中景（不透明）', 'JPG 质量 ≥ 85', 'jpg');
  scene('common/scenes/td_stage_1_ground', 750, 560, 1, '秘境 1 — 路面与舞台地面（带透明）', '对应舞台区 y=107~667，预留低对比可行走带');
  scene('common/scenes/td_stage_1_bagzone', 750, 667, 1, '秘境 1 — 背包构筑区底纹（不透明）', 'JPG；对应 y=667~1334', 'jpg');
  scene('common/scenes/td_stage_1_wall', 750, 240, 1, '秘境 1 — 防线（城墙/法阵）', '带透明；训练家与出战精灵站位处');
  scene('common/scenes/td_stage_1_fg', 750, 420, 1, '秘境 1 — 前景遮挡带（可选）', '带透明；仅舞台区顶部与两侧，不得遮挡路面中心');
  scene('common/scenes/td_stage_2_bg', 750, 1334, 2, '秘境 2·雷鸣海岸秘境 — 远景+中景', 'JPG', 'jpg');
  scene('common/scenes/td_stage_2_ground', 750, 560, 2, '秘境 2 — 路面与舞台地面', '带透明');
  scene('common/scenes/td_stage_2_bagzone', 750, 667, 2, '秘境 2 — 背包构筑区底纹', 'JPG', 'jpg');
  scene('common/scenes/td_stage_2_wall', 750, 240, 2, '秘境 2 — 防线', '带透明');
  scene('common/scenes/manor_bg', 750, 1334, 2, '庄园主场景 — 天空/远山（不透明）', 'JPG', 'jpg');
  scene('common/scenes/manor_ground', 750, 1334, 2, '庄园主场景 — 地面（含 6 个建筑地基位）', '带透明；地基位坐标见 ART_BRIEF §5.4');
  scene('common/scenes/manor_fg', 750, 400, 2, '庄园主场景 — 前景带', '带透明');
  for (let i = 1; i <= 8; i++) {
    scene(`common/scenes/manor_deco_${String(i).padStart(2, '0')}`, 160, 160, 2, `庄园装饰小件 ${i}/8`, '带透明；栅栏/石灯/花丛/木牌等');
  }

  // ── 特效：序列帧（key 为序列基名，帧文件为 key_NN.png）
  const seq = (key, dw, dh, frames, phase, display, note = '') => push(rows, {
    phase, type: 'sequence', key, skin: 'common', id: key.split('/').pop(), entity: 'fx-sequence',
    display, design_w: dw, design_h: dh, frames: String(frames), variants: '1', note,
  });
  const stat = (key, dw, dh, phase, display, note = '') => push(rows, {
    phase, type: 'png', key, skin: 'common', id: key.split('/').pop(), entity: 'fx-static',
    display, design_w: dw, design_h: dh, variants: '1', note,
  });
  for (const el of ['fire', 'electric', 'grass', 'water']) {
    seq(`common/fx/proj_${el}`, 64, 64, 4, 1, `弹体·${ELEMENT_LABEL[el]}`, '朝向：自下而上（可程序旋转）');
    seq(`common/fx/muzzle_${el}`, 128, 128, 4, 1, `施法闪光·${ELEMENT_LABEL[el]}`);
    seq(`common/fx/impact_${el}`, 128, 128, 6, 1, `命中爆点·${ELEMENT_LABEL[el]}`);
  }
  for (const el of ['poison', 'ice']) {
    seq(`common/fx/proj_${el}`, 64, 64, 4, 2, `弹体·${ELEMENT_LABEL[el]}`, 'ekans=毒 / spheal=冰：types[0] 决定弹道元素');
    seq(`common/fx/muzzle_${el}`, 128, 128, 4, 2, `施法闪光·${ELEMENT_LABEL[el]}`);
    seq(`common/fx/impact_${el}`, 128, 128, 6, 2, `命中爆点·${ELEMENT_LABEL[el]}`);
  }
  seq('common/fx/chain_arc', 256, 64, 4, 1, '雷电链（紫金，横向可平铺）', 'ViewBridge.playChainArc：紫/金电弧');
  seq('common/fx/chain_node', 64, 64, 4, 1, '电光节点');
  seq('common/fx/skill_fire_lotus', 384, 384, 10, 1, '烈焰莲花（灼烧引爆）', '对应 burn_detonate');
  seq('common/fx/skill_thunder_chain', 320, 320, 8, 1, '九霄雷链（电系技能）');
  seq('common/fx/skill_poison_mist', 320, 320, 8, 1, '万毒噬心（草毒技能）');
  seq('common/fx/skill_water_shield', 256, 320, 8, 1, '碧波重盾（水系技能）', '对应 wall_heal');
  seq('common/fx/heal_aura', 256, 256, 6, 1, '回复光环', '对应 wall_heal');
  seq('common/fx/crit_star', 192, 192, 6, 1, '暴击星芒');
  seq('common/fx/hit_spark', 96, 96, 4, 1, '普通命中小火花（白，程序染色）');
  seq('common/fx/defeat_poof', 128, 128, 6, 1, '击破烟消', '对应 enemy_defeated');
  seq('common/fx/coin_fly', 48, 48, 6, 1, '金币飞行动画', '击杀后飞向 HUD 晶币胶囊');
  seq('common/fx/thunder_revive', 750, 560, 12, 1, '天雷复活（全屏舞台）', '对应 thunder_revive 广告点');
  seq('common/fx/flash_white', 750, 1334, 1, 1, '屏幕闪白');
  seq('common/fx/merge_evolve', 256, 256, 10, 1, '金色进化光环', '对应 playMergeEvolve');
  seq('common/fx/evolve_column', 200, 500, 8, 1, '进化光柱');
  for (const el of ['fire', 'electric', 'grass', 'water']) {
    seq(`common/fx/synergy_line_${el}`, 64, 24, 4, 1, `共鸣流光·${ELEMENT_LABEL[el]}`, '横向可平铺；对应 syncSynergyLines');
  }
  seq('common/fx/synergy_node', 32, 32, 4, 1, '共鸣端点光点');
  seq('common/fx/capture_beam', 320, 320, 8, 1, '捕获光束', '对应 boss_capture');
  seq('common/fx/capture_star', 256, 256, 8, 1, '捕获成功星芒');
  seq('common/fx/capture_break', 256, 256, 6, 1, '捕获失败破裂');
  seq('common/fx/wall_dust', 192, 128, 5, 1, '防线受击尘土', '对应 wall_hit');
  stat('common/fx/wall_crack', 750, 240, 1, '防线裂纹叠层（黑，半透明）');
  for (const [k, label] of [['burn', '灼烧'], ['poison', '剧毒'], ['slow', '冰缓'], ['shock', '麻痹']]) {
    stat(`common/fx/status_${k}`, 48, 48, 1, `状态图标·${label}`, '悬于敌怪头顶，程序做浮动');
  }
  stat('common/fx/summon_circle', 240, 240, 1, '出战法阵底（白，程序染色）');
  seq('common/fx/build_upgrade', 320, 480, 10, 2, '建筑升级光柱');
  seq('common/fx/harvest_bubble', 96, 96, 6, 2, '收获气泡');
  for (const [k, label] of [['work_hammer', '打工·锤子'], ['work_sweat', '打工·汗水'], ['work_zzz', '打工·瞌睡']]) {
    stat(`common/fx/${k}`, 64, 64, 2, `打工气泡·${label}`);
  }
  seq('common/fx/rank_breakthrough', 750, 1334, 16, 2, '渡劫突破（全屏）');
  seq('common/fx/gacha_pull', 750, 1334, 12, 2, '祈愿十连（全屏）');
  seq('common/fx/stage_clear', 750, 400, 10, 2, '关卡凯旋横幅特效');
  seq('common/fx/pet_levelup', 192, 192, 8, 2, '精灵升级光效');

  for (const r of rows) if (r.skin === '') r.skin = skin;
  return rows;
}

// ───────────────────────────── CSV ─────────────────────────────

const CSV_COLUMNS = [
  'phase', 'type', 'key', 'skin', 'id', 'entity', 'display', 'design_w', 'design_h', 'export_w', 'export_h',
  'shape', 'frames', 'variants', 'animations', 'spine_skins', 'note',
];
const NUMERIC_COLUMNS = ['phase', 'design_w', 'design_h', 'export_w', 'export_h', 'frames'];

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(rows) {
  return [CSV_COLUMNS.join(','), ...rows.map(r => CSV_COLUMNS.map(c => csvEscape(r[c])).join(','))].join('\n') + '\n';
}

/** 解析 CSV（支持双引号包裹与 "" 转义），返回以 CSV_COLUMNS 为键的对象数组 */
function parseCsv(text) {
  const records = [];
  let record = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { record.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; record.push(field); records.push(record); record = []; field = ''; }
    else field += c;
  }
  if (field.length || record.length) { record.push(field); records.push(record); }
  const header = records.shift();
  if (!header || header.join(',') !== CSV_COLUMNS.join(',')) {
    throw new Error(`[art-manifest] 清单表头不符：${header?.join(',')}`);
  }
  return records.filter(r => r.some(v => v !== '')).map(r => {
    const o = Object.fromEntries(CSV_COLUMNS.map((c, i) => [c, r[i] ?? '']));
    for (const c of NUMERIC_COLUMNS) o[c] = o[c] === '' ? '' : Number(o[c]);
    return o;
  });
}

function loadManifest() {
  const here = dirname(fileURLToPath(import.meta.url));
  const file = join(here, '..', 'docs', 'art_manifest.csv');
  if (!existsSync(file)) {
    throw new Error(`[art-manifest] 找不到清单 ${file}；请在仓库内执行 npm run build && node tools/art-manifest.mjs 生成`);
  }
  return parseCsv(readFileSync(file, 'utf8'));
}

// ───────────────────────────── 验收检查 ─────────────────────────────

function pngSize(buf) {
  const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(SIG)) return null;
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

function jpgSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

function spineAnimationNames(json) {
  return Object.keys(json?.animations ?? {});
}

function spineSkinNames(json) {
  const skins = json?.skins;
  if (Array.isArray(skins)) return skins.map(s => s?.name).filter(Boolean);
  if (skins && typeof skins === 'object') return Object.keys(skins);
  return [];
}

function checkDelivery(rows, root, opts) {
  const results = [];
  for (const r of rows) {
    if (opts.phase && Number(r.phase) !== opts.phase) continue;
    if (opts.skin && r.skin !== opts.skin && r.skin !== 'common') continue;
    const base = join(root, r.key);
    const fails = [];
    if (r.type === 'spine') {
      for (const ext of ['.json', '.atlas', '.png']) {
        if (!existsSync(base + ext)) fails.push(`缺少 ${ext}`);
      }
      if (fails.length === 0) {
        try {
          const json = JSON.parse(readFileSync(base + '.json', 'utf8'));
          const anims = spineAnimationNames(json);
          for (const a of r.animations.split('|')) if (!anims.includes(a)) fails.push(`缺少动画 ${a}`);
          if (r.spine_skins) {
            const sk = spineSkinNames(json);
            for (const s of r.spine_skins.split('|')) if (!sk.includes(s)) fails.push(`缺少皮肤 ${s}`);
          }
          const extra = anims.filter(a => !r.animations.split('|').includes(a));
          if (extra.length) results.push({ key: r.key, status: 'WARN', msg: `额外动画（允许）：${extra.join(',')}` });
        } catch (e) {
          fails.push(`JSON 解析失败：${e.message}`);
        }
      }
    } else if (r.type === 'fnt') {
      if (!existsSync(base + '.fnt')) fails.push('缺少 .fnt');
      if (!existsSync(base + '.png')) fails.push('缺少 .png');
      if (fails.length === 0) {
        const fnt = readFileSync(base + '.fnt', 'utf8');
        const glyphCount = (fnt.match(/^char\s+id=/gm) ?? []).length;
        if (glyphCount < Number(r.variants)) fails.push(`字形数 ${glyphCount} < ${r.variants}`);
        const size = pngSize(readFileSync(base + '.png'));
        if (!size) fails.push('图集不是合法 PNG');
      }
    } else if (r.type === 'sequence') {
      const n = Number(r.frames);
      for (let i = 0; i < n; i++) {
        const f = `${base}_${String(i).padStart(2, '0')}.png`;
        if (!existsSync(f)) { fails.push(`缺少帧 _${String(i).padStart(2, '0')}`); continue; }
        const size = pngSize(readFileSync(f));
        if (!size) fails.push(`帧 _${String(i).padStart(2, '0')} 非合法 PNG`);
        else if (size[0] !== r.export_w || size[1] !== r.export_h) {
          fails.push(`帧 _${String(i).padStart(2, '0')} 尺寸 ${size[0]}×${size[1]} ≠ ${r.export_w}×${r.export_h}`);
        }
      }
    } else {
      const ext = r.type === 'jpg' ? '.jpg' : '.png';
      const file = base + ext;
      if (!existsSync(file)) {
        fails.push(`缺少文件 ${ext}`);
      } else {
        const buf = readFileSync(file);
        const size = r.type === 'jpg' ? jpgSize(buf) : pngSize(buf);
        if (!size) fails.push(`不是合法 ${ext.slice(1).toUpperCase()}`);
        else if (size[0] !== r.export_w || size[1] !== r.export_h) {
          fails.push(`尺寸 ${size[0]}×${size[1]} ≠ ${r.export_w}×${r.export_h}`);
        }
      }
    }
    results.push({ key: r.key, status: fails.length ? 'FAIL' : 'OK', msg: fails.join('；') });
  }
  return results;
}

// ───────────────────────────── CLI ─────────────────────────────

function parseArgs(argv) {
  const out = { skin: DEFAULT_SKIN, phase: 0, json: false, check: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') out.check = resolve(argv[++i] ?? '');
    else if (a === '--skin') out.skin = argv[++i];
    else if (a === '--phase') out.phase = Number(argv[++i]);
    else if (a === '--json') out.json = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

const HELP = `用法：
  node tools/art-manifest.mjs                       生成 docs/art_manifest.csv（仓库内，需先 npm run build）
  node tools/art-manifest.mjs --check <交付根目录>   验收交付物（命名/尺寸/动画），仅需本脚本 + docs/art_manifest.csv
选项：
  --skin <proto-pokemon|original-xianfu>  指定皮肤（默认 original-xianfu，仅生成模式有效）
  --phase <1|2>                           仅验收该期
  --json                                  验收结果以 JSON 输出
  --help                                  显示本帮助
示例：
  node tools/art-manifest.mjs --check ~/Downloads/交付_v3 --phase 1
`;

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !SKINS.includes(opts.skin)) { console.log(HELP); process.exit(opts.help ? 0 : 1); }

  if (!opts.check) {
    const rows = await buildManifest(opts.skin);
    const here = dirname(fileURLToPath(import.meta.url));
    const out = join(here, '..', 'docs', 'art_manifest.csv');
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, toCsv(rows), 'utf8');
    const count = p => rows.filter(r => r.phase === p).length;
    console.log(`已写入 ${out}（共 ${rows.length} 条：一期 ${count(1)} / 二期 ${count(2)}；皮肤 ${opts.skin}）`);
    return;
  }

  if (!existsSync(opts.check)) { console.error(`目录不存在：${opts.check}`); process.exit(2); }
  const results = checkDelivery(loadManifest(), opts.check, opts);
  if (opts.json) {
    console.log(JSON.stringify({ root: opts.check, phase: opts.phase || 'all', results }, null, 2));
  } else {
    const pad = (s, n) => String(s).padEnd(n);
    console.log(`验收目录：${opts.check}   期数：${opts.phase || '全部'}   皮肤：${opts.skin}\n`);
    for (const r of results.filter(x => x.status !== 'OK')) console.log(`${pad(r.status, 5)} ${r.key}  ${r.msg}`);
    const ok = results.filter(r => r.status === 'OK').length;
    const fail = results.filter(r => r.status === 'FAIL').length;
    const warn = results.filter(r => r.status === 'WARN').length;
    console.log(`\n合计 ${results.length} 项：通过 ${ok} / 失败 ${fail} / 提示 ${warn}`);
    if (fail === 0 && ok > 0) console.log('✔ 全部通过');
    else if (ok === 0 && fail === 0) console.log('（该期无条目）');
  }
  process.exit(results.some(r => r.status === 'FAIL') ? 1 : 0);
}

main();
