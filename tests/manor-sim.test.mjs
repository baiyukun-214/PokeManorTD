import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBattleRewards,
  assignWorker,
  attemptBreakthrough,
  collectJob,
  collectProduction,
  createProfile,
  getBattleBonuses,
  getBuildingRatePerMinute,
  performAltarTenPull,
  queueCraftBall,
  queueDojoTrain,
  speedupJobByAd,
  syncProduction,
  upgradeBuilding,
} from '../dist-test/core/index.js';

const T0 = 1800000000000;

test('ManorSim building upgrades enforce center tier lock and reflect visual stages', () => {
  const p = createProfile(T0);
  // Cannot upgrade farm to Lv.2 while center is Lv.1
  assert.throws(() => upgradeBuilding(p, 'farm', T0), /核心大殿/);

  const upCenter = upgradeBuilding(p, 'center', T0);
  assert.equal(upCenter.newLevel, 2);
  assert.equal(upCenter.visualStage, 2);

  // Give resources & upgrade farm to Lv.2
  p.gold += 500;
  p.stone += 10;
  p.berries += 10;
  const upFarm = upgradeBuilding(p, 'farm', T0);
  assert.equal(upFarm.newLevel, 2);
  assert.equal(upFarm.visualStage, 2);
});

test('ManorSim offline production respects affinity x1.5, cap & rejects backward clock rollback', () => {
  const p = createProfile(T0);
  // bulbasaur (grass) is assigned to farm -> 3 * 1.5 = 4.5 berries/min
  assert.equal(getBuildingRatePerMinute(p, 'farm'), 4.5);

  // Backward clock should yield 0 and keep clock safe
  syncProduction(p, T0 - 600000);
  assert.equal(p.accrued.berries, 0);

  // Forward 4 minutes -> 18 berries
  const res1 = collectProduction(p, 'farm', T0 + 240000, false);
  assert.equal(res1.amount, 18);

  // Ad double collect after 2 minutes -> 9 * 2 = 18
  const res2 = collectProduction(p, 'farm', T0 + 360000, true);
  assert.equal(res2.amount, 18);
  assert.equal(p.stats.adWatched, 1);
});

test('ManorSim workshop craft, dojo training evolution, breakthrough & battle bonuses', () => {
  const p = createProfile(T0);
  p.gold = 3000;
  p.stone = 50;
  p.berries = 50;

  // Build workshop & dojo
  upgradeBuilding(p, 'workshop', T0);
  upgradeBuilding(p, 'dojo', T0);

  // Assign fire affinity pet charmander to workshop -> halves craft duration
  assignWorker(p, 'workshop', 'pet-1', T0);
  const craftJob = queueCraftBall(p, 'great', T0);
  assert.equal(craftJob.readyAt - craftJob.startedAt, 12500);
  assert.throws(() => collectJob(p, craftJob.id, T0 + 5000), /尚未制作完成/);
  collectJob(p, craftJob.id, T0 + 13000);
  assert.equal(p.balls.great, 2);

  // Capture boss pet from battle & send to dojo training with Ad instant finish
  const added = applyBattleRewards(p, {
    gold: 200, stone: 4, berries: 5, kills: 15, clearedWaves: 5,
    capturedSpeciesIds: ['boss_viper'], victory: true,
  });
  assert.equal(added.length, 1);
  const trainJob = queueDojoTrain(p, added[0].uid, T0 + 20000);
  speedupJobByAd(p, trainJob.id, T0 + 20500);
  collectJob(p, trainJob.id, T0 + 20500);
  assert.equal(added[0].level, 2);

  // Rank breakthrough boosts battle bonuses
  const bBefore = getBattleBonuses(p);
  const bt = attemptBreakthrough(p);
  assert.equal(bt.newRank, 2);
  const bAfter = getBattleBonuses(p);
  assert.ok(bAfter.maxWallHpBonus > bBefore.maxWallHpBonus);
  assert.ok(bAfter.damageMult > bBefore.damageMult);
});

test('ManorSim performAltarTenPull grants real resources, great ball & recruits unowned pet', () => {
  const p = createProfile(T0, 'original-xianfu');
  const goldBefore = p.gold;
  const berriesBefore = p.berries;
  const stoneBefore = p.stone;
  const ballsBefore = p.balls.great;
  const petsBefore = p.pets.length;

  const res = performAltarTenPull(p, T0, { next: () => 0.1 });
  assert.equal(p.gold, goldBefore + res.gold);
  assert.equal(p.berries, berriesBefore + res.berries);
  assert.equal(p.stone, stoneBefore + res.stone);
  assert.equal(p.balls.great, ballsBefore + res.greatBalls);
  assert.equal(p.pets.length, petsBefore + 1);
  assert.ok(res.newPet);
  assert.equal(p.stats.adWatched, 1);
  assert.equal(p.adFlags.dailyTenPullDate, new Date(T0).toISOString().slice(0, 10));
});
