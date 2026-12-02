import { BUILDING_DEFS, RANK_SPECS } from './catalog';
import { PROFILE_VERSION } from './ManorSim';
import type { BuildingId, ManorProfile, SaveBundle } from './types';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function int(v: unknown, min: number, max: number, label: string): void {
  assert(typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max, `${label}无效`);
}

export function validateProfile(p: ManorProfile): void {
  assert(p && typeof p === 'object' && p.version === PROFILE_VERSION, '存档版本不兼容。');
  assert(p.skin === 'proto-pokemon' || p.skin === 'original-xianfu', '皮肤标识无效。');
  int(p.rank, 1, RANK_SPECS.length, '训练家段位');
  int(p.gold, 0, 1000000000, '金币');
  int(p.berries, 0, 10000000, '树果');
  int(p.stone, 0, 10000000, '晶石');

  assert(p.balls && typeof p.balls === 'object', '精灵球数据缺失。');
  int(p.balls.normal, 0, 100000, '精灵球');
  int(p.balls.great, 0, 100000, '超级球');
  int(p.balls.ultra, 0, 100000, '高级球');

  assert(p.buildings && typeof p.buildings === 'object', '庄园建筑缺失。');
  for (const id of Object.keys(BUILDING_DEFS) as BuildingId[]) {
    int(p.buildings[id], 0, BUILDING_DEFS[id].maxLevel, `建筑 ${id}`);
  }
  assert(Array.isArray(p.pets) && p.pets.length <= 500, '伙伴列表无效。');
  const seenUids = new Set<string>();
  const busyBuildings = new Set<BuildingId>();
  for (const pet of p.pets) {
    assert(typeof pet.uid === 'string' && pet.uid.length > 0 && !seenUids.has(pet.uid), '伙伴 UID 重复或无效。');
    seenUids.add(pet.uid);
    int(pet.tier, 1, 3, '伙伴阶数');
    int(pet.level, 1, 100, '伙伴等级');
    if (pet.assignedBuilding !== null) {
      assert(!busyBuildings.has(pet.assignedBuilding), '同一建筑不能重复派遣两位主力。');
      busyBuildings.add(pet.assignedBuilding);
    }
  }
}

export function serializeSave(profile: ManorProfile, now = Date.now()): string {
  validateProfile(profile);
  const bundle: SaveBundle = {
    version: PROFILE_VERSION,
    savedAt: now,
    profile: JSON.parse(JSON.stringify(profile)),
  };
  return JSON.stringify(bundle);
}

export function deserializeSave(raw: string): SaveBundle {
  assert(typeof raw === 'string' && raw.length > 2 && raw.length < 4000000, '存档文本无效。');
  const parsed = JSON.parse(raw, (key, val) => {
    assert(key !== '__proto__' && key !== 'prototype' && key !== 'constructor', '存档含非法字段。');
    return val;
  }) as SaveBundle;
  assert(parsed && typeof parsed === 'object' && parsed.version === PROFILE_VERSION, '存档格式不支持。');
  validateProfile(parsed.profile);
  return parsed;
}
