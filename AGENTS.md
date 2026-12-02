# PokeManorTD · Agent 须知

《精灵庄园：秘境守阵》— Cocos Creator 3.8.x + TypeScript + Spine 2D，抖音小游戏（竖屏 750 × 1334）。
「2.5D 庄园经营 × 背包拼格塔防」。本文件是给 AI 代理的项目速览；**美术资产已全部生成完毕**，你的工作是接 view 层与后续玩法。

## 目录

| 路径 | 内容 | 能否手改 |
| :-- | :-- | :-- |
| `assets/scripts/core/` | 100% 纯 TS 逻辑层（零引擎依赖，可跑 Node 单测） | ✔ |
| `assets/scripts/platform/` `view/` | 抖音 SDK 封装、表现层事件契约 `IGameViewBridge` | ✔ |
| `assets/scripts/view/generated/ArtManifest.ts` | 339 项资源的类型化清单（尺寸 / 九宫格边距 / 动画名 / 帧数），view 层直接 import | 自动生成 |
| `assets/resources/` | **已生成的全部美术**（339 项，688 个文件），路径 = 资源键 | ✘ 生成物，勿手改 |
| `tools/art/` | 美术生成器（程序化矢量 + Spine 骨骼），改配方后重跑 | ✔ |
| `tools/art-manifest.mjs` | 清单生成 / 交付验收脚本 | ✔ |
| `docs/ART_BRIEF.md` | 美术规格（画风、尺寸、九宫格内缩值、Spine 动作清单） | ✔ |
| `docs/ART_HANDOFF.md` | **如何在 Cocos 里使用这些资产**（加载、缩放、事件、踩坑） | ✔ |
| `docs/art_manifest.csv` | 339 项资源清单（由代码生成，键名 100% 准确） | 自动生成 |
| `docs/art_preview/` | Spine 动作 GIF | — |

## 常用命令（仓库根目录）

```bash
npm run typecheck            # tsc --noEmit
npm test                     # tsc + 12 个单测（node --test）
npm run build && node tools/art-manifest.mjs            # catalog 变了 → 重新生成清单
node tools/art-manifest.mjs --check assets/resources    # 美术验收：必须 339/339 通过
cd tools/art && npm install && node generate.mjs all    # 重新生成全部美术（约 40 s）
cd tools/art && node export-manifest-ts.mjs            # 清单变了 → 重新导出 ArtManifest.ts
node tools/art/apply-9slice.mjs                        # Cocos 首次打开后：写入九宫格边距到 .meta
```

## 资源键规则（与 `SkinRegistry.ts` 逐字一致，以 `art_manifest.csv` 为准）

- 精灵 / 敌怪图标：`<skin>/units/<defId>_t<n>` · Spine：`<skin>/spine/<defId>_t<n>`（敌怪仅 t1）
- 建筑外观：`<skin>/buildings/<id>_lv<1..3>` · 建筑 Spine：`<skin>/buildings/spine_<id>`（三皮肤 lv1/lv2/lv3）
- 携带物：`<skin>/relics/<defId>` · 训练家：`<skin>/units/trainer_t1` / `spine/trainer_t1` · 段位：`<skin>/ranks/rank_<1..5>`
- 皮肤无关：`common/ui/*`、`common/font/*`、`common/talents/*`、`common/scenes/*`、`common/fx/*`
- 当前唯一已生成的皮肤：`original-xianfu`（`proto-pokemon` 仅占位，无资产）
- 取键一律用 `resolveUnitDisplay / resolveBuildingDisplay / resolveRelicDisplay / resolveTrainerDisplay / resolveRankEmblem / resolveTalentDisplay`，不要自己拼字符串

## 硬性规则

1. **不要手改 `assets/resources/` 下的任何文件**（PNG / JSON / Atlas / FNT）。要改美术 → 改 `tools/art/src/creatures/recipes.js`（物种配方）等源文件 → `node generate.mjs <类别>` → 跑 `--check`。
2. **不要重命名资源键**。清单与代码由同一来源生成；新增资产先加到 `catalog.ts`，再更新生成器。
3. **2× 规则**：所有 PNG 的像素尺寸 = 设计尺寸 × 2。Spine 节点 scale 0.5 还原到设计尺寸；UI Sprite 用 `sizeMode = CUSTOM` + 设计尺寸的 contentSize；九宫格边距 = `ART_BRIEF §5.7` 的内缩值 × 2。
4. **Spine 是 3.8 格式**（JSON + Atlas + PNG 同名）。动画名固定 `idle / attack / hit / skill`（敌怪 + `walk`，训练家 + `throw`，建筑 `idle / work / upgrade`）；事件 `fire / footstep / hit_peak / skill_peak`。
5. 新增精灵 / 敌怪：在 `catalog.ts` 加 def → `npm run build` → `node tools/art-manifest.mjs` → 在 `tools/art/src/creatures/recipes.js` 加配方 → `cd tools/art && node generate.mjs creatures spine && node export-manifest-ts.mjs` → 回根目录 `--check`。
6. 代码风格：core 层保持零引擎依赖、可单测；import 使用 `.js` 后缀（`./types.js`），与现有文件一致。

## 已知未完成 / 需注意

- 工程尚未在 Cocos Creator 中打开过（无 `.meta`、无场景）。首次打开后再运行 `node tools/art/apply-9slice.mjs` 写入九宫格边距。
- Spine 资产已用官方 spine-ts 3.8 运行时校验并渲染预览，但**未在 Cocos / 真机验证**。
- 源 PNG 共约 82 MB（未压缩源素材），构建须开启纹理压缩与自动图集；全屏特效序列帧约 43 MB，建议降采样或减帧。
- 详见 `docs/ART_HANDOFF.md`。
