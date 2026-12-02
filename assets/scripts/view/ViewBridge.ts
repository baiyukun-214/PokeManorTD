import type { BattleEvent, SynergyLink } from '../core/types';

/** Contract implemented by Cocos Creator 3.8.x View Controllers (Spine, NodePool, ScreenShake, VFX) */
export interface IGameViewBridge {
  /** Play unit Spine attack animation & spawn elemental projectile toward enemy node */
  playUnitFire(unitUid: string, targetUid: string, element: string): void;
  /** Play floating art-font damage text; trigger 0.04s hitstop & camera shake when heavy */
  playHitFeedback(targetUid: string, damage: number, crit: boolean, mult: number, hitstop: boolean, shake: boolean): void;
  /** Render purple/gold electric chain arc between two enemy nodes */
  playChainArc(sourceUid: string, targetUid: string, damage: number): void;
  /** Render glowing golden merge & evolution burst on bag grid cell */
  playMergeEvolve(x: number, y: number, prevTier: number, nextTier: number): void;
  /** Render glowing energy resonance curves between adjacent bag items */
  syncSynergyLines(links: readonly SynergyLink[]): void;
  /** Render defense wall hit shake / heal aura */
  playWallFeedback(kind: 'hit' | 'heal' | 'thunder_revive', amount: number, currentHp: number): void;
}

export function dispatchBattleEventsToView(events: readonly BattleEvent[], view: IGameViewBridge): void {
  for (const ev of events) {
    switch (ev.type) {
      case 'unit_fire':
        view.playUnitFire(ev.unitUid, ev.targetUid, ev.element);
        break;
      case 'hit':
        view.playHitFeedback(ev.targetUid, ev.damage, ev.crit, ev.mult, ev.hitstop, ev.shake);
        break;
      case 'chain_arc':
        view.playChainArc(ev.sourceUid, ev.targetUid, ev.damage);
        break;
      case 'wall_hit':
        view.playWallFeedback('hit', ev.damage, ev.wallHp);
        break;
      case 'wall_heal':
        view.playWallFeedback('heal', ev.amount, ev.wallHp);
        break;
      case 'thunder_revive':
        view.playWallFeedback('thunder_revive', ev.clearedCount, ev.wallHp);
        break;
      default:
        break;
    }
  }
}
