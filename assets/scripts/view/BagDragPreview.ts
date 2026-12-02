import type { BagGrid, PlaceResult } from '../core/BagGrid';
import type { BagItem, Tier } from '../core/types';

/** 预览只能读取棋盘，类型上不暴露 placeOrMerge 等写操作。 */
export type BagDragPreviewBoard = Pick<BagGrid, 'cols' | 'rows' | 'getItems' | 'isUnlocked' | 'occupiedCells'>;

/**
 * 与 BagGrid.placeOrMerge 相同的落点、二合一与进化寻位规则。
 * 返回值中的 item 一律为副本；既不试调用放置，也不修改原物品或 UID 序列。
 */
export function previewBagDrop(bag: BagDragPreviewBoard, incoming: Readonly<BagItem>): PlaceResult {
  const key = (x: number, y: number) => `${x},${y}`;
  const cells = bag.occupiedCells(incoming.kind, incoming.defId, incoming.tier, incoming.x, incoming.y);
  if (cells.some(c => !bag.isUnlocked(c.x, c.y))) {
    return { ok: false, reason: '存在未解锁格子。' };
  }

  const items = bag.getItems();
  const owners = new Map<string, BagItem>();
  for (const item of items) {
    if (item.uid === incoming.uid) continue;
    for (const cell of bag.occupiedCells(item.kind, item.defId, item.tier, item.x, item.y)) {
      owners.set(key(cell.x, cell.y), item);
    }
  }
  const overlapped = new Map<string, BagItem>();
  for (const cell of cells) {
    const owner = owners.get(key(cell.x, cell.y));
    if (owner) overlapped.set(owner.uid, owner);
  }
  if (overlapped.size === 0) return { ok: true, kind: 'placed', item: { ...incoming } };

  const target = overlapped.size === 1 ? [...overlapped.values()][0] : undefined;
  if (
    !target ||
    incoming.kind !== 'unit' ||
    target.kind !== 'unit' ||
    target.defId !== incoming.defId ||
    target.tier !== incoming.tier ||
    target.tier >= 3
  ) {
    return { ok: false, reason: '目标位置已被其他伙伴或法宝占用。' };
  }

  const nextTier = (target.tier + 1) as Tier;
  const occupiedAfter = new Set<string>();
  for (const item of items) {
    if (item.uid === target.uid || item.uid === incoming.uid) continue;
    for (const cell of bag.occupiedCells(item.kind, item.defId, item.tier, item.x, item.y)) {
      occupiedAfter.add(key(cell.x, cell.y));
    }
  }
  const fits = (x: number, y: number) =>
    bag.occupiedCells('unit', target.defId, nextTier, x, y)
      .every(c => bag.isUnlocked(c.x, c.y) && !occupiedAfter.has(key(c.x, c.y)));
  const candidates = [
    { x: target.x, y: target.y },
    { x: Math.max(0, target.x - 1), y: target.y },
    { x: target.x, y: Math.max(0, target.y - 1) },
    { x: target.x + 1, y: target.y },
    { x: target.x, y: target.y + 1 },
  ];
  let anchor = candidates.find(c => fits(c.x, c.y));
  if (!anchor) {
    for (let y = 0; y < bag.rows && !anchor; y++) {
      for (let x = 0; x < bag.cols && !anchor; x++) {
        if (fits(x, y)) anchor = { x, y };
      }
    }
  }
  if (!anchor) return { ok: false, reason: '进化后体型变大，周围没有足够空位。' };

  return {
    ok: true,
    kind: 'merged',
    item: { ...target, tier: nextTier, x: anchor.x, y: anchor.y },
    prevTier: target.tier,
    nextTier,
    vfx: 'merge_evolve',
  };
}
