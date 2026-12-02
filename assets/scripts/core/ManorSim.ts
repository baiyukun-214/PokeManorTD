import { BUILDING_DEFS, RANK_SPECS, UNIT_DEFS } from './catalog';
import { resolveUnitDisplay } from './SkinRegistry';
import type {
  BattleRewards,
  BuildingId,
  ManorBattleBonus,
  ManorJob,
  ManorPet,
  ManorProfile,
  SkinBundleId,
} from './types';

export const PROFILE_VERSION = 1;

export function createProfile(now = Date.now(), skin: SkinBundleId = 'proto-pokemon'): ManorProfile {
  return {
    version: PROFILE_VERSION,
    skin,
    rank: 1,
    gold: 260,
    berries: 12,
    stone: 6,
    balls: { normal: 6, great: 1, ultra: 0 },
    buildings: { center: 1, farm: 1, mine: 0, workshop: 0, dojo: 0, altar: 0 },
    productionClock: { center: now, farm: now, mine: now, workshop: now, dojo: now, altar: now },
    accrued: { berries: 0, stone: 0, gold: 0 },
    pets: [
      { uid: 'pet-1', defId: 'charmander', tier: 1, level: 1, exp: 0, assignedBuilding: null },
      { uid: 'pet-2', defId: 'bulbasaur', tier: 1, level: 1, exp: 0, assignedBuilding: 'farm' },
    ],
    jobs: [],
    jobCounter: 0,
    stats: { runs: 0, victories: 0, captures: 0, adWatched: 0 },
    adFlags: { lastSidebarDate: '', dailyTenPullDate: '' },
  };
}

export function isAffinityPet(buildingId: BuildingId, pet: ManorPet): boolean {
  const bDef = BUILDING_DEFS[buildingId];
  const uDef = UNIT_DEFS[pet.defId];
  if (!bDef || !uDef) return false;
  return uDef.types.some(t => bDef.affinityTypes.includes(t));
}

export function getBuildingRatePerMinute(profile: ManorProfile, id: BuildingId): number {
  const def = BUILDING_DEFS[id];
  const lv = profile.buildings[id] || 0;
  if (!def.ratePerMinute || lv <= 0) return 0;
  const base = def.ratePerMinute[lv] ?? 0;
  const worker = profile.pets.find(p => p.assignedBuilding === id);
  if (!worker) return base;
  return Number((base * (isAffinityPet(id, worker) ? 1.5 : 1.15)).toFixed(2));
}

/** Flush elapsed production safely (immune to backward system clock tampering) */
export function syncProduction(profile: ManorProfile, now = Date.now()): void {
  const producers: BuildingId[] = ['farm', 'mine', 'altar'];
  for (const id of producers) {
    const def = BUILDING_DEFS[id];
    const lv = profile.buildings[id] || 0;
    const last = profile.productionClock[id] ?? now;
    if (now <= last) continue; // Clock rollback protection
    if (lv > 0 && def.outputResource && def.storageCap) {
      const elapsedMin = (now - last) / 60000;
      const rate = getBuildingRatePerMinute(profile, id);
      const cap = def.storageCap[lv] ?? 0;
      const res = def.outputResource;
      profile.accrued[res] = Math.min(cap, profile.accrued[res] + elapsedMin * rate);
    }
    profile.productionClock[id] = now;
  }
}

export function collectProduction(
  profile: ManorProfile,
  id: BuildingId,
  now = Date.now(),
  doubleByAd = false
): { resource: 'berries' | 'stone' | 'gold'; amount: number } {
  const def = BUILDING_DEFS[id];
  if (!def.outputResource) throw new Error('该建筑没有可收获的离线产出。');
  if ((profile.buildings[id] || 0) <= 0) throw new Error('建筑尚未修复。');
  syncProduction(profile, now);

  const res = def.outputResource;
  const whole = Math.floor(profile.accrued[res]);
  if (whole <= 0) return { resource: res, amount: 0 };

  profile.accrued[res] -= whole; // preserve fractional sub-unit progress
  const gained = doubleByAd ? whole * 2 : whole;
  profile[res] += gained;
  if (doubleByAd) profile.stats.adWatched++;
  return { resource: res, amount: gained };
}

export function upgradeBuilding(
  profile: ManorProfile,
  id: BuildingId,
  now = Date.now()
): { buildingId: BuildingId; newLevel: number; visualStage: 1 | 2 | 3 } {
  syncProduction(profile, now);
  const def = BUILDING_DEFS[id];
  const current = profile.buildings[id] || 0;
  if (current >= def.maxLevel) throw new Error('该建筑已升至最高阶形态。');
  const nextLv = current + 1;
  if (id !== 'center' && nextLv > profile.buildings.center) {
    throw new Error(`需先将核心大殿升至 ${nextLv} 阶才能扩建此设施。`);
  }
  const cost = def.costs[nextLv];
  if (!cost) throw new Error('缺少升级配置。');
  if (profile.gold < cost.gold || profile.berries < cost.berries || profile.stone < cost.stone) {
    throw new Error('金币、树果或晶石不足。');
  }
  profile.gold -= cost.gold;
  profile.berries -= cost.berries;
  profile.stone -= cost.stone;
  profile.buildings[id] = nextLv;
  profile.productionClock[id] = now;
  return { buildingId: id, newLevel: nextLv, visualStage: nextLv as 1 | 2 | 3 };
}

export function assignWorker(profile: ManorProfile, id: BuildingId, petUid: string | null, now = Date.now()): void {
  if ((profile.buildings[id] || 0) <= 0) throw new Error('请先修复该建筑。');
  syncProduction(profile, now);

  for (const p of profile.pets) {
    if (p.assignedBuilding === id) p.assignedBuilding = null;
  }
  if (!petUid) return;

  const target = profile.pets.find(p => p.uid === petUid);
  if (!target) throw new Error('找不到指定的精灵伙伴。');
  const inTraining = profile.jobs.some(j => !j.collected && j.petUid === petUid);
  if (inTraining) throw new Error('该伙伴正在道馆特训中。');

  target.assignedBuilding = id;
}

export function queueCraftBall(profile: ManorProfile, ballTier: 'great' | 'ultra', now = Date.now()): ManorJob {
  const wsLv = profile.buildings.workshop || 0;
  if (wsLv <= 0) throw new Error('请先建造精灵球工坊。');
  if (ballTier === 'ultra' && wsLv < 2) throw new Error('需将工坊升至 2 阶才可打造高级球。');
  const active = profile.jobs.filter(j => !j.collected && j.kind === 'craft_ball');
  if (active.length >= wsLv) throw new Error('工坊锻造位已满。');

  const costGold = ballTier === 'ultra' ? 180 : 80;
  const costStone = ballTier === 'ultra' ? 3 : 1;
  if (profile.gold < costGold || profile.stone < costStone) throw new Error('材料或金币不足。');
  profile.gold -= costGold;
  profile.stone -= costStone;

  const worker = profile.pets.find(p => p.assignedBuilding === 'workshop');
  const baseMs = ballTier === 'ultra' ? 45000 : 25000;
  const speedFactor = worker && isAffinityPet('workshop', worker) ? 0.5 : 1;
  const duration = Math.round(baseMs * speedFactor);

  const job: ManorJob = {
    id: `job-${++profile.jobCounter}`,
    kind: 'craft_ball',
    buildingId: 'workshop',
    startedAt: now,
    readyAt: now + duration,
    ballTier,
    collected: false,
  };
  profile.jobs.push(job);
  return job;
}

export function queueDojoTrain(profile: ManorProfile, petUid: string, now = Date.now()): ManorJob {
  const dojoLv = profile.buildings.dojo || 0;
  if (dojoLv <= 0) throw new Error('请先建造特训道馆。');
  const pet = profile.pets.find(p => p.uid === petUid);
  if (!pet) throw new Error('找不到该精灵。');
  if (pet.assignedBuilding) throw new Error('正在打工的伙伴无法参加特训。');
  if (profile.jobs.some(j => !j.collected && j.petUid === petUid)) throw new Error('该伙伴已在特训中。');

  const costGold = 90;
  const costBerries = 3;
  if (profile.gold < costGold || profile.berries < costBerries) throw new Error('金币或树果不足。');
  profile.gold -= costGold;
  profile.berries -= costBerries;

  const job: ManorJob = {
    id: `job-${++profile.jobCounter}`,
    kind: 'train_pet',
    buildingId: 'dojo',
    startedAt: now,
    readyAt: now + 30000,
    petUid,
    collected: false,
  };
  profile.jobs.push(job);
  return job;
}

export function speedupJobByAd(profile: ManorProfile, jobId: string, now = Date.now()): ManorJob {
  const job = profile.jobs.find(j => j.id === jobId && !j.collected);
  if (!job) throw new Error('找不到进行中的任务。');
  (job as { readyAt: number }).readyAt = Math.min(job.readyAt, now);
  profile.stats.adWatched++;
  return job;
}

export function collectJob(profile: ManorProfile, jobId: string, now = Date.now()): ManorJob {
  const job = profile.jobs.find(j => j.id === jobId);
  if (!job || job.collected) throw new Error('任务不存在或已领取。');
  if (now < job.readyAt) throw new Error('尚未制作完成。');
  job.collected = true;

  if (job.kind === 'craft_ball' && job.ballTier) {
    profile.balls[job.ballTier] += 1;
  } else if (job.kind === 'train_pet' && job.petUid) {
    const pet = profile.pets.find(p => p.uid === job.petUid);
    if (pet) {
      pet.level++;
      if (pet.level >= 5 && pet.tier < 2) pet.tier = 2;
      if (pet.level >= 12 && pet.tier < 3) pet.tier = 3;
    }
  }
  return job;
}

/** ZaoHuaXianFu-style Realm / Rank Breakthrough at the Star Altar */
export function attemptBreakthrough(profile: ManorProfile): { newRank: number } {
  if (profile.rank >= RANK_SPECS.length) throw new Error('已达当前版本最高境界！');
  const nextSpec = RANK_SPECS[profile.rank]; // index = next rank - 1
  if (profile.buildings.center < nextSpec.requiredCenterLevel) {
    throw new Error(`需先将核心大殿升至 ${nextSpec.requiredCenterLevel} 阶。`);
  }
  if (profile.gold < nextSpec.costGold || profile.stone < nextSpec.costStone) {
    throw new Error('渡劫突破所需的金币或晶石不足。');
  }
  profile.gold -= nextSpec.costGold;
  profile.stone -= nextSpec.costStone;
  profile.rank = nextSpec.rank;
  return { newRank: profile.rank };
}

export function applyBattleRewards(profile: ManorProfile, rewards: BattleRewards): ManorPet[] {
  profile.stats.runs++;
  if (rewards.victory) profile.stats.victories++;
  profile.gold += rewards.gold;
  profile.stone += rewards.stone;
  profile.berries += rewards.berries;

  const addedPets: ManorPet[] = [];
  for (const speciesId of rewards.capturedSpeciesIds) {
    profile.stats.captures++;
    const uid = `pet-${profile.pets.length + addedPets.length + 1}-${profile.stats.captures}`;
    const newPet: ManorPet = {
      uid,
      defId: speciesId,
      tier: 1,
      level: 1,
      exp: 0,
      assignedBuilding: null,
    };
    profile.pets.push(newPet);
    addedPets.push(newPet);
  }
  return addedPets;
}

export function getBattleBonuses(profile: ManorProfile): ManorBattleBonus {
  const rankSpec = RANK_SPECS[Math.max(0, Math.min(RANK_SPECS.length - 1, profile.rank - 1))];
  const centerLv = profile.buildings.center || 1;
  const dojoLv = profile.buildings.dojo || 0;
  const altarLv = profile.buildings.altar || 0;
  const avgPetLv = profile.pets.length
    ? profile.pets.reduce((s, p) => s + p.level, 0) / profile.pets.length
    : 1;

  return {
    maxWallHpBonus: rankSpec.wallHpBonus + (centerLv - 1) * 35,
    damageMult: Number((1 + rankSpec.damageMultBonus + dojoLv * 0.08 + (avgPetLv - 1) * 0.02).toFixed(3)),
    startGoldBonus: centerLv >= 2 ? 4 : 0,
    captureBonus: Number((altarLv * 0.06).toFixed(3)),
  };
}

export interface TenPullResult {
  readonly gold: number;
  readonly berries: number;
  readonly stone: number;
  readonly greatBalls: number;
  readonly newPet: ManorPet | null;
  readonly summary: string;
}

/** 仙坛祈愿十连真实结算：发放金币/树果/晶石/超级球并优先招募尚未拥有的 1 阶伙伴 */
export function performAltarTenPull(
  profile: ManorProfile,
  now = Date.now(),
  rng?: { next(): number },
): TenPullResult {
  const gold = 140;
  const berries = 5;
  const stone = 3;
  const greatBalls = 1;

  profile.gold += gold;
  profile.berries += berries;
  profile.stone += stone;
  profile.balls.great += greatBalls;
  profile.stats.adWatched++;
  profile.adFlags.dailyTenPullDate = new Date(now).toISOString().slice(0, 10);

  const owned = new Set(profile.pets.map(p => p.defId));
  const allUnits = Object.keys(UNIT_DEFS);
  const pool = allUnits.filter(id => !owned.has(id));
  const candidates = pool.length > 0 ? pool : allUnits;
  let newPet: ManorPet | null = null;

  if (candidates.length > 0) {
    const roll = rng ? rng.next() : Math.random();
    const idx = Math.max(0, Math.min(candidates.length - 1, Math.floor(roll * candidates.length)));
    const defId = candidates[idx];
    newPet = {
      uid: `pet-${profile.pets.length + 1}-${profile.stats.adWatched}`,
      defId,
      tier: 1,
      level: 1,
      exp: 0,
      assignedBuilding: null,
    };
    profile.pets.push(newPet);
  }

  const petText = newPet
    ? `，招募伙伴【${resolveUnitDisplay(newPet.defId, 1, profile.skin).name}】`
    : '';
  const summary = `祈愿成功：金币+${gold} 树果+${berries} 晶石+${stone} 超级球+${greatBalls}${petText}`;
  return { gold, berries, stone, greatBalls, newPet, summary };
}

export function switchSkin(profile: ManorProfile, skin: SkinBundleId): void {
  profile.skin = skin;
}
