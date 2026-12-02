import test from 'node:test';
import assert from 'node:assert/strict';
import { BagGrid } from '../dist-test/core/BagGrid.js';
import { UNIT_DEFS } from '../dist-test/core/catalog.js';
import { previewBagDrop } from '../dist-test/view/BagDragPreview.js';

function place(bag, defId, tier, x, y, kind = 'unit') {
  const result = bag.placeNewOrMerge(kind, defId, tier, x, y);
  assert.ok(result.ok && result.kind === 'placed', `fixture placement: ${defId} at ${x},${y}`);
  return result.item;
}

function cloneBoard(bag) {
  const copy = new BagGrid();
  const unlocked = [];
  for (let y = 0; y < bag.rows; y++) {
    for (let x = 0; x < bag.cols; x++) {
      if (bag.isUnlocked(x, y)) unlocked.push({ x, y });
    }
  }
  copy.unlockCells(unlocked);
  for (const item of bag.getItems()) {
    const result = copy.placeOrMerge({ ...item });
    assert.ok(result.ok && result.kind === 'placed');
  }
  return copy;
}

function assertMatchesCommit(bag, incoming) {
  const before = JSON.stringify(bag.getItems());
  const preview = previewBagDrop(bag, incoming);
  assert.equal(JSON.stringify(bag.getItems()), before, 'preview must not mutate board items');
  const committed = cloneBoard(bag).placeOrMerge({ ...incoming });
  assert.deepEqual(preview, committed, JSON.stringify(incoming));
  return preview;
}

function fillWithRelics(bag) {
  for (let y = 0; y < bag.rows; y++) {
    for (let x = 0; x < bag.cols; x++) {
      if (bag.canPlace('relic', 'charcoal', 1, x, y)) place(bag, 'charcoal', 1, x, y, 'relic');
    }
  }
}

const incoming = (defId, tier, x, y, kind = 'unit') => ({ uid: 'new-drag', kind, defId, tier, x, y });

test('preview is read-only, returns detached items, and does not consume generated UIDs', () => {
  const bag = new BagGrid();
  const target = place(bag, 'charmander', 1, 2, 1);
  Object.freeze(target);
  const drop = Object.freeze(incoming('charmander', 1, 2, 1));
  const readOnlyBoard = new Proxy(bag, {
    get(board, property) {
      assert.ok(!['placeOrMerge', 'placeNewOrMerge', 'removeItem', 'unlockCells', 'unlockNextWing'].includes(property));
      const value = Reflect.get(board, property);
      return typeof value === 'function' ? value.bind(board) : value;
    },
  });
  for (let i = 0; i < 20; i++) {
    const result = previewBagDrop(readOnlyBoard, drop);
    assert.ok(result.ok && result.kind === 'merged');
    assert.equal(result.item.uid, target.uid, 'merge preview identifies the surviving target');
    assert.notEqual(result.item, target);
    result.item.x = 99;
  }
  assert.equal(target.tier, 1);
  assert.equal(target.x, 2);
  const next = place(bag, 'pikachu', 1, 4, 1);
  assert.equal(next.uid, 'unit-2', 'preview must not advance the placement sequence');
  const freeDrop = incoming('vulpix', 1, 3, 3);
  const free = previewBagDrop(bag, freeDrop);
  assert.ok(free.ok && free.kind === 'placed');
  assert.notEqual(free.item, freeDrop);
});

test('unlocked direct drops and moves across the source footprint agree with committed placement', () => {
  const bag = new BagGrid();
  assert.equal(assertMatchesCommit(bag, incoming('pikachu', 1, 3, 1)).kind, 'placed');
  const source = place(bag, 'charmander', 2, 2, 1);
  const result = assertMatchesCommit(bag, { ...source, y: 2 });
  assert.ok(result.ok && result.kind === 'placed');
  assert.equal(result.item.uid, source.uid);
  assert.deepEqual({ x: source.x, y: source.y }, { x: 2, y: 1 });
});

test('locked or off-board incoming cells reject even when the footprint overlaps a matching unit', () => {
  const bag = new BagGrid();
  place(bag, 'lapras', 1, 4, 0);
  for (const drop of [incoming('lapras', 1, 5, 0), incoming('charmander', 1, -1, 0), incoming('pikachu', 1, 2, 5)]) {
    assert.deepEqual(assertMatchesCommit(bag, drop), { ok: false, reason: '存在未解锁格子。' });
  }
  bag.unlockCells([{ x: 6, y: 0 }, { x: 6, y: 1 }, { x: 5, y: 1 }]);
  const unlocked = assertMatchesCommit(bag, incoming('lapras', 1, 5, 0));
  assert.ok(unlocked.ok && unlocked.kind === 'merged');
});

test('overlapping two owners rejects even if both are matching units', () => {
  const bag = new BagGrid();
  place(bag, 'charmander', 2, 2, 0);
  place(bag, 'charmander', 2, 2, 2);
  const result = assertMatchesCommit(bag, incoming('charmander', 2, 2, 1));
  assert.equal(result.ok, false);
  assert.match(result.reason, /占用/);
});

test('a matching target plus another occupied cell cannot advertise a merge', () => {
  const bag = new BagGrid();
  place(bag, 'charmander', 2, 2, 0);
  place(bag, 'charcoal', 1, 2, 2, 'relic');
  const result = assertMatchesCommit(bag, incoming('charmander', 2, 2, 1));
  assert.equal(result.ok, false);
});

test('merge requires matching unit kind, definition, tier, and a tier below three', () => {
  const cases = [
    ['charmander', 1, 'unit', 'vulpix', 1, 'unit'],
    ['charmander', 1, 'unit', 'charmander', 2, 'unit'],
    ['charmander', 1, 'unit', 'charcoal', 1, 'relic'],
    ['charcoal', 1, 'relic', 'charcoal', 1, 'relic'],
    ['charmander', 3, 'unit', 'charmander', 3, 'unit'],
  ];
  for (const [targetId, targetTier, targetKind, sourceId, sourceTier, sourceKind] of cases) {
    const bag = new BagGrid();
    place(bag, targetId, targetTier, 2, 0, targetKind);
    const result = assertMatchesCommit(bag, incoming(sourceId, sourceTier, 2, 0, sourceKind));
    assert.equal(result.ok, false);
    assert.match(result.reason, /占用/);
  }
});

test('evolution can reuse both target and vacated source cells on a full board', () => {
  const bag = new BagGrid();
  const target = place(bag, 'charmander', 1, 1, 0);
  const source = place(bag, 'charmander', 1, 1, 1);
  fillWithRelics(bag);
  const result = assertMatchesCommit(bag, { ...source, x: target.x, y: target.y });
  assert.ok(result.ok && result.kind === 'merged');
  assert.deepEqual(result.item, { ...target, tier: 2 });
  assert.equal(result.prevTier, 1);
  assert.equal(result.nextTier, 2);
  assert.equal(bag.getItems().length, 20);
});

test('matching overlap rejects if the evolved shape cannot fit anywhere', () => {
  const bag = new BagGrid();
  place(bag, 'charmander', 1, 2, 1);
  fillWithRelics(bag);
  const result = assertMatchesCommit(bag, incoming('charmander', 1, 2, 1));
  assert.deepEqual(result, { ok: false, reason: '进化后体型变大，周围没有足够空位。' });
});

test('evolution uses the same preferred anchor order before its whole-board fallback', () => {
  const bag = new BagGrid();
  place(bag, 'charmander', 1, 3, 1);
  place(bag, 'charcoal', 1, 3, 2, 'relic');
  const preferred = assertMatchesCommit(bag, incoming('charmander', 1, 3, 1));
  assert.ok(preferred.ok && preferred.kind === 'merged');
  assert.deepEqual({ x: preferred.item.x, y: preferred.item.y }, { x: 2, y: 1 });

  const crowded = new BagGrid();
  place(crowded, 'charmander', 1, 5, 3);
  fillWithRelics(crowded);
  const at = (x, y) => crowded.getItems().find(item => item.x === x && item.y === y);
  crowded.removeItem(at(1, 0).uid);
  crowded.removeItem(at(1, 1).uid);
  const fallback = assertMatchesCommit(crowded, incoming('charmander', 1, 5, 3));
  assert.ok(fallback.ok && fallback.kind === 'merged');
  assert.deepEqual({ x: fallback.item.x, y: fallback.item.y }, { x: 1, y: 0 });
});

test('all unit definitions and tiers match real placement across sparse and crowded boards', () => {
  const sparse = new BagGrid();
  place(sparse, 'charmander', 2, 2, 0);
  place(sparse, 'pikachu', 1, 4, 2);
  place(sparse, 'charcoal', 1, 3, 3, 'relic');
  const crowded = cloneBoard(sparse);
  crowded.unlockCells(Array.from({ length: 35 }, (_, i) => ({ x: i % 7, y: Math.floor(i / 7) })));
  fillWithRelics(crowded);
  const hole = crowded.getItems().find(item => item.x === 5 && item.y === 1);
  crowded.removeItem(hole.uid);

  for (const bag of [sparse, crowded]) {
    const drops = [
      ...bag.getItems().map(item => ({ ...item })),
      ...Object.keys(UNIT_DEFS).flatMap(defId => [1, 2, 3].map(tier => incoming(defId, tier, 0, 0))),
    ];
    for (const drop of drops) {
      for (let y = -1; y <= bag.rows; y++) {
        for (let x = -1; x <= bag.cols; x++) {
          assertMatchesCommit(bag, { ...drop, x, y });
        }
      }
    }
  }
});
