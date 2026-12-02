import {
  resolveBuildingDisplay,
  resolveRankEmblem,
  resolveRelicDisplay,
  resolveTalentDisplay,
  resolveTrainerDisplay,
  resolveUnitDisplay,
} from '../core/SkinRegistry';
import type { BuildingId, CellOffset, DisplayMeta, SkinBundleId, Tier } from '../core/types';
import { ART, type ArtEntry } from './generated/ArtManifest';
import { ART_OVERRIDES, PAINTED_PORTRAIT_SIZE } from './generated/ArtOverrides';

const PAINTED_PORTRAITS: Readonly<Record<string, ArtEntry | undefined>> = Object.fromEntries(
  Object.entries(ART_OVERRIDES).flatMap(([key, entry]) => entry?.portraitKey
    ? [[entry.portraitKey, { phase: ART[key]?.phase ?? 1, type: 'png', w: PAINTED_PORTRAIT_SIZE, h: PAINTED_PORTRAIT_SIZE } as ArtEntry]]
    : []),
);

export const DESIGN_WIDTH = 750;
export const DESIGN_HEIGHT = 1334;

export const HUD_TOP_HEIGHT = 108;
export const STAGE_TOP_Y = 107;
export const STAGE_HEIGHT = 560;
export const BAGZONE_TOP_Y = 667;
export const BAGZONE_HEIGHT = 667;

/** 舞台地平线与城墙防线（设计 px，左上原点） */
export const STAGE_HORIZON_Y = 400; // STAGE_TOP_Y (107) + 293
export const STAGE_WALL_Y = 635;
export const SUMMON_CIRCLE_POS = { x: 375, y: 610 } as const;

/** 背包格参数（与 ART_HANDOFF §4 & tools/art-manifest.mjs 一致） */
export const BAG_COLS = 7;
export const BAG_ROWS = 5;
export const BAG_CELL_SIZE = 80;
export const BAG_CELL_GAP = 6;
export const BAG_ICON_INSET = 4;
export const BAG_GRID_WIDTH = BAG_COLS * BAG_CELL_SIZE + (BAG_COLS - 1) * BAG_CELL_GAP; // 596
export const BAG_GRID_HEIGHT = BAG_ROWS * BAG_CELL_SIZE + (BAG_ROWS - 1) * BAG_CELL_GAP; // 424
export const BAG_TRAY_POS = { x: 55, y: 748 } as const; // bag_tray 640×460 居中于 750 宽构筑区

/** 庄园建筑地基位置（对应新版手绘庄园底图 6 个圆石台中心，设计 px，左上原点） */
export const MANOR_BUILDING_POSITIONS: Readonly<Record<BuildingId, { readonly x: number; readonly y: number }>> = {
  center: { x: 379, y: 486 },
  workshop: { x: 194, y: 665 },
  dojo: { x: 551, y: 666 },
  farm: { x: 199, y: 907 },
  mine: { x: 558, y: 910 },
  altar: { x: 375, y: 1115 },
};

/** 新版底图石台与建筑底部锚点对齐偏移 */
export const MANOR_BUILDING_GROUND_OFFSET_Y = 0;

/** 建筑 PNG (400×400 设计尺寸) 显示缩放 */
export const BUILDING_LEVEL_SCALE: Readonly<Record<number, number>> = {
  0: 0.72,
  1: 0.72,
  2: 0.8,
  3: 0.88,
};

/** 建筑 Spine 在 spine/buildings.js 中已按 1× 设计尺寸导出，不再乘 0.5 */
export const BUILDING_SPINE_SCALE: Readonly<Record<number, number>> = {
  0: 0.72,
  1: 0.72,
  2: 0.8,
  3: 0.88,
};

export interface SceneLayerLayout {
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** 秘境战斗场景分层坐标（ART_HANDOFF §2） */
export function getBattleSceneLayers(stageIndex: 1 | 2): SceneLayerLayout[] {
  const layers: SceneLayerLayout[] = [
    { key: `common/scenes/td_stage_${stageIndex}_bg`, x: 0, y: 0, width: 750, height: 1334 },
    { key: `common/scenes/td_stage_${stageIndex}_ground`, x: 0, y: 107, width: 750, height: 560 },
    { key: `common/scenes/td_stage_${stageIndex}_bagzone`, x: 0, y: 667, width: 750, height: 667 },
    { key: `common/scenes/td_stage_${stageIndex}_wall`, x: 0, y: 427, width: 750, height: 240 },
  ];
  if (stageIndex === 1) {
    layers.push({ key: 'common/scenes/td_stage_1_fg', x: 0, y: 0, width: 750, height: 420 });
  }
  return layers;
}

/** 庄园场景三层坐标（ART_HANDOFF §2） */
export function getManorSceneLayers(): SceneLayerLayout[] {
  return [
    { key: 'common/scenes/manor_bg', x: 0, y: 0, width: 750, height: 1334 },
    { key: 'common/scenes/manor_ground', x: 0, y: 0, width: 750, height: 1334 },
    { key: 'common/scenes/manor_fg', x: 0, y: 934, width: 750, height: 400 },
  ];
}

/** 将“左上角为 (0,0)、y 向下”的设计坐标换算成 Cocos Canvas（中心为 (0,0)、y 向上）节点位置 */
export function topLeftToCocos(
  x: number,
  y: number,
  width = 0,
  height = 0,
  anchorX = 0.5,
  anchorY = 0.5,
): { x: number; y: number } {
  return {
    x: x + width * anchorX - DESIGN_WIDTH / 2,
    y: DESIGN_HEIGHT / 2 - (y + height * (1 - anchorY)),
  };
}

/** 将以节点左上角为基准的绝对点 (x, y) 直接转换为 Cocos 坐标 */
export function designPointToCocos(x: number, y: number): { x: number; y: number } {
  return {
    x: x - DESIGN_WIDTH / 2,
    y: DESIGN_HEIGHT / 2 - y,
  };
}

/** 计算背包格 (gx, gy) 在 7×5 网格容器（中心原点）内的坐标 */
export function bagCellLocalPos(gx: number, gy: number): { x: number; y: number } {
  const left = -BAG_GRID_WIDTH / 2 + gx * (BAG_CELL_SIZE + BAG_CELL_GAP) + BAG_CELL_SIZE / 2;
  const top = BAG_GRID_HEIGHT / 2 - gy * (BAG_CELL_SIZE + BAG_CELL_GAP) - BAG_CELL_SIZE / 2;
  return { x: left, y: top };
}

/** 计算多格物品在 7×5 网格容器（中心原点）内的中心坐标与设计像素宽高 */
export function bagItemLocalRect(
  shape: readonly CellOffset[],
  gx: number,
  gy: number,
): { x: number; y: number; width: number; height: number } {
  const cols = Math.max(...shape.map(o => o.dx)) + 1;
  const rows = Math.max(...shape.map(o => o.dy)) + 1;
  const spanW = cols * BAG_CELL_SIZE + (cols - 1) * BAG_CELL_GAP;
  const spanH = rows * BAG_CELL_SIZE + (rows - 1) * BAG_CELL_GAP;
  const width = spanW - BAG_ICON_INSET * 2;
  const height = spanH - BAG_ICON_INSET * 2;
  const topLeftX = -BAG_GRID_WIDTH / 2 + gx * (BAG_CELL_SIZE + BAG_CELL_GAP);
  const topLeftY = BAG_GRID_HEIGHT / 2 - gy * (BAG_CELL_SIZE + BAG_CELL_GAP);
  return {
    x: topLeftX + spanW / 2,
    y: topLeftY - spanH / 2,
    width,
    height,
  };
}

/** 按敌怪剩余距离 (100 -> 0) 计算舞台位置与透视缩放（0.6× -> 1.0×） */
export function computeEnemyStagePose(
  distance: number,
  laneXOffset = 0,
): { x: number; y: number; scale: number } {
  const progress = Math.max(0, Math.min(1, 1 - distance / 100));
  const topY = STAGE_HORIZON_Y + (STAGE_WALL_Y - STAGE_HORIZON_Y) * progress;
  const perspectiveX = 375 + laneXOffset * (0.6 + 0.4 * progress);
  const pt = designPointToCocos(perspectiveX, topY);
  return {
    x: pt.x,
    y: pt.y,
    scale: Number((0.6 + 0.4 * progress).toFixed(4)),
  };
}

export const FALLBACK_ASSET_SKIN: SkinBundleId = 'original-xianfu';

export interface ResolvedArtAsset {
  readonly key: string;
  readonly requestedKey: string;
  readonly entry: ArtEntry;
  readonly fallbackUsed: boolean;
}

/** 校验并解析资源键；若当前皮肤（如占位的 proto-pokemon）无生成资产，则透明回退到 original-xianfu */
export function resolveArtEntry(requestedKey: string): ResolvedArtAsset {
  if (!requestedKey) {
    throw new Error('[ArtLoader] 资源键不能为空字符串');
  }
  const direct = ART[requestedKey] ?? PAINTED_PORTRAITS[requestedKey];
  if (direct) {
    return { key: requestedKey, requestedKey, entry: direct, fallbackUsed: false };
  }
  if (requestedKey.startsWith('proto-pokemon/')) {
    const fallbackKey = `${FALLBACK_ASSET_SKIN}/${requestedKey.slice('proto-pokemon/'.length)}`;
    const fallbackEntry = ART[fallbackKey] ?? PAINTED_PORTRAITS[fallbackKey];
    if (fallbackEntry) {
      return { key: fallbackKey, requestedKey, entry: fallbackEntry, fallbackUsed: true };
    }
  }
  throw new Error(`[ArtLoader] ArtManifest 中未找到资源键: ${requestedKey}`);
}

/** 贴图是设计尺寸 × 2，view 层展示时用设计尺寸 = w/2 × h/2 */
export function getDesignSize(requestedKey: string): { width: number; height: number } {
  const { entry } = resolveArtEntry(requestedKey);
  return {
    width: (entry.w ?? 0) / 2,
    height: (entry.h ?? 0) / 2,
  };
}

/** 返回九宫格边距 [L, T, R, B]（贴图像素，已 ×2） */
export function getNineSliceInsets(requestedKey: string): readonly [number, number, number, number] | null {
  const { entry } = resolveArtEntry(requestedKey);
  return entry.insets ?? null;
}

/** 展开序列帧资源路径（<key>_00, <key>_01 ...） */
export function getSequenceFrameKeys(requestedKey: string): {
  keys: string[];
  loop: boolean;
  width: number;
  height: number;
} {
  const { key, entry } = resolveArtEntry(requestedKey);
  const count = entry.frames ?? 1;
  const keys: string[] = [];
  for (let i = 0; i < count; i++) {
    keys.push(`${key}_${String(i).padStart(2, '0')}`);
  }
  return {
    keys,
    loop: Boolean(entry.loop),
    width: (entry.w ?? 0) / 2,
    height: (entry.h ?? 0) / 2,
  };
}

/** 所有业务实体的显示与键解析均强制走 SkinRegistry */
export function resolveUnitArtKeys(defId: string, tier: Tier, skin: SkinBundleId): DisplayMeta {
  return resolveUnitDisplay(defId, tier, skin);
}

export function resolveBuildingArtKeys(id: BuildingId, level: number, skin: SkinBundleId): DisplayMeta {
  return resolveBuildingDisplay(id, level, skin);
}

export function resolveRelicArtKeys(defId: string, skin: SkinBundleId): DisplayMeta {
  return resolveRelicDisplay(defId, skin);
}

export function resolveTrainerArtKeys(skin: SkinBundleId): DisplayMeta {
  return resolveTrainerDisplay(skin);
}

export function resolveRankArtKeys(rank: number, skin: SkinBundleId): DisplayMeta {
  return resolveRankEmblem(rank, skin);
}

export function resolveTalentArtKeys(talentId: string): DisplayMeta {
  return resolveTalentDisplay(talentId);
}
