# 美术资产接入指南（给实现 view 层的人 / 代理）

全部 339 项资产已在 `assets/resources/`，路径 = 资源键。本文讲**怎么在 Cocos Creator 3.8.x 里用**。规格细节见 `ART_BRIEF.md`，键名以 `docs/art_manifest.csv` / `assets/scripts/view/generated/ArtManifest.ts` 为准。

## 0. 一分钟速览

| 事实 | 值 |
| :-- | :-- |
| 分辨率基准 | 750 × 1334 竖屏，所有"设计 px"以此为准 |
| 贴图倍率 | **所有 PNG 像素 = 设计 px × 2**（文件名不带 @2x） |
| 皮肤 | 只有 `original-xianfu` 有资产；`proto-pokemon` 是占位 |
| Spine | 3.8 格式，JSON / Atlas / PNG 三件同名；节点 **scale 0.5** 还原设计尺寸 |
| 动画名 | `idle / attack / hit / skill`（敌怪 + `walk`，训练家 + `throw`，建筑 `idle / work / upgrade`） |
| 事件 | `fire`（attack 释放帧 0.15 s）`footstep` `hit_peak` `skill_peak` |
| 验收 | `node tools/art-manifest.mjs --check assets/resources` → 339/339 |

## 1. 首次接入步骤

1. 用 **Cocos Creator 3.8.x** 打开仓库根目录（会生成 `.meta`、`settings/`、`tsconfig` 合并）。项目设置 → 功能裁剪 → 勾选 **Spine**；设计分辨率 750 × 1334，FIT_WIDTH。
2. 运行 `node tools/art/apply-9slice.mjs`，把 62 张九宫格的内缩写进 `.meta`（也可改用 §4 的运行时方案）。运行后抽查 2–3 张的 Inspector。
3. 实现 `assets/scripts/view/ArtLoader.ts`（见 §3），所有资源按键加载，不要拼路径字符串。
4. 按 §5 的顺序接 view 层：背包图标 → 战斗 Spine + 特效 → UI → 场景 → 庄园。
5. `assets/scripts/core/*.ts` 的 import 带 `.js` 后缀（`./types.js`）。若 Cocos 的 TS 管线无法解析该写法，改为无后缀 import，并同步调整 `tsconfig.json`（`allowImportingTsExtensions` / `moduleResolution`）与 `tests/`。

## 2. 布局坐标（设计 px，原点左上）

| 区域 | y 范围 | 说明 |
| :-- | :-- | :-- |
| 顶部 HUD | 0 – 107 | `hud_bar` 750×108 贴顶 |
| 塔防舞台 | 107 – 667 | 敌怪从地平线（舞台内 y≈293）向城墙推进；程序按 distance 做 0.6×→1.0× 透视缩放 |
| 构筑区 | 667 – 1334 | 备战展开 / 战斗半透明 |

**场景分层**（`common/scenes/`，同画布左上角对齐，直接按坐标叠放）：

| 键 | 位置 (x, y) | 尺寸 | 格式 |
| :-- | :-- | :-- | :-- |
| `td_stage_N_bg` | (0, 0) | 750×1334 | JPG 不透明 |
| `td_stage_N_ground` | (0, 107) | 750×560 | PNG，**上半透明**（露出远山与山门） |
| `td_stage_N_bagzone` | (0, 667) | 750×667 | JPG 不透明 |
| `td_stage_N_wall` | (0, 427) | 750×240 | PNG，城墙底边贴 y=667；法阵中心约 (375, 610) |
| `td_stage_1_fg` | (0, 0) | 750×420 | PNG 前景枝叶（仅秘境 1） |

**庄园**：`manor_bg` (0,0) 750×1334、`manor_ground` (0,0) 750×1334、`manor_fg` (0, 934) 750×400。建筑地基位（锚点 = 接地中心，y 自顶起）：`center` (375, 430) · `workshop` (140, 650) · `dojo` (610, 650) · `farm` (140, 980) · `mine` (610, 980) · `altar` (375, 1150)。

## 3. 加载方式

```ts
import { resources, Sprite, SpriteFrame, Node, Size, sp, BitmapFont, Label } from 'cc';
import { ART } from './generated/ArtManifest.js';

/** 取键一律走 SkinRegistry：resolveUnitDisplay / resolveBuildingDisplay / resolveRelicDisplay … */
const meta = resolveUnitDisplay(defId, tier, skin);     // → { iconKey, spineKey }

// 3.1 静态图（图标 / UI / 场景 / 单帧特效）
resources.load(`${meta.iconKey}/spriteFrame`, SpriteFrame, (err, sf) => {
  const n = new Node(); const sp = n.addComponent(Sprite);
  sp.spriteFrame = sf; sp.sizeMode = Sprite.SizeMode.CUSTOM;      // 贴图是 2×：节点按设计尺寸显示
  const a = ART[meta.iconKey]; n.setContentSize(new Size(a.w / 2, a.h / 2));
});

// 3.2 Spine
resources.load(`${meta.spineKey}/sp.SkeletonData`, sp.SkeletonData, (err, data) => {
  const sk = node.addComponent(sp.Skeleton);
  sk.skeletonData = data; node.setScale(0.5, 0.5, 1);              // 还原到设计尺寸
  sk.premultipliedAlpha = false;
  sk.setAnimation(0, 'idle', true);
  sk.setEventListener((entry, ev) => { if (ev.data.name === 'fire') spawnProjectile(/* … */); });
});
// 攻击：sk.setAnimation(0, 'attack', false); 结束回 idle 可用 sk.addAnimation(0, 'idle', true, 0)
// 受击（高频、短）：sk.setAnimation(1, 'hit', false)（track 1 叠加）或直接 track 0

// 3.3 建筑三皮肤
sk.setSkin('lv2'); sk.setSlotsToSetupPose(); sk.setAnimation(0, 'idle', true);
// default 皮肤 = lv1 副本；三皮肤内附件同名，path 指向各阶图集区域

// 3.4 序列帧特效（文件名 <key>_NN.png，两位补零，24 fps）
const a = ART['common/fx/proj_fire'];                               // { frames: 4, loop: false }
const frames: SpriteFrame[] = [];
for (let i = 0; i < a.frames; i++) resources.load(`common/fx/proj_fire_${String(i).padStart(2, '0')}/spriteFrame`, SpriteFrame, (e, sf) => { frames[i] = sf; });
// 全部到齐后用 AnimationClip（spriteFrames 轨道）或自写计时器播放；loop: true 的（chain_arc / chain_node / synergy_*）循环

// 3.5 艺术数字（BMFont）
resources.load('common/font/num_crit/BitmapFont', BitmapFont, (err, f) => { label.useSystemFont = false; label.font = f; });
// 字形集：0-9 + - × . % K M；普通伤害 num_white，暴击 num_crit，资源 num_gold，治疗 num_heal，防线受损 num_red
```

## 4. UI 九宫格

`ART[key].insets = [L, T, R, B]`（**贴图像素，已 ×2**）。两种方式二选一：

- **离线**：`node tools/art/apply-9slice.mjs` 写入 `.meta` 的 border（并把 trimType 设为 none）。
- **运行时**：加载后设置 `sf.insetLeft = insets[0]; sf.insetTop = insets[1]; sf.insetRight = insets[2]; sf.insetBottom = insets[3];`，Sprite `type = SLICED`，`sizeMode = CUSTOM`，contentSize 在 `ART_BRIEF §5.7` 的"拉伸范围"内（设计 px）。

变体后缀含义：`_n` 常态 · `_p` 按下 · `_d` 禁用 · `_selected` · `_locked` · `_highlight` · `_ok / _deny` · `_sold` · `_done / _current / _lock` · `_x1 / _x2` · `_on / _off`。

背包格：格 80、缝 6；图标已按占格裁好（1×1 = 72²、1×2 = 72×158、2×1 = 158×72、2×2 = 158²，设计 px），直接铺满格子即可，不要再缩放。

## 5. 建议的 view 层接入顺序

1. **背包**（`BagGrid` → 节点）：按 `shape` 放图标，锁定翼区用 `bag_cell_locked`，拖拽高亮 `bag_footprint_ok/deny`，合成时播 `merge_evolve` + `evolve_column`，共鸣线用 `synergy_line_<element>` 平铺。
2. **战斗**：训练家（`trainer_t1`）+ 出战最高阶精灵站在城墙法阵处；敌怪 Spine 默认 `walk`，撞墙 `attack`，受击 `hit`，刷新播 `skill`（出场），Boss 的 `skill` 为大招（配 `boss_warning`）。事件映射：`unit_fire` → 精灵 `attack` + 弹体序列；`hit` → `hit_spark` + 数字（crit 用 `crit_star` + `num_crit`）；`chain_arc` → `chain_arc` 平铺；`burn_detonate` → `skill_fire_lotus`；`wall_heal` → `heal_aura`；`enemy_defeated` → `defeat_poof` + `coin_fly`；`wall_hit` → `wall_dust` + `wall_crack`；`thunder_revive` → `thunder_revive` + `flash_white`；`boss_capture` → `capture_beam` 后按成功 / 失败接 `capture_star` / `capture_break`。
3. **UI**：HUD（`hud_bar` / `hud_plaque` / `bar_wave_*` / `wave_node*` / `capsule_res` / `hud_speed_x1|x2`）、商店 3 槽（`shop_slot` / `shop_card_*`）、三选一（`panel_talent` + `frame_talent_<rarity>` + `common/talents/<id>` 卡面）、天赋稀有度：`common / rare / legend`。
4. **场景**：按 §2 坐标叠放。
5. **庄园**：场景三层 + 建筑。建筑 PNG 400×400（锚点 0.5/0.1）按 **lv1 ×0.45 / lv2 ×0.5 / lv3 ×0.55** 缩放；或用建筑 Spine（导入 scale 0.5 后再乘同一比例）。精灵打工用对应 `spine/<defId>_t<n>` 缩到约 0.3，头顶 `work_hammer / work_sweat / work_zzz`；收获 `harvest_bubble`；升级 `build_upgrade` + 建筑 `upgrade` 动画；渡劫 `rank_breakthrough`；祈愿十连 `gacha_pull`。

## 6. 改美术的正确姿势

| 想改什么 | 改哪里 | 然后 |
| :-- | :-- | :-- |
| 某只精灵的颜色 / 耳朵 / 尾巴 / 配饰 | `tools/art/src/creatures/recipes.js` 对应 `<defId>_t<n>` | `cd tools/art && node generate.mjs creatures spine` |
| 新增精灵 / 敌怪 | `catalog.ts` 加 def → `npm run build` → `node tools/art-manifest.mjs` → recipes.js 加配方 → `node export-manifest-ts.mjs` | `generate.mjs creatures spine` + `--check` |
| 新增体型 / 部件 | `creatures/plans.js` / `creatures/parts.js` | 同上 |
| 动作节奏 | `tools/art/src/spine/anims.js` | `generate.mjs spine`，`node spine-preview.mjs <key>` 看帧条带 |
| UI 质感 / 图标 | `tools/art/src/kit/ui.js` / `icons.js` / `items.js` | `generate.mjs ui` |
| 场景 / 建筑 / 特效 | `scenes.js` / `buildings.js` / `fx.js` | `generate.mjs scenes | buildings | fx` |

**永远不要**直接编辑 `assets/resources/` 里的文件——下次 `generate.mjs all` 会覆盖。

## 7. 验证

```bash
node tools/art-manifest.mjs --check assets/resources      # 命名 / 尺寸 / 动画名：339/339
cd tools/art && node spine-preview.mjs charmander_t1      # 渲染某骨骼全部动画的帧条带（.out/）
cd tools/art && node spine-gif.mjs                        # 重出 docs/art_preview 的 GIF
```

Spine 预览用的是官方 spine-ts 3.8 运行时（`tools/art/vendor/spine-core.js`）求值骨骼后由 Canvas 贴图，与引擎行为一致；但仍需在 Cocos 真机上确认一遍。
