import test from 'node:test';
import assert from 'node:assert/strict';
import { BagGrid } from '../dist-test/core/index.js';

test('BagGrid initializes 5x4 center unlocked (20 cells) and rejects outer locked wing before unlock', () => {
  const bag = new BagGrid();
  assert.equal(bag.getUnlockedCount(), 20);
  assert.equal(bag.canPlace('unit', 'charmander', 1, 1, 0), true);
  assert.equal(bag.canPlace('unit', 'charmander', 1, 0, 0), false);
  const unlocked = bag.unlockNextWing(2);
  assert.equal(unlocked.length, 2);
  assert.equal(bag.getUnlockedCount(), 22);
  assert.equal(bag.canPlace('unit', 'charmander', 1, 0, 0), true);
});

test('BagGrid merges two matching units into next tier & auto-fits larger evolved shape', () => {
  const bag = new BagGrid();
  const r1 = bag.placeNewOrMerge('unit', 'charmander', 1, 2, 1);
  assert.equal(r1.ok, true);
  assert.equal(r1.kind, 'placed');

  // Drop identical tier-1 charmander on top of (2,1) -> evolves to tier 2 (1x2 shape)
  const r2 = bag.placeNewOrMerge('unit', 'charmander', 1, 2, 1);
  assert.equal(r2.ok, true);
  assert.equal(r2.kind, 'merged');
  if (r2.ok && r2.kind === 'merged') {
    assert.equal(r2.prevTier, 1);
    assert.equal(r2.nextTier, 2);
    assert.equal(r2.vfx, 'merge_evolve');
  }
  assert.equal(bag.getItems().length, 1);

  // Build another tier 2 and merge into tier 3 (2x2 Charizard!)
  const r3 = bag.placeNewOrMerge('unit', 'charmander', 2, 4, 1);
  assert.equal(r3.ok, true);
  assert.ok(r3.ok && r3.kind === 'placed');
  const r4 = bag.placeOrMerge({ ...r3.item, x: 2, y: 1 });
  assert.equal(r4.ok, true);
  assert.equal(r4.kind, 'merged');
  if (r4.ok && r4.kind === 'merged') {
    assert.equal(r4.nextTier, 3);
  }
  assert.equal(bag.getItems().length, 1);
  assert.equal(bag.getItems()[0].tier, 3);
});

test('BagGrid computes adjacent relic boost & same-archetype element resonance links', () => {
  const bag = new BagGrid();
  bag.placeNewOrMerge('unit', 'charmander', 1, 2, 1);
  bag.placeNewOrMerge('unit', 'vulpix', 1, 3, 1); // orthogonal fire neighbor!
  bag.placeNewOrMerge('relic', 'charcoal', 1, 2, 2); // orthogonal fire relic boosting charmander!

  const ev = bag.computeBoardStats();
  assert.equal(ev.units.length, 2);
  assert.ok(ev.links.some(l => l.reason === 'relic_boost' && l.element === 'fire'));
  assert.ok(ev.links.some(l => l.reason === 'element_resonance' && l.element === 'fire'));
  const char = ev.units.find(u => u.defId === 'charmander');
  assert.ok(char && char.burnStack >= 4, 'charcoal should add burn stacks to adjacent charmander');
  assert.ok(ev.totalDps > 20);
});
