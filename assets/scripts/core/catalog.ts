import type {
  BuildingDef,
  BuildingId,
  CellOffset,
  ElementType,
  EnemyDef,
  RelicDef,
  StageDef,
  TalentDef,
  UnitDef,
} from './types';

export const SHAPE_1X1: readonly CellOffset[] = [{ dx: 0, dy: 0 }];
export const SHAPE_1X2: readonly CellOffset[] = [{ dx: 0, dy: 0 }, { dx: 0, dy: 1 }];
export const SHAPE_2X1: readonly CellOffset[] = [{ dx: 0, dy: 0 }, { dx: 1, dy: 0 }];
export const SHAPE_2X2: readonly CellOffset[] = [
  { dx: 0, dy: 0 }, { dx: 1, dy: 0 },
  { dx: 0, dy: 1 }, { dx: 1, dy: 1 },
];

const TYPE_CHART: Partial<Record<ElementType, Partial<Record<ElementType, number>>>> = {
  fire: { grass: 2, bug: 2, ice: 2, steel: 2, water: 0.5, fire: 0.5, rock: 0.5, dragon: 0.5 },
  water: { fire: 2, ground: 2, rock: 2, water: 0.5, grass: 0.5, dragon: 0.5 },
  grass: { water: 2, ground: 2, rock: 2, fire: 0.5, grass: 0.5, poison: 0.5, flying: 0.5, bug: 0.5, dragon: 0.5, steel: 0.5 },
  electric: { water: 2, flying: 2, grass: 0.5, electric: 0.5, dragon: 0.5, ground: 0.25 },
  poison: { grass: 2, fairy: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0.25 },
  ice: { grass: 2, ground: 2, flying: 2, dragon: 2, fire: 0.5, water: 0.5, ice: 0.5, steel: 0.5 },
};

export function typeEffectiveness(atk: ElementType, defenders: readonly ElementType[]): number {
  const row = TYPE_CHART[atk];
  if (!row) return 1;
  let mult = 1;
  for (const def of defenders) {
    mult *= row[def] ?? 1;
  }
  return mult;
}

/** 12 core evolution lines covering 4 primary tactical build archetypes */
export const UNIT_DEFS: Readonly<Record<string, UnitDef>> = {
  charmander: {
    id: 'charmander', archetype: 'fire', types: ['fire'], trait: 'burn', cost: 4,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 14, cooldown: 1.1, range: 78, critChance: 0.1, burnStack: 2 },
      { tier: 2, shape: SHAPE_1X2, baseDamage: 32, cooldown: 0.95, range: 86, critChance: 0.14, burnStack: 4 },
      { tier: 3, shape: SHAPE_2X2, baseDamage: 74, cooldown: 0.8, range: 96, critChance: 0.2, burnStack: 8 },
    ],
  },
  vulpix: {
    id: 'vulpix', archetype: 'fire', types: ['fire'], trait: 'burn', cost: 3,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 11, cooldown: 1.0, range: 80, critChance: 0.12, burnStack: 3 },
      { tier: 2, shape: SHAPE_1X2, baseDamage: 26, cooldown: 0.85, range: 88, critChance: 0.16, burnStack: 6 },
      { tier: 3, shape: SHAPE_2X1, baseDamage: 56, cooldown: 0.72, range: 95, critChance: 0.22, burnStack: 10 },
    ],
  },
  growlithe: {
    id: 'growlithe', archetype: 'fire', types: ['fire'], trait: 'burn', cost: 4,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 15, cooldown: 1.15, range: 72, critChance: 0.15, burnStack: 2 },
      { tier: 2, shape: SHAPE_2X1, baseDamage: 34, cooldown: 0.98, range: 80, critChance: 0.2, burnStack: 4 },
      { tier: 3, shape: SHAPE_2X2, baseDamage: 72, cooldown: 0.85, range: 90, critChance: 0.25, burnStack: 7 },
    ],
  },
  pikachu: {
    id: 'pikachu', archetype: 'electric', types: ['electric'], trait: 'chain', cost: 4,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 12, cooldown: 0.95, range: 84, critChance: 0.14, chainTargets: 2 },
      { tier: 2, shape: SHAPE_1X2, baseDamage: 28, cooldown: 0.8, range: 92, critChance: 0.18, chainTargets: 4 },
      { tier: 3, shape: SHAPE_2X1, baseDamage: 62, cooldown: 0.68, range: 98, critChance: 0.24, chainTargets: 6 },
    ],
  },
  magnemite: {
    id: 'magnemite', archetype: 'electric', types: ['electric', 'steel'], trait: 'chain', cost: 3,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 10, cooldown: 1.05, range: 86, critChance: 0.1, chainTargets: 3 },
      { tier: 2, shape: SHAPE_2X1, baseDamage: 25, cooldown: 0.88, range: 94, critChance: 0.15, chainTargets: 5 },
      { tier: 3, shape: SHAPE_2X2, baseDamage: 58, cooldown: 0.74, range: 100, critChance: 0.2, chainTargets: 7 },
    ],
  },
  mareep: {
    id: 'mareep', archetype: 'electric', types: ['electric'], trait: 'chain', cost: 3,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 11, cooldown: 1.0, range: 82, critChance: 0.12, chainTargets: 2 },
      { tier: 2, shape: SHAPE_1X2, baseDamage: 26, cooldown: 0.86, range: 90, critChance: 0.16, chainTargets: 4 },
      { tier: 3, shape: SHAPE_2X2, baseDamage: 60, cooldown: 0.72, range: 98, critChance: 0.22, chainTargets: 6 },
    ],
  },
  bulbasaur: {
    id: 'bulbasaur', archetype: 'grass', types: ['grass', 'poison'], trait: 'poison', cost: 4,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 12, cooldown: 1.08, range: 80, critChance: 0.08, poisonStack: 3 },
      { tier: 2, shape: SHAPE_1X2, baseDamage: 28, cooldown: 0.92, range: 88, critChance: 0.12, poisonStack: 6 },
      { tier: 3, shape: SHAPE_2X2, baseDamage: 64, cooldown: 0.78, range: 96, critChance: 0.18, poisonStack: 11 },
    ],
  },
  ekans: {
    id: 'ekans', archetype: 'grass', types: ['poison'], trait: 'poison', cost: 3,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 10, cooldown: 0.96, range: 78, critChance: 0.12, poisonStack: 4 },
      { tier: 2, shape: SHAPE_1X2, baseDamage: 24, cooldown: 0.84, range: 86, critChance: 0.16, poisonStack: 7 },
      { tier: 3, shape: SHAPE_2X1, baseDamage: 52, cooldown: 0.72, range: 94, critChance: 0.22, poisonStack: 12 },
    ],
  },
  oddish: {
    id: 'oddish', archetype: 'grass', types: ['grass', 'poison'], trait: 'poison', cost: 3,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 10, cooldown: 1.02, range: 82, critChance: 0.1, poisonStack: 3 },
      { tier: 2, shape: SHAPE_1X2, baseDamage: 24, cooldown: 0.88, range: 88, critChance: 0.14, poisonStack: 6 },
      { tier: 3, shape: SHAPE_2X2, baseDamage: 56, cooldown: 0.75, range: 96, critChance: 0.2, poisonStack: 11 },
    ],
  },
  squirtle: {
    id: 'squirtle', archetype: 'water', types: ['water'], trait: 'slow', cost: 4,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 13, cooldown: 1.06, range: 82, critChance: 0.1, slowRatio: 0.28, shieldHeal: 2 },
      { tier: 2, shape: SHAPE_1X2, baseDamage: 30, cooldown: 0.92, range: 90, critChance: 0.14, slowRatio: 0.38, shieldHeal: 5 },
      { tier: 3, shape: SHAPE_2X2, baseDamage: 68, cooldown: 0.78, range: 98, critChance: 0.2, slowRatio: 0.5, shieldHeal: 12 },
    ],
  },
  lapras: {
    id: 'lapras', archetype: 'water', types: ['water', 'ice'], trait: 'slow', cost: 5,
    tiers: [
      { tier: 1, shape: SHAPE_2X1, baseDamage: 18, cooldown: 1.18, range: 90, critChance: 0.12, slowRatio: 0.4, shieldHeal: 4 },
      { tier: 2, shape: SHAPE_2X2, baseDamage: 42, cooldown: 1.0, range: 98, critChance: 0.16, slowRatio: 0.52, shieldHeal: 9 },
      { tier: 3, shape: SHAPE_2X2, baseDamage: 86, cooldown: 0.85, range: 100, critChance: 0.24, slowRatio: 0.65, shieldHeal: 18 },
    ],
  },
  spheal: {
    id: 'spheal', archetype: 'water', types: ['ice', 'water'], trait: 'slow', cost: 3,
    tiers: [
      { tier: 1, shape: SHAPE_1X1, baseDamage: 11, cooldown: 1.04, range: 80, critChance: 0.1, slowRatio: 0.32, shieldHeal: 2 },
      { tier: 2, shape: SHAPE_2X1, baseDamage: 26, cooldown: 0.9, range: 88, critChance: 0.14, slowRatio: 0.42, shieldHeal: 6 },
      { tier: 3, shape: SHAPE_2X2, baseDamage: 58, cooldown: 0.76, range: 96, critChance: 0.2, slowRatio: 0.55, shieldHeal: 12 },
    ],
  },
};

/** 12 held relics creating adjacency synergy links in the bag */
export const RELIC_DEFS: Readonly<Record<string, RelicDef>> = {
  charcoal: { id: 'charcoal', shape: SHAPE_1X1, cost: 3, targetType: 'fire', damageMult: 0.32, burnBonus: 2 },
  'fire-stone': { id: 'fire-stone', shape: SHAPE_1X1, cost: 4, targetType: 'fire', hasteMult: 0.22, critBonus: 0.1 },
  magnet: { id: 'magnet', shape: SHAPE_1X1, cost: 3, targetType: 'electric', damageMult: 0.28, extraChain: 1 },
  'scope-lens': { id: 'scope-lens', shape: SHAPE_1X1, cost: 4, critBonus: 0.18 },
  'miracle-seed': { id: 'miracle-seed', shape: SHAPE_1X1, cost: 3, targetType: 'grass', damageMult: 0.3, poisonBonus: 2 },
  'toxic-orb': { id: 'toxic-orb', shape: SHAPE_1X1, cost: 4, targetType: 'poison', poisonBonus: 4 },
  'mystic-water': { id: 'mystic-water', shape: SHAPE_1X1, cost: 3, targetType: 'water', damageMult: 0.3, wallHealPerWave: 6 },
  leftovers: { id: 'leftovers', shape: SHAPE_1X1, cost: 4, wallHealPerWave: 14 },
  'lucky-egg': { id: 'lucky-egg', shape: SHAPE_1X1, cost: 4, expMult: 0.35 },
  'quick-claw': { id: 'quick-claw', shape: SHAPE_1X1, cost: 4, hasteMult: 0.2 },
  'focus-band': { id: 'focus-band', shape: SHAPE_1X1, cost: 5, surviveOnce: true },
  'shell-bell': { id: 'shell-bell', shape: SHAPE_1X1, cost: 4, lifestealRatio: 0.08 },
};

/** 12 wave roguelike talents for 3-pick upgrades */
export const TALENT_DEFS: readonly TalentDef[] = [
  { id: 't-haste-all', name: '疾风神韵', description: '全队攻击速度提升 15%', rarity: 'common', globalHasteMult: 0.15 },
  { id: 't-dmg-all', name: '聚灵强攻', description: '全队伤害提升 18%', rarity: 'common', globalDamageMult: 0.18 },
  { id: 't-crit-all', name: '锐眼聚焦', description: '全队暴击率提升 12%', rarity: 'common', critBonus: 0.12 },
  { id: 't-wall-heal', name: '翡翠护阵', description: '防线立即恢复 35 点耐久', rarity: 'common', wallHeal: 35 },
  { id: 't-gold-rush', name: '寻宝罗盘', description: '立即获得 12 枚局内晶币', rarity: 'common', goldBonus: 12 },
  { id: 't-fire-mastery', name: '离火燎原', description: '火系伙伴伤害 +32%', rarity: 'rare', targetArchetype: 'fire', globalDamageMult: 0.32 },
  { id: 't-burn-detonate', name: '红莲爆燃', description: '灼烧引爆伤害额外提升 50%', rarity: 'legend', targetArchetype: 'fire', burnDetonateMult: 0.5 },
  { id: 't-elec-chain', name: '九霄雷链', description: '电系弹射目标额外 +2', rarity: 'legend', targetArchetype: 'electric', extraChain: 2 },
  { id: 't-elec-mastery', name: '奔雷激荡', description: '电系攻速提升 24%', rarity: 'rare', targetArchetype: 'electric', globalHasteMult: 0.24 },
  { id: 't-grass-poison', name: '万毒噬心', description: '剧毒持续伤害翻倍', rarity: 'legend', targetArchetype: 'grass', poisonTickMult: 1.0 },
  { id: 't-grass-mastery', name: '青藤缠绕', description: '草毒伙伴伤害 +30%', rarity: 'rare', targetArchetype: 'grass', globalDamageMult: 0.3 },
  { id: 't-water-shield', name: '碧波重盾', description: '水冰流派伤害 +30% 且恢复防线 25', rarity: 'rare', targetArchetype: 'water', globalDamageMult: 0.3, wallHeal: 25 },
];

export const ENEMY_DEFS: Readonly<Record<string, EnemyDef>> = {
  slime_leaf: { id: 'slime_leaf', types: ['grass'], maxHp: 45, speed: 12, wallDamage: 12, goldDrop: 2 },
  bat_shadow: { id: 'bat_shadow', types: ['poison', 'flying'], maxHp: 38, speed: 17, wallDamage: 10, goldDrop: 2 },
  golem_rock: { id: 'golem_rock', types: ['rock', 'ground'], maxHp: 110, speed: 7.5, wallDamage: 18, goldDrop: 3 },
  imp_ember: { id: 'imp_ember', types: ['fire'], maxHp: 62, speed: 13.5, wallDamage: 14, goldDrop: 3 },
  boss_viper: { id: 'boss_viper', types: ['poison', 'dark'], maxHp: 420, speed: 6.5, wallDamage: 42, goldDrop: 20, isBoss: true },
  boss_drake: { id: 'boss_drake', types: ['fire', 'dragon'], maxHp: 680, speed: 6.0, wallDamage: 52, goldDrop: 30, isBoss: true },
};

export const STAGE_DEFS: Readonly<Record<string, StageDef>> = {
  stage_1: {
    id: 'stage_1',
    name: '翡翠山门试炼',
    requiredRank: 1,
    baseWallHp: 120,
    startGold: 12,
    waves: [
      { wave: 1, count: 5, enemyIds: ['slime_leaf', 'bat_shadow'] },
      { wave: 2, count: 7, enemyIds: ['slime_leaf', 'bat_shadow', 'imp_ember'] },
      { wave: 3, count: 8, enemyIds: ['bat_shadow', 'golem_rock', 'imp_ember'] },
      { wave: 4, count: 9, enemyIds: ['slime_leaf', 'golem_rock', 'imp_ember'] },
      { wave: 5, count: 6, enemyIds: ['bat_shadow', 'golem_rock'], bossId: 'boss_viper' },
    ],
  },
  stage_2: {
    id: 'stage_2',
    name: '雷鸣海岸秘境',
    requiredRank: 2,
    baseWallHp: 160,
    startGold: 15,
    waves: [
      { wave: 1, count: 7, enemyIds: ['bat_shadow', 'imp_ember'] },
      { wave: 2, count: 9, enemyIds: ['golem_rock', 'imp_ember'] },
      { wave: 3, count: 10, enemyIds: ['bat_shadow', 'golem_rock', 'imp_ember'] },
      { wave: 4, count: 12, enemyIds: ['golem_rock', 'imp_ember'] },
      { wave: 5, count: 8, enemyIds: ['imp_ember', 'golem_rock'], bossId: 'boss_drake' },
    ],
  },
};

/** 6 Manor buildings inspired by ZaoHuaXianFu (3 visual upgrade tiers each) */
export const BUILDING_DEFS: Readonly<Record<BuildingId, BuildingDef>> = {
  center: {
    id: 'center',
    maxLevel: 3,
    affinityTypes: ['water', 'fairy'],
    costs: {
      2: { gold: 240, berries: 6, stone: 4 },
      3: { gold: 650, berries: 16, stone: 12 },
    },
  },
  farm: {
    id: 'farm',
    maxLevel: 3,
    affinityTypes: ['grass', 'bug'],
    outputResource: 'berries',
    ratePerMinute: [0, 3, 6, 10],
    storageCap: [0, 24, 54, 100],
    costs: {
      1: { gold: 90, berries: 0, stone: 2 },
      2: { gold: 220, berries: 4, stone: 6 },
      3: { gold: 520, berries: 12, stone: 14 },
    },
  },
  mine: {
    id: 'mine',
    maxLevel: 3,
    affinityTypes: ['rock', 'ground', 'electric'],
    outputResource: 'stone',
    ratePerMinute: [0, 2, 4, 7],
    storageCap: [0, 18, 40, 80],
    costs: {
      1: { gold: 120, berries: 2, stone: 0 },
      2: { gold: 280, berries: 6, stone: 5 },
      3: { gold: 620, berries: 15, stone: 14 },
    },
  },
  workshop: {
    id: 'workshop',
    maxLevel: 3,
    affinityTypes: ['fire', 'steel'],
    costs: {
      1: { gold: 140, berries: 3, stone: 3 },
      2: { gold: 320, berries: 8, stone: 8 },
      3: { gold: 680, berries: 18, stone: 16 },
    },
  },
  dojo: {
    id: 'dojo',
    maxLevel: 3,
    affinityTypes: ['fighting', 'dragon'],
    costs: {
      1: { gold: 150, berries: 4, stone: 2 },
      2: { gold: 350, berries: 10, stone: 6 },
      3: { gold: 740, berries: 20, stone: 14 },
    },
  },
  altar: {
    id: 'altar',
    maxLevel: 3,
    affinityTypes: ['psychic', 'ghost'],
    outputResource: 'gold',
    ratePerMinute: [0, 18, 36, 65],
    storageCap: [0, 200, 480, 960],
    costs: {
      1: { gold: 180, berries: 5, stone: 5 },
      2: { gold: 420, berries: 12, stone: 12 },
      3: { gold: 880, berries: 24, stone: 22 },
    },
  },
};

export interface RankSpec {
  readonly rank: number;
  readonly requiredCenterLevel: number;
  readonly costGold: number;
  readonly costStone: number;
  readonly wallHpBonus: number;
  readonly damageMultBonus: number;
}

export const RANK_SPECS: readonly RankSpec[] = [
  { rank: 1, requiredCenterLevel: 1, costGold: 0, costStone: 0, wallHpBonus: 0, damageMultBonus: 0 },
  { rank: 2, requiredCenterLevel: 1, costGold: 220, costStone: 4, wallHpBonus: 30, damageMultBonus: 0.12 },
  { rank: 3, requiredCenterLevel: 2, costGold: 520, costStone: 10, wallHpBonus: 70, damageMultBonus: 0.28 },
  { rank: 4, requiredCenterLevel: 2, costGold: 980, costStone: 18, wallHpBonus: 120, damageMultBonus: 0.45 },
  { rank: 5, requiredCenterLevel: 3, costGold: 1680, costStone: 28, wallHpBonus: 200, damageMultBonus: 0.7 },
];
