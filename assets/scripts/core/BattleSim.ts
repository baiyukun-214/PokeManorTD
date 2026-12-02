import { BagGrid, type PlaceResult } from './BagGrid';
import { ENEMY_DEFS, RELIC_DEFS, STAGE_DEFS, TALENT_DEFS, UNIT_DEFS, typeEffectiveness } from './catalog';
import { SeededRng } from './rng';
import type {
  BagItem,
  BattleEvent,
  BattlePhase,
  BattleRewards,
  EnemyInstance,
  ManorBattleBonus,
  ShopOffer,
  StageDef,
  TalentDef,
} from './types';

export interface BattleConfig {
  readonly stageId: string;
  readonly seed?: number | string;
  readonly manorBonus?: ManorBattleBonus;
  readonly starterUnitId?: string;
}

export class BattleSim {
  readonly stage: StageDef;
  readonly bag = new BagGrid();
  readonly rng: SeededRng;
  readonly bonus: ManorBattleBonus;

  phase: BattlePhase = 'prep';
  wave = 1;
  gold = 0;
  wallHp = 100;
  maxWallHp = 100;
  surviveBandUsed = false;

  shop: ShopOffer[] = [];
  talents: TalentDef[] = [];
  talentChoices: TalentDef[] = [];
  enemies: EnemyInstance[] = [];

  private pendingSpawnQueue: { defId: string; delay: number }[] = [];
  private spawnElapsed = 0;
  private unitCds = new Map<string, number>();
  private dotTimer = 0;
  private enemySeq = 1;

  kills = 0;
  clearedWaves = 0;
  capturedSpeciesIds: string[] = [];
  pendingBossId: string | null = null;
  victory = false;
  settled = false;

  constructor(config: BattleConfig) {
    const stage = STAGE_DEFS[config.stageId];
    if (!stage) throw new Error(`Unknown stage: ${config.stageId}`);
    this.stage = stage;
    this.rng = new SeededRng(config.seed ?? Date.now());
    this.bonus = config.manorBonus ?? {
      maxWallHpBonus: 0,
      damageMult: 1,
      startGoldBonus: 0,
      captureBonus: 0,
    };
    this.maxWallHp = stage.baseWallHp + this.bonus.maxWallHpBonus;
    this.wallHp = this.maxWallHp;
    this.gold = stage.startGold + this.bonus.startGoldBonus;

    // Grant one starter unit placed at center of the 5x4 bag
    const starterId = config.starterUnitId && UNIT_DEFS[config.starterUnitId] ? config.starterUnitId : 'charmander';
    this.bag.placeNewOrMerge('unit', starterId, 1, 3, 1);
    this.rollShop(true);
  }

  evaluateBoard() {
    return this.bag.computeBoardStats(this.talents, this.bonus.damageMult);
  }

  rollShop(free = false): ShopOffer[] {
    if (this.phase !== 'prep') throw new Error('只能在备战阶段刷新商店。');
    if (!free) {
      if (this.gold < 2) throw new Error('晶币不足（刷新需要 2 晶币）。');
      this.gold -= 2;
    }
    const unitKeys = Object.keys(UNIT_DEFS);
    const relicKeys = Object.keys(RELIC_DEFS);
    const offers: ShopOffer[] = [];
    for (let i = 0; i < 3; i++) {
      const isRelic = i === 2 && this.rng.next() < 0.42;
      if (isRelic) {
        const defId = this.rng.pick(relicKeys);
        offers.push({ index: i, kind: 'relic', defId, cost: RELIC_DEFS[defId].cost, bought: false });
      } else {
        const defId = this.rng.pick(unitKeys);
        offers.push({ index: i, kind: 'unit', defId, cost: UNIT_DEFS[defId].cost, bought: false });
      }
    }
    this.shop = offers;
    return this.shop;
  }

  buyShopOffer(index: number, x?: number, y?: number): PlaceResult {
    if (this.phase !== 'prep') throw new Error('只能在备战阶段购买。');
    const offer = this.shop[index];
    if (!offer || offer.bought) throw new Error('商品不存在或已购买。');
    if (this.gold < offer.cost) throw new Error('晶币不足。');

    let tx = x;
    let ty = y;
    if (tx === undefined || ty === undefined) {
      const spot = this.bag.findMergeOrFreeSpot(offer.kind, offer.defId, 1);
      if (!spot) return { ok: false, reason: '背包已满，无法容纳更多伙伴或法宝。' };
      tx = spot.x;
      ty = spot.y;
    }

    const res = this.bag.placeNewOrMerge(offer.kind, offer.defId, 1, tx, ty);
    if (!res.ok) return res;
    this.gold -= offer.cost;
    offer.bought = true;
    return res;
  }

  estimateSellRefund(item: Pick<BagItem, 'kind' | 'defId' | 'tier'>): number {
    const baseCost =
      item.kind === 'unit'
        ? (UNIT_DEFS[item.defId]?.cost ?? 2)
        : (RELIC_DEFS[item.defId]?.cost ?? 2);
    return Math.max(1, Math.floor(baseCost * item.tier * 0.6));
  }

  sellBagItem(uid: string): { readonly item: BagItem; readonly refund: number } {
    if (this.phase !== 'prep') throw new Error('只能在备战阶段出售伙伴或法宝。');
    const items = this.bag.getItems();
    const target = items.find(i => i.uid === uid);
    if (!target) throw new Error('找不到要出售的物品。');
    if (target.kind === 'unit' && items.filter(i => i.kind === 'unit').length <= 1) {
      throw new Error('至少需保留 1 位出战伙伴。');
    }
    const removed = this.bag.removeItem(uid);
    if (!removed) throw new Error('找不到要出售的物品。');
    const refund = this.estimateSellRefund(removed);
    this.gold += refund;
    return { item: removed, refund };
  }

  startWave(): void {
    if (this.phase !== 'prep') throw new Error('当前不是备战阶段。');
    const waveCfg = this.stage.waves[this.wave - 1];
    if (!waveCfg) throw new Error('波次配置缺失。');

    this.enemies = [];
    this.pendingSpawnQueue = [];
    this.spawnElapsed = 0;
    this.dotTimer = 0;
    this.unitCds.clear();

    for (let i = 0; i < waveCfg.count; i++) {
      const defId = this.rng.pick(waveCfg.enemyIds);
      this.pendingSpawnQueue.push({ defId, delay: i * 0.75 });
    }
    if (waveCfg.bossId) {
      this.pendingSpawnQueue.push({ defId: waveCfg.bossId, delay: waveCfg.count * 0.75 + 0.5 });
    }
    this.phase = 'wave';
  }

  private spawnEnemy(defId: string): void {
    const def = ENEMY_DEFS[defId];
    if (!def) return;
    const scale = 1 + (this.wave - 1) * 0.22;
    const hp = Math.round(def.maxHp * scale);
    this.enemies.push({
      uid: `enemy-${this.enemySeq++}`,
      defId: def.id,
      types: def.types,
      hp,
      maxHp: hp,
      distance: 100,
      baseSpeed: def.speed,
      wallDamage: def.wallDamage,
      goldDrop: def.goldDrop,
      isBoss: !!def.isBoss,
      burnStacks: 0,
      poisonStacks: 0,
      slowTimer: 0,
      slowRatio: 0,
      shockTimer: 0,
    });
  }

  step(dt: number): BattleEvent[] {
    if (this.phase !== 'wave') return [];
    const delta = Math.max(0, Math.min(dt, 0.1));
    if (delta <= 0) return [];

    const events: BattleEvent[] = [];
    const board = this.evaluateBoard();

    // 1. Spawn scheduled enemies
    this.spawnElapsed += delta;
    while (this.pendingSpawnQueue.length && this.pendingSpawnQueue[0].delay <= this.spawnElapsed) {
      const next = this.pendingSpawnQueue.shift()!;
      this.spawnEnemy(next.defId);
    }

    // 2. Unit auto-fire
    for (const u of board.units) {
      const nextCd = (this.unitCds.get(u.uid) ?? 0) - delta;
      if (nextCd > 0) {
        this.unitCds.set(u.uid, nextCd);
        continue;
      }
      const inRange = this.enemies
        .filter(e => e.hp > 0 && e.distance <= u.range)
        .sort((a, b) => a.distance - b.distance);
      if (!inRange.length) {
        this.unitCds.set(u.uid, 0.05);
        continue;
      }

      this.unitCds.set(u.uid, u.cooldown);
      const primary = inRange[0];
      events.push({ type: 'unit_fire', unitUid: u.uid, targetUid: primary.uid, element: u.element });

      const targets = [primary];
      if (u.chainTargets > 1 && inRange.length > 1) {
        for (let k = 1; k < inRange.length && targets.length < u.chainTargets; k++) {
          targets.push(inRange[k]);
        }
      }

      targets.forEach((target, idx) => {
        const chainFalloff = idx === 0 ? 1 : 0.65;
        const mult = typeEffectiveness(u.element, target.types);
        const crit = this.rng.next() < u.critChance;
        const raw = u.damage * chainFalloff * mult * (crit ? 1.55 : 1);
        const dmg = Math.max(1, Math.round(raw));
        target.hp = Math.max(0, target.hp - dmg);

        events.push({
          type: 'hit',
          targetUid: target.uid,
          damage: dmg,
          crit,
          mult,
          element: u.element,
          hitstop: crit || mult >= 2,
          shake: crit && u.tier >= 2,
        });
        if (idx > 0) {
          events.push({ type: 'chain_arc', sourceUid: primary.uid, targetUid: target.uid, damage: dmg });
        }

        if (u.burnStack > 0) {
          target.burnStacks += u.burnStack;
          const fireMastery = this.talents.reduce((s, t) => s + (t.burnDetonateMult ?? 0), 1);
          if (target.burnStacks >= 6) {
            const burst = Math.round(target.burnStacks * 3.5 * fireMastery);
            target.burnStacks = 0;
            target.hp = Math.max(0, target.hp - burst);
            events.push({ type: 'burn_detonate', targetUid: target.uid, damage: burst });
          }
        }
        if (u.poisonStack > 0) target.poisonStacks += u.poisonStack;
        if (u.slowRatio > 0) {
          target.slowRatio = Math.max(target.slowRatio, u.slowRatio);
          target.slowTimer = 2.0;
        }
        if (u.element === 'electric') target.shockTimer = 0.25;
        if (u.lifestealRatio > 0 && this.wallHp < this.maxWallHp) {
          const healAmt = Math.max(1, Math.floor(dmg * u.lifestealRatio));
          this.wallHp = Math.min(this.maxWallHp, this.wallHp + healAmt);
        }
      });

      if (u.shieldHeal > 0 && this.wallHp < this.maxWallHp) {
        this.wallHp = Math.min(this.maxWallHp, this.wallHp + u.shieldHeal);
        events.push({ type: 'wall_heal', amount: u.shieldHeal, wallHp: this.wallHp });
      }
    }

    // 3. Burn & poison periodic tick every 0.5s
    this.dotTimer += delta;
    if (this.dotTimer >= 0.5) {
      this.dotTimer -= 0.5;
      const poisonMult = this.talents.reduce((s, t) => s + (t.poisonTickMult ?? 0), 1);
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (e.burnStacks > 0) e.hp = Math.max(0, e.hp - e.burnStacks);
        if (e.poisonStacks > 0) {
          const pdmg = Math.max(1, Math.round((e.poisonStacks * 1.4 + e.maxHp * 0.015) * poisonMult));
          e.hp = Math.max(0, e.hp - pdmg);
        }
      }
    }

    // 4. Advance surviving enemies & handle kills / wall collisions
    const alive: EnemyInstance[] = [];
    for (const e of this.enemies) {
      if (e.hp <= 0) {
        this.kills++;
        this.gold += e.goldDrop;
        events.push({ type: 'enemy_defeated', targetUid: e.uid, gold: e.goldDrop, isBoss: e.isBoss });
        if (e.isBoss) this.pendingBossId = e.defId;
        continue;
      }
      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - delta);
        if (e.slowTimer === 0) e.slowRatio = 0;
      }
      if (e.shockTimer > 0) {
        e.shockTimer = Math.max(0, e.shockTimer - delta);
        alive.push(e);
        continue;
      }
      const effSpeed = e.baseSpeed * (1 - e.slowRatio);
      e.distance -= effSpeed * delta;
      if (e.distance <= 0) {
        // Enemy strikes defense line
        if (e.wallDamage >= this.wallHp && board.surviveOnce && !this.surviveBandUsed) {
          this.surviveBandUsed = true;
          this.wallHp = 1;
        } else {
          this.wallHp = Math.max(0, this.wallHp - e.wallDamage);
        }
        events.push({ type: 'wall_hit', damage: e.wallDamage, wallHp: this.wallHp });
        if (!e.isBoss) continue; // regular mobs dissipate after striking wall; bosses bounce back
        e.distance = 22;
      }
      alive.push(e);
    }
    this.enemies = alive;

    if (this.wallHp <= 0) {
      this.phase = 'ko_rescue';
      return events;
    }

    // 5. Check wave clear
    if (this.pendingSpawnQueue.length === 0 && this.enemies.length === 0) {
      this.clearedWaves++;
      if (board.wallHealPerWave > 0 && this.wallHp < this.maxWallHp) {
        this.wallHp = Math.min(this.maxWallHp, this.wallHp + board.wallHealPerWave);
        events.push({ type: 'wall_heal', amount: board.wallHealPerWave, wallHp: this.wallHp });
      }
      events.push({ type: 'wave_clear', wave: this.wave });

      if (this.pendingBossId) {
        this.phase = 'boss_capture';
        return events;
      }
      if (this.wave >= this.stage.waves.length) {
        this.victory = true;
        this.phase = 'victory';
        return events;
      }
      this.rollTalentChoices();
      this.phase = 'talent';
    }

    return events;
  }

  private rollTalentChoices(): void {
    const pool = TALENT_DEFS.slice();
    const picks: TalentDef[] = [];
    while (picks.length < 3 && pool.length) {
      const idx = Math.floor(this.rng.next() * pool.length);
      picks.push(pool.splice(idx, 1)[0]);
    }
    this.talentChoices = picks;
  }

  private applyTalentEffect(t: TalentDef): void {
    this.talents.push(t);
    if (t.wallHeal) this.wallHp = Math.min(this.maxWallHp, this.wallHp + t.wallHeal);
    if (t.goldBonus) this.gold += t.goldBonus;
  }

  chooseTalent(index: number): TalentDef {
    if (this.phase !== 'talent') throw new Error('当前不是神通选择阶段。');
    const picked = this.talentChoices[index];
    if (!picked) throw new Error('无效的天赋选项。');
    this.applyTalentEffect(picked);
    this.advanceToNextPrep();
    return picked;
  }

  /** Douyin IAA ad placement: claim ALL 3 offered talents at once */
  claimAllTalentsByAd(): TalentDef[] {
    if (this.phase !== 'talent') throw new Error('当前不是神通选择阶段。');
    const claimed = this.talentChoices.slice();
    claimed.forEach(t => this.applyTalentEffect(t));
    this.advanceToNextPrep();
    return claimed;
  }

  /** Douyin IAA ad placement: full restore + thunder screen-clear when defense falls */
  reviveWithThunderByAd(): BattleEvent {
    if (this.phase !== 'ko_rescue') throw new Error('仅防线失守时可触发天雷复活。');
    this.wallHp = this.maxWallHp;
    let clearedCount = 0;
    for (const e of this.enemies) {
      if (!e.isBoss) {
        clearedCount++;
        this.kills++;
        this.gold += e.goldDrop;
      } else {
        e.hp = Math.max(1, Math.round(e.hp * 0.55));
        e.distance = Math.max(e.distance, 60);
      }
    }
    this.enemies = this.enemies.filter(e => e.isBoss);
    this.phase = 'wave';
    return { type: 'thunder_revive', clearedCount, wallHp: this.wallHp };
  }

  attemptBossCapture(ballMult = 1, guaranteedByAd = false): BattleEvent {
    if (this.phase !== 'boss_capture' || !this.pendingBossId) {
      throw new Error('当前没有待收服的领主。');
    }
    const rate = guaranteedByAd ? 1 : Math.min(0.95, (0.42 + this.bonus.captureBonus) * ballMult);
    const success = this.rng.next() < rate;
    const speciesId = this.pendingBossId;
    if (success) this.capturedSpeciesIds.push(speciesId);
    this.pendingBossId = null;

    if (this.wave >= this.stage.waves.length) {
      this.victory = true;
      this.phase = 'victory';
    } else {
      this.rollTalentChoices();
      this.phase = 'talent';
    }
    return { type: 'boss_capture', success, speciesId };
  }

  private advanceToNextPrep(): void {
    this.talentChoices = [];
    this.wave++;
    this.bag.unlockNextWing(2); // Automatically expand bag by 2 slots each wave!
    this.gold += 8 + this.wave * 2;
    this.phase = 'prep';
    this.rollShop(true);
  }

  /** Zero-loss settlement: even on defeat, player keeps partial rewards & any caught pets */
  settleRewards(): BattleRewards {
    if (this.settled) {
      return {
        gold: 0, stone: 0, berries: 0, kills: this.kills, clearedWaves: this.clearedWaves,
        capturedSpeciesIds: [], victory: this.victory,
      };
    }
    this.settled = true;
    this.phase = 'settled';
    const mult = this.victory ? 1 : 0.7;
    return {
      gold: Math.round((45 + this.kills * 7 + this.clearedWaves * 25 + this.gold * 2) * mult),
      stone: Math.max(1, Math.round((this.clearedWaves * 1.5 + (this.victory ? 3 : 0)) * mult)),
      berries: Math.max(1, Math.round((this.clearedWaves * 2 + (this.victory ? 4 : 0)) * mult)),
      kills: this.kills,
      clearedWaves: this.clearedWaves,
      capturedSpeciesIds: this.capturedSpeciesIds.slice(),
      victory: this.victory,
    };
  }
}
