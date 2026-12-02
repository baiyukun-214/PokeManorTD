import test from 'node:test';
import assert from 'node:assert/strict';
import { BattleSim } from '../dist-test/core/index.js';
import { dispatchBattleEventsToView } from '../dist-test/view/ViewBridge.js';

test('BattleSim deterministic shop, wave clear, talent 3-pick, bag expansion & settlement', () => {
  const b1 = new BattleSim({ stageId: 'stage_1', seed: 'TD-DEMO-42', starterUnitId: 'pikachu' });
  const b2 = new BattleSim({ stageId: 'stage_1', seed: 'TD-DEMO-42', starterUnitId: 'pikachu' });
  assert.deepEqual(b1.shop.map(s => s.defId), b2.shop.map(s => s.defId));

  // Buy affordable units in prep
  const affordableIdx = b1.shop.findIndex(o => o.cost <= b1.gold);
  assert.ok(affordableIdx >= 0);
  const bought = b1.buyShopOffer(affordableIdx);
  assert.equal(bought.ok, true);

  b1.startWave();
  assert.equal(b1.phase, 'wave');

  const hitEvents = [];
  const viewCalls = [];
  const mockView = {
    playUnitFire: () => viewCalls.push('fire'),
    playHitFeedback: () => viewCalls.push('hit'),
    playChainArc: () => viewCalls.push('arc'),
    playMergeEvolve: () => {},
    syncSynergyLines: () => {},
    playWallFeedback: () => viewCalls.push('wall'),
  };

  for (let i = 0; i < 600 && b1.phase === 'wave'; i++) {
    const ev = b1.step(0.1);
    hitEvents.push(...ev);
    dispatchBattleEventsToView(ev, mockView);
  }

  assert.ok(viewCalls.includes('fire') && viewCalls.includes('hit'), 'view bridge should receive fire & hit events');
  assert.equal(b1.phase, 'talent', 'clearing wave 1 should enter 3-pick talent phase');
  assert.equal(b1.talentChoices.length, 3);

  const unlockedBefore = b1.bag.getUnlockedCount();
  b1.chooseTalent(0);
  assert.equal(b1.phase, 'prep');
  assert.equal(b1.wave, 2);
  assert.equal(b1.bag.getUnlockedCount(), unlockedBefore + 2, 'clearing a wave should unlock 2 extra bag slots');
});

test('BattleSim IAA placements: claimAllTalentsByAd, thunder revive & guaranteed boss capture', () => {
  const sim = new BattleSim({ stageId: 'stage_1', seed: 'IAA-TEST', starterUnitId: 'charmander' });
  // Advance to wave 5 boss setup directly via deterministic progression
  sim.bag.placeNewOrMerge('unit', 'charmander', 3, 1, 1);
  sim.bag.placeNewOrMerge('unit', 'pikachu', 3, 3, 1);

  // Test ko_rescue + thunder revive
  sim.startWave();
  sim.step(0.1);
  sim.wallHp = 0;
  sim.phase = 'ko_rescue';
  const reviveEv = sim.reviveWithThunderByAd();
  assert.equal(reviveEv.type, 'thunder_revive');
  assert.equal(sim.wallHp, sim.maxWallHp);
  assert.equal(sim.phase, 'wave');

  // Clear wave 1 & claim all 3 talents by Ad
  for (let i = 0; i < 400 && sim.phase === 'wave'; i++) sim.step(0.1);
  assert.equal(sim.phase, 'talent');
  const claimed = sim.claimAllTalentsByAd();
  assert.equal(claimed.length, 3);
  assert.equal(sim.talents.length, 3);

  // Simulate wave 5 boss capture & settlement
  sim.wave = 5;
  sim.startWave();
  for (let i = 0; i < 800 && sim.phase === 'wave'; i++) sim.step(0.1);
  assert.equal(sim.phase, 'boss_capture');
  const capEv = sim.attemptBossCapture(1, true);
  assert.equal(capEv.type, 'boss_capture');
  if (capEv.type === 'boss_capture') assert.equal(capEv.success, true);
  assert.equal(sim.phase, 'victory');

  const rewards = sim.settleRewards();
  assert.equal(rewards.victory, true);
  assert.ok(rewards.capturedSpeciesIds.length >= 1);
  assert.ok(rewards.gold > 50);
});

test('BattleSim sellBagItem refunds gold in prep, protects last unit & rejects wave phase', () => {
  const sim = new BattleSim({ stageId: 'stage_1', seed: 'SELL-TEST', starterUnitId: 'charmander' });
  const initialUnits = sim.bag.getItems().filter(i => i.kind === 'unit');
  assert.equal(initialUnits.length, 1);

  assert.throws(() => sim.sellBagItem(initialUnits[0].uid), /至少需保留 1 位出战伙伴/);

  const relicRes = sim.bag.placeNewOrMerge('relic', 'charcoal', 1, 1, 0);
  assert.equal(relicRes.ok, true);
  const unitRes = sim.bag.placeNewOrMerge('unit', 'pikachu', 1, 2, 0);
  assert.equal(unitRes.ok, true);

  const goldBefore = sim.gold;
  const soldUnit = sim.sellBagItem(unitRes.item.uid);
  assert.equal(soldUnit.refund, sim.estimateSellRefund(unitRes.item));
  assert.equal(sim.gold, goldBefore + soldUnit.refund);

  sim.startWave();
  assert.throws(() => sim.sellBagItem(relicRes.item.uid), /只能在备战阶段出售/);
});
