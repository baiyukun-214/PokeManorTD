# 《精灵庄园：秘境守阵》（PokeManorTD）

面向 **Cocos Creator 3.8.x + 抖音小游戏** 的纯 TypeScript 核心逻辑骨架：
**「2.5D 庄园建筑经营（对标《造化仙府》） × 背包拼格策略塔防（对标《背包乱斗 / 向僵尸开炮》）」**

## 目录说明
- `assets/scripts/core/` — **100% 零引擎依赖**的纯 TypeScript 核心逻辑层（可直接跑 Node 单元测试，也可直接拖入 Cocos Creator `assets/scripts/` 挂载使用）：
  - `BagGrid.ts`：`7×5` 能量背包占格、扩格、同宠二合一进化（自动处理扩格体型占位）与邻格共鸣连线；
  - `BattleSim.ts`：商店刷新购买、波次守阵、元素克制/暴击/链电/灼烧爆裂/剧毒/减速、三选一与看广告全拿、防线天雷复活、关底 Boss 捕获与零挫败结算；
  - `ManorSim.ts`：6 栋三阶蜕变庄园建筑、亲和属性打工 `×1.5` 加成、防时钟回拨离线产粮、工坊/道馆队列与广告加速、段位渡劫晋升及局内战力反哺；
  - `SkinRegistry.ts`：支持开发测试皮（`proto-pokemon`）与抖音提审原创过审皮（`original-xianfu`）**一键零改代码切换**；
  - `SaveCodec.ts`：存档版本校验与防注入序列化。
- `assets/scripts/platform/DouyinSDK.ts` — 抖音 `tt` 激励视频（8 大高转化点位）、侧边栏复访与触感震动封装（浏览器自动平滑降级）。
- `assets/scripts/view/ViewBridge.ts` — Cocos Creator 表现层事件契约（Spine 施法、顿帧震屏、链电与背包流光连线）。
- `tests/` — 自动化单元测试。

## 本地验证命令
```bash
npm run typecheck
npm test
```
