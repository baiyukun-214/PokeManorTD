export type ElementType =
  | 'fire'
  | 'water'
  | 'grass'
  | 'electric'
  | 'poison'
  | 'ice'
  | 'normal'
  | 'ground'
  | 'rock'
  | 'steel'
  | 'dragon'
  | 'psychic'
  | 'ghost'
  | 'dark'
  | 'fairy'
  | 'flying'
  | 'fighting'
  | 'bug';

export type ArchetypeId = 'fire' | 'electric' | 'grass' | 'water';

export type TraitKind = 'burn' | 'chain' | 'poison' | 'slow' | 'pierce';

export type Tier = 1 | 2 | 3;

export interface CellOffset {
  readonly dx: number;
  readonly dy: number;
}

export interface UnitTierSpec {
  readonly tier: Tier;
  readonly shape: readonly CellOffset[];
  readonly baseDamage: number;
  readonly cooldown: number;
  readonly range: number;
  readonly critChance: number;
  readonly chainTargets?: number;
  readonly burnStack?: number;
  readonly poisonStack?: number;
  readonly slowRatio?: number;
  readonly shieldHeal?: number;
}

export interface UnitDef {
  readonly id: string;
  readonly archetype: ArchetypeId;
  readonly types: readonly ElementType[];
  readonly trait: TraitKind;
  readonly cost: number;
  readonly tiers: readonly [UnitTierSpec, UnitTierSpec, UnitTierSpec];
}

export interface RelicDef {
  readonly id: string;
  readonly shape: readonly CellOffset[];
  readonly cost: number;
  readonly targetType?: ElementType;
  readonly damageMult?: number;
  readonly hasteMult?: number;
  readonly critBonus?: number;
  readonly extraChain?: number;
  readonly burnBonus?: number;
  readonly poisonBonus?: number;
  readonly wallHealPerWave?: number;
  readonly lifestealRatio?: number;
  readonly surviveOnce?: boolean;
  readonly expMult?: number;
}

export interface TalentDef {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly rarity: 'common' | 'rare' | 'legend';
  readonly targetArchetype?: ArchetypeId;
  readonly globalDamageMult?: number;
  readonly globalHasteMult?: number;
  readonly critBonus?: number;
  readonly extraChain?: number;
  readonly burnDetonateMult?: number;
  readonly poisonTickMult?: number;
  readonly wallHeal?: number;
  readonly goldBonus?: number;
}

export type BagEntityKind = 'unit' | 'relic';

export interface BagItem {
  readonly uid: string;
  readonly kind: BagEntityKind;
  readonly defId: string;
  tier: Tier;
  x: number;
  y: number;
}

export interface SynergyLink {
  readonly fromUid: string;
  readonly toUid: string;
  readonly reason: 'relic_boost' | 'element_resonance';
  readonly element: ElementType;
}

export interface PlacedUnitStats {
  readonly uid: string;
  readonly defId: string;
  readonly tier: Tier;
  readonly element: ElementType;
  readonly damage: number;
  readonly cooldown: number;
  readonly dps: number;
  readonly range: number;
  readonly critChance: number;
  readonly chainTargets: number;
  readonly burnStack: number;
  readonly poisonStack: number;
  readonly slowRatio: number;
  readonly shieldHeal: number;
  readonly lifestealRatio: number;
}

export interface BoardEvaluation {
  readonly units: readonly PlacedUnitStats[];
  readonly links: readonly SynergyLink[];
  readonly totalDps: number;
  readonly wallHealPerWave: number;
  readonly surviveOnce: boolean;
  readonly expMult: number;
}

export interface EnemyDef {
  readonly id: string;
  readonly types: readonly ElementType[];
  readonly maxHp: number;
  readonly speed: number;
  readonly wallDamage: number;
  readonly goldDrop: number;
  readonly isBoss?: boolean;
}

export interface EnemyInstance {
  readonly uid: string;
  readonly defId: string;
  readonly types: readonly ElementType[];
  hp: number;
  maxHp: number;
  distance: number; // 100 -> 0 approaching defense line
  readonly baseSpeed: number;
  readonly wallDamage: number;
  readonly goldDrop: number;
  readonly isBoss: boolean;
  burnStacks: number;
  poisonStacks: number;
  slowTimer: number;
  slowRatio: number;
  shockTimer: number;
}

export type BattlePhase = 'prep' | 'wave' | 'talent' | 'boss_capture' | 'ko_rescue' | 'victory' | 'settled';

export interface ShopOffer {
  readonly index: number;
  readonly kind: BagEntityKind;
  readonly defId: string;
  readonly cost: number;
  bought: boolean;
}

export type BattleEvent =
  | { type: 'unit_fire'; unitUid: string; targetUid: string; element: ElementType }
  | { type: 'hit'; targetUid: string; damage: number; crit: boolean; mult: number; element: ElementType; hitstop: boolean; shake: boolean }
  | { type: 'chain_arc'; sourceUid: string; targetUid: string; damage: number }
  | { type: 'burn_detonate'; targetUid: string; damage: number }
  | { type: 'enemy_defeated'; targetUid: string; gold: number; isBoss: boolean }
  | { type: 'wall_hit'; damage: number; wallHp: number }
  | { type: 'wall_heal'; amount: number; wallHp: number }
  | { type: 'wave_clear'; wave: number }
  | { type: 'boss_capture'; success: boolean; speciesId: string }
  | { type: 'thunder_revive'; clearedCount: number; wallHp: number };

export interface ManorBattleBonus {
  readonly maxWallHpBonus: number;
  readonly damageMult: number;
  readonly startGoldBonus: number;
  readonly captureBonus: number;
}

export interface BattleRewards {
  readonly gold: number;
  readonly stone: number;
  readonly berries: number;
  readonly kills: number;
  readonly clearedWaves: number;
  readonly capturedSpeciesIds: readonly string[];
  readonly victory: boolean;
}

export interface StageWaveConfig {
  readonly wave: number;
  readonly count: number;
  readonly enemyIds: readonly string[];
  readonly bossId?: string;
}

export interface StageDef {
  readonly id: string;
  readonly name: string;
  readonly requiredRank: number;
  readonly baseWallHp: number;
  readonly startGold: number;
  readonly waves: readonly StageWaveConfig[];
}

export type BuildingId = 'center' | 'farm' | 'workshop' | 'mine' | 'dojo' | 'altar';

export interface BuildingCost {
  readonly gold: number;
  readonly berries: number;
  readonly stone: number;
}

export interface BuildingDef {
  readonly id: BuildingId;
  readonly maxLevel: 1 | 2 | 3;
  readonly affinityTypes: readonly ElementType[];
  readonly costs: Readonly<Record<number, BuildingCost>>;
  readonly outputResource?: 'berries' | 'stone' | 'gold';
  readonly ratePerMinute?: readonly [number, number, number, number]; // idx = level 0..3
  readonly storageCap?: readonly [number, number, number, number];
}

export interface ManorPet {
  readonly uid: string;
  readonly defId: string;
  tier: Tier;
  level: number;
  exp: number;
  assignedBuilding: BuildingId | null;
}

export type JobKind = 'craft_ball' | 'train_pet';

export interface ManorJob {
  readonly id: string;
  readonly kind: JobKind;
  readonly buildingId: BuildingId;
  readonly startedAt: number;
  readonly readyAt: number;
  readonly ballTier?: 'great' | 'ultra';
  readonly petUid?: string;
  collected: boolean;
}

export interface ManorProfile {
  readonly version: number;
  skin: SkinBundleId;
  rank: number; // 1..5 Cultivation / Trainer Realm Rank
  gold: number;
  berries: number;
  stone: number;
  balls: {
    normal: number;
    great: number;
    ultra: number;
  };
  buildings: Record<BuildingId, number>; // 0..3
  productionClock: Record<BuildingId, number>;
  accrued: Record<'berries' | 'stone' | 'gold', number>;
  pets: ManorPet[];
  jobs: ManorJob[];
  jobCounter: number;
  stats: {
    runs: number;
    victories: number;
    captures: number;
    adWatched: number;
  };
  adFlags: {
    lastSidebarDate: string;
    dailyTenPullDate: string;
  };
}

export type SkinBundleId = 'proto-pokemon' | 'original-xianfu';

export interface DisplayMeta {
  readonly name: string;
  readonly subtitle: string;
  readonly iconKey: string;
  readonly spineKey: string;
}

export interface SaveBundle {
  readonly version: number;
  readonly savedAt: number;
  readonly profile: ManorProfile;
}
