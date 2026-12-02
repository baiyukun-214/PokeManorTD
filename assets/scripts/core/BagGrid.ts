import { RELIC_DEFS, UNIT_DEFS } from './catalog';
import type {
  BagEntityKind,
  BagItem,
  BoardEvaluation,
  CellOffset,
  ElementType,
  PlacedUnitStats,
  SynergyLink,
  TalentDef,
  Tier,
} from './types';

export type PlaceResult =
  | { readonly ok: true; readonly kind: 'placed'; readonly item: BagItem }
  | { readonly ok: true; readonly kind: 'merged'; readonly item: BagItem; readonly prevTier: Tier; readonly nextTier: Tier; readonly vfx: 'merge_evolve' }
  | { readonly ok: false; readonly reason: string };

export class BagGrid {
  readonly cols = 7;
  readonly rows = 5;
  private readonly unlocked = new Set<string>();
  private readonly items: BagItem[] = [];
  private seq = 1;

  constructor() {
    // Center 5x4 (x: 1..5, y: 0..3) starts unlocked; outer wings unlock mid-run
    for (let y = 0; y < 4; y++) {
      for (let x = 1; x <= 5; x++) {
        this.unlocked.add(this.key(x, y));
      }
    }
  }

  private key(x: number, y: number): string {
    return `${x},${y}`;
  }

  isUnlocked(x: number, y: number): boolean {
    return this.unlocked.has(this.key(x, y));
  }

  getUnlockedCount(): number {
    return this.unlocked.size;
  }

  unlockCells(coords: readonly { x: number; y: number }[]): number {
    let added = 0;
    for (const c of coords) {
      if (c.x >= 0 && c.x < this.cols && c.y >= 0 && c.y < this.rows) {
        const k = this.key(c.x, c.y);
        if (!this.unlocked.has(k)) {
          this.unlocked.add(k);
          added++;
        }
      }
    }
    return added;
  }

  unlockNextWing(count = 2): { x: number; y: number }[] {
    const picked: { x: number; y: number }[] = [];
    for (let y = 0; y < this.rows && picked.length < count; y++) {
      for (let x = 0; x < this.cols && picked.length < count; x++) {
        if (!this.isUnlocked(x, y)) {
          this.unlocked.add(this.key(x, y));
          picked.push({ x, y });
        }
      }
    }
    return picked;
  }

  getItems(): readonly BagItem[] {
    return this.items;
  }

  shapeOf(kind: BagEntityKind, defId: string, tier: Tier): readonly CellOffset[] {
    if (kind === 'unit') {
      const def = UNIT_DEFS[defId];
      if (!def) throw new Error(`Unknown unit def: ${defId}`);
      return def.tiers[tier - 1].shape;
    }
    const relic = RELIC_DEFS[defId];
    if (!relic) throw new Error(`Unknown relic def: ${defId}`);
    return relic.shape;
  }

  occupiedCells(kind: BagEntityKind, defId: string, tier: Tier, x: number, y: number): { x: number; y: number }[] {
    return this.shapeOf(kind, defId, tier).map(o => ({ x: x + o.dx, y: y + o.dy }));
  }

  private buildCellOwnerMap(ignoreUid?: string): Map<string, BagItem> {
    const map = new Map<string, BagItem>();
    for (const it of this.items) {
      if (ignoreUid && it.uid === ignoreUid) continue;
      for (const c of this.occupiedCells(it.kind, it.defId, it.tier, it.x, it.y)) {
        map.set(this.key(c.x, c.y), it);
      }
    }
    return map;
  }

  canPlace(kind: BagEntityKind, defId: string, tier: Tier, x: number, y: number, ignoreUid?: string): boolean {
    const owners = this.buildCellOwnerMap(ignoreUid);
    const cells = this.occupiedCells(kind, defId, tier, x, y);
    for (const c of cells) {
      if (!this.isUnlocked(c.x, c.y)) return false;
      if (owners.has(this.key(c.x, c.y))) return false;
    }
    return true;
  }

  placeNewOrMerge(kind: BagEntityKind, defId: string, tier: Tier, x: number, y: number): PlaceResult {
    const uid = `${kind}-${this.seq++}`;
    return this.placeOrMerge({ uid, kind, defId, tier, x, y });
  }

  /** Place item at (x, y), or 2-into-1 merge & evolve if hitting a single matching same-tier unit */
  placeOrMerge(incoming: BagItem): PlaceResult {
    const cells = this.occupiedCells(incoming.kind, incoming.defId, incoming.tier, incoming.x, incoming.y);
    for (const c of cells) {
      if (!this.isUnlocked(c.x, c.y)) {
        return { ok: false, reason: '存在未解锁格子。' };
      }
    }
    const owners = this.buildCellOwnerMap(incoming.uid);
    const overlapped = new Map<string, BagItem>();
    for (const c of cells) {
      const hit = owners.get(this.key(c.x, c.y));
      if (hit) overlapped.set(hit.uid, hit);
    }

    if (overlapped.size === 0) {
      const existingIdx = this.items.findIndex(i => i.uid === incoming.uid);
      const copy: BagItem = { ...incoming };
      if (existingIdx >= 0) this.items[existingIdx] = copy;
      else this.items.push(copy);
      return { ok: true, kind: 'placed', item: copy };
    }

    if (overlapped.size === 1) {
      const target = [...overlapped.values()][0];
      if (
        incoming.kind === 'unit' &&
        target.kind === 'unit' &&
        target.defId === incoming.defId &&
        target.tier === incoming.tier &&
        target.tier < 3
      ) {
        const nextTier = (target.tier + 1) as Tier;
        const candidates = [
          { x: target.x, y: target.y },
          { x: Math.max(0, target.x - 1), y: target.y },
          { x: target.x, y: Math.max(0, target.y - 1) },
          { x: target.x + 1, y: target.y },
          { x: target.x, y: target.y + 1 },
        ];
        // Ignore both target & incoming if incoming is moved from elsewhere on the board
        const ownersAfter = this.buildCellOwnerMap(target.uid);
        for (const it of this.items) {
          if (it.uid === incoming.uid) {
            for (const c of this.occupiedCells(it.kind, it.defId, it.tier, it.x, it.y)) {
              ownersAfter.delete(this.key(c.x, c.y));
            }
          }
        }
        let anchor: { x: number; y: number } | null = null;
        for (const cand of candidates) {
          const nextCells = this.occupiedCells('unit', target.defId, nextTier, cand.x, cand.y);
          if (nextCells.every(c => this.isUnlocked(c.x, c.y) && !ownersAfter.has(this.key(c.x, c.y)))) {
            anchor = cand;
            break;
          }
        }
        if (!anchor) {
          // Scan entire unlocked bag as graceful fallback
          for (let ry = 0; ry < this.rows && !anchor; ry++) {
            for (let rx = 0; rx < this.cols && !anchor; rx++) {
              const nextCells = this.occupiedCells('unit', target.defId, nextTier, rx, ry);
              if (nextCells.every(c => this.isUnlocked(c.x, c.y) && !ownersAfter.has(this.key(c.x, c.y)))) {
                anchor = { x: rx, y: ry };
              }
            }
          }
        }
        if (!anchor) {
          return { ok: false, reason: '进化后体型变大，周围没有足够空位。' };
        }

        const prevTier = target.tier;
        target.tier = nextTier;
        target.x = anchor.x;
        target.y = anchor.y;
        const incIdx = this.items.findIndex(i => i.uid === incoming.uid);
        if (incIdx >= 0) this.items.splice(incIdx, 1);
        return { ok: true, kind: 'merged', item: target, prevTier, nextTier, vfx: 'merge_evolve' };
      }
    }

    return { ok: false, reason: '目标位置已被其他伙伴或法宝占用。' };
  }

  /** Helper for auto-place from shop: merge first if possible, else find first valid free slot */
  findMergeOrFreeSpot(kind: BagEntityKind, defId: string, tier: Tier): { x: number; y: number; merges: boolean } | null {
    if (kind === 'unit' && tier < 3) {
      const same = this.items.find(i => i.kind === 'unit' && i.defId === defId && i.tier === tier);
      if (same) return { x: same.x, y: same.y, merges: true };
    }
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (this.canPlace(kind, defId, tier, x, y)) {
          return { x, y, merges: false };
        }
      }
    }
    return null;
  }

  removeItem(uid: string): BagItem | null {
    const idx = this.items.findIndex(i => i.uid === uid);
    if (idx < 0) return null;
    const [removed] = this.items.splice(idx, 1);
    return removed;
  }

  private areOrthogonallyAdjacent(a: BagItem, b: BagItem): boolean {
    if (a.uid === b.uid) return false;
    const ca = this.occupiedCells(a.kind, a.defId, a.tier, a.x, a.y);
    const cb = this.occupiedCells(b.kind, b.defId, b.tier, b.x, b.y);
    for (const p of ca) {
      for (const q of cb) {
        if (Math.abs(p.x - q.x) + Math.abs(p.y - q.y) === 1) return true;
      }
    }
    return false;
  }

  computeBoardStats(talents: readonly TalentDef[] = [], manorDamageMult = 1): BoardEvaluation {
    const units = this.items.filter(i => i.kind === 'unit');
    const relics = this.items.filter(i => i.kind === 'relic');
    const links: SynergyLink[] = [];
    const statsList: PlacedUnitStats[] = [];

    let wallHealPerWave = 0;
    let surviveOnce = false;
    let expMult = 1;

    for (const rItem of relics) {
      const rDef = RELIC_DEFS[rItem.defId];
      if (!rDef) continue;
      if (rDef.wallHealPerWave) wallHealPerWave += rDef.wallHealPerWave;
      if (rDef.surviveOnce) surviveOnce = true;
      if (rDef.expMult) expMult += rDef.expMult;
    }

    for (const uItem of units) {
      const uDef = UNIT_DEFS[uItem.defId];
      if (!uDef) continue;
      const spec = uDef.tiers[uItem.tier - 1];
      const mainElem: ElementType = uDef.types[0];

      let dmgMult = manorDamageMult;
      let hasteBonus = 0;
      let critBonus = 0;
      let extraChain = 0;
      let burnBonus = 0;
      let poisonBonus = 0;
      let lifestealRatio = 0;

      // 1. Adjacent relic boosts
      for (const rItem of relics) {
        if (!this.areOrthogonallyAdjacent(uItem, rItem)) continue;
        const rDef = RELIC_DEFS[rItem.defId];
        if (!rDef) continue;
        if (rDef.targetType && !uDef.types.includes(rDef.targetType)) continue;
        if (rDef.damageMult) dmgMult += rDef.damageMult;
        if (rDef.hasteMult) hasteBonus += rDef.hasteMult;
        if (rDef.critBonus) critBonus += rDef.critBonus;
        if (rDef.extraChain) extraChain += rDef.extraChain;
        if (rDef.burnBonus) burnBonus += rDef.burnBonus;
        if (rDef.poisonBonus) poisonBonus += rDef.poisonBonus;
        if (rDef.lifestealRatio) lifestealRatio += rDef.lifestealRatio;
        links.push({ fromUid: rItem.uid, toUid: uItem.uid, reason: 'relic_boost', element: mainElem });
      }

      // 2. Adjacent same-archetype resonance (+12% damage & +10% haste per neighbor)
      for (const other of units) {
        if (other.uid === uItem.uid) continue;
        const oDef = UNIT_DEFS[other.defId];
        if (!oDef || oDef.archetype !== uDef.archetype) continue;
        if (this.areOrthogonallyAdjacent(uItem, other)) {
          dmgMult += 0.12;
          hasteBonus += 0.1;
          if (uItem.uid < other.uid) {
            links.push({ fromUid: uItem.uid, toUid: other.uid, reason: 'element_resonance', element: mainElem });
          }
        }
      }

      // 3. Wave talents
      for (const t of talents) {
        if (t.targetArchetype && t.targetArchetype !== uDef.archetype) continue;
        if (t.globalDamageMult) dmgMult += t.globalDamageMult;
        if (t.globalHasteMult) hasteBonus += t.globalHasteMult;
        if (t.critBonus) critBonus += t.critBonus;
        if (t.extraChain) extraChain += t.extraChain;
      }

      const damage = Math.max(1, Math.round(spec.baseDamage * dmgMult));
      const cooldown = Math.max(0.28, Number((spec.cooldown / (1 + hasteBonus)).toFixed(3)));
      const critChance = Math.min(0.85, spec.critChance + critBonus);
      const dps = Number(((damage * (1 + critChance * 0.5)) / cooldown).toFixed(2));

      statsList.push({
        uid: uItem.uid,
        defId: uItem.defId,
        tier: uItem.tier,
        element: mainElem,
        damage,
        cooldown,
        dps,
        range: spec.range,
        critChance,
        chainTargets: (spec.chainTargets ?? 1) + extraChain,
        burnStack: (spec.burnStack ?? 0) + burnBonus,
        poisonStack: (spec.poisonStack ?? 0) + poisonBonus,
        slowRatio: spec.slowRatio ?? 0,
        shieldHeal: spec.shieldHeal ?? 0,
        lifestealRatio,
      });
    }

    const totalDps = Number(statsList.reduce((sum, u) => sum + u.dps, 0).toFixed(2));
    return { units: statsList, links, totalDps, wallHealPerWave, surviveOnce, expMult };
  }
}
