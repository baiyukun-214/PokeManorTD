import {
  Color,
  Component,
  Label,
  Node,
  Sprite,
  UIOpacity,
  UITransform,
  Vec3,
  _decorator,
  tween,
  type Tween,
} from 'cc';
import type { BagItem, DisplayMeta, ElementType, EnemyInstance, PlacedUnitStats, SkinBundleId, SynergyLink } from '../core/types';
import { ArtLoader, sharedArtLoader, type ApplySpriteOptions } from './ArtLoader';
import type { BagView } from './BagView';
import { PaintedActor } from './PaintedActor';
import { spawnSequenceFx, type SpawnFxOptions } from './SequenceFxPlayer';
import type { IGameViewBridge } from './ViewBridge';
import {
  DESIGN_WIDTH,
  SUMMON_CIRCLE_POS,
  computeEnemyStagePose,
  designPointToCocos,
  resolveTrainerArtKeys,
  resolveUnitArtKeys,
  topLeftToCocos,
} from './ViewLayout';

const { ccclass } = _decorator;
const ELEMENT_FX_SET = new Set<ElementType>(['fire', 'electric', 'grass', 'water', 'poison', 'ice']);
type EnemyStatus = 'burn' | 'poison' | 'slow' | 'shock';
type ActorLoop = 'idle' | 'walk';

function resolveFxElement(element: ElementType | string): string {
  return ELEMENT_FX_SET.has(element as ElementType) ? element : 'fire';
}

function clampRatio(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

interface ActorVisual {
  /** Only this root receives stage coordinates / perspective; PaintedActor owns animation children. */
  readonly node: Node;
  readonly actor: PaintedActor;
  artKey: string;
  artVersion: number;
  ready: boolean;
  animation: string;
  loopAnimation: ActorLoop;
  actionRemaining: number;
}

interface DefenderVisual extends ActorVisual {
  readonly uid: string;
}

interface EnemyVisual extends ActorVisual {
  readonly uid: string;
  readonly defId: string;
  readonly isBoss: boolean;
  readonly laneOffset: number;
  readonly statusY: number;
  readonly statusIcons: Partial<Record<EnemyStatus, Node>>;
  readonly hpFill: Node;
  hpSprite: Sprite | null;
  hpRatio: number;
  lastDistance: number;
}

/** Battle event bridge. Actor artwork and animation stay below independent stage pose roots. */
@ccclass('BattleStageView')
export class BattleStageView extends Component implements IGameViewBridge {
  private loader: ArtLoader = sharedArtLoader;
  private bagView: BagView | null = null;
  private skin: SkinBundleId = 'original-xianfu';

  private stageShakeRoot!: Node;
  private circleNode!: Node;
  private wallCrackNode!: Node;
  private trainerNode!: Node;
  private defendersLayer!: Node;
  private enemiesLayer!: Node;
  private fxLayer!: Node;
  private floatTextLayer!: Node;

  private trainer: ActorVisual | null = null;
  private readonly defenders = new Map<string, DefenderVisual>();
  private readonly enemies = new Map<string, EnemyVisual>();
  private readonly runningTweens = new Set<Tween<any>>();
  private shakeTween: Tween<Node> | null = null;
  private speedMultiplier = 1;
  private hitstopTimer = 0;
  private sceneVersion = 0;
  private disposed = false;

  onLoad(): void {
    this.ensureLayers();
  }

  private ensureLayers(): void {
    if (this.disposed || this.stageShakeRoot) return;
    this.stageShakeRoot = this.createChild(this.node, 'StageShakeRoot');
    this.circleNode = this.createChild(this.stageShakeRoot, 'SummonCircle');
    this.wallCrackNode = this.createChild(this.stageShakeRoot, 'WallCrack');
    this.defendersLayer = this.createChild(this.stageShakeRoot, 'Defenders');
    this.enemiesLayer = this.createChild(this.stageShakeRoot, 'Enemies');
    this.fxLayer = this.createChild(this.stageShakeRoot, 'BattleFx');
    this.floatTextLayer = this.createChild(this.stageShakeRoot, 'FloatText');
    this.trainerNode = this.createChild(this.defendersLayer, 'Trainer');

    const circlePos = designPointToCocos(SUMMON_CIRCLE_POS.x, SUMMON_CIRCLE_POS.y);
    this.circleNode.setPosition(circlePos.x, circlePos.y, 0);
    const wallPos = topLeftToCocos(0, 427, DESIGN_WIDTH, 240);
    this.wallCrackNode.setPosition(wallPos.x, wallPos.y, 0);
    this.wallCrackNode.active = false;
  }

  private createChild(parent: Node, name: string): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
    return node;
  }

  private isLiveNode(node: Node): boolean {
    if (this.disposed || !this.isValid || !this.node.isValid) return false;
    for (let cursor: Node | null = node; cursor; cursor = cursor.parent) {
      if (!cursor.isValid) return false;
      if (cursor === this.node) return true;
    }
    return false;
  }

  async init(skin: SkinBundleId, bagView: BagView | null = null, loader: ArtLoader = sharedArtLoader): Promise<void> {
    if (this.disposed) return;
    this.ensureLayers();
    this.sceneVersion++;
    this.stopTweens();
    this.clearCombatActors();
    this.destroyChildren(this.fxLayer);
    this.destroyChildren(this.floatTextLayer);
    this.stageShakeRoot.setPosition(0, 0, 0);
    this.wallCrackNode.active = false;
    this.hitstopTimer = 0;
    if (this.trainer && this.loader !== loader) {
      this.trainer.artVersion++;
      this.trainer.artKey = '';
      this.trainer.actor.dispose();
      this.trainer = null;
    }
    this.skin = skin;
    this.bagView = bagView;
    this.loader = loader;
    this.applyDecoration(this.circleNode, 'common/fx/summon_circle');
    this.applyDecoration(this.wallCrackNode, 'common/fx/wall_crack');

    const pos = designPointToCocos(SUMMON_CIRCLE_POS.x - 56, SUMMON_CIRCLE_POS.y + 8);
    this.trainerNode.setPosition(pos.x, pos.y, 0);
    if (!this.trainer) this.trainer = this.createActorVisual(this.trainerNode);
    this.setActorLoop(this.trainer, 'idle');
    await this.setActorArt(this.trainer, resolveTrainerArtKeys(this.skin), 150, 0.65, 'idle');
  }

  private createActorVisual(node: Node): ActorVisual {
    return {
      node,
      actor: new PaintedActor(node, 'Actor', this.loader),
      artKey: '',
      artVersion: 0,
      ready: false,
      animation: 'idle',
      loopAnimation: 'idle',
      actionRemaining: 0,
    };
  }

  private async setActorArt(
    visual: ActorVisual,
    meta: Pick<DisplayMeta, 'iconKey' | 'spineKey'>,
    size: number,
    spineScaleMultiplier: number,
    animation: string,
  ): Promise<void> {
    const key = `${meta.iconKey}|${meta.spineKey}`;
    if (visual.artKey === key) return;
    visual.artKey = key;
    const version = ++visual.artVersion;
    visual.ready = false;
    visual.animation = animation;
    visual.actionRemaining = animation === 'skill' ? 1.04 : 0;
    try {
      // PaintedActor alone decides portraitKey -> HD PNG, otherwise Spine; bag icons are never enlarged.
      await visual.actor.setArt(meta, { size, spineScaleMultiplier, animation: visual.loopAnimation });
      if (!this.isLiveNode(visual.node) || visual.artKey !== key || visual.artVersion !== version) return;
      visual.ready = true;
      if (visual.actor.skeleton) visual.actor.skeleton.timeScale = this.actorTimeScale;
      // Establish the resting loop before a one-shot, so helper completion returns to walk/idle.
      visual.actor.play(visual.loopAnimation, true);
      if (visual.actionRemaining > 0) visual.actor.play(visual.animation, false);
      else visual.animation = visual.loopAnimation;
    } catch (error) {
      if (this.isLiveNode(visual.node) && visual.artKey === key && visual.artVersion === version) {
        console.warn('[BattleStageView] 角色资源加载失败', meta.iconKey, error);
      }
    }
  }

  private get actorTimeScale(): number {
    return this.speedMultiplier * (this.hitstopTimer > 0 ? 0.15 : 1);
  }

  setSpeedMultiplier(mult: number): void {
    this.speedMultiplier = Number.isFinite(mult) ? Math.max(1, mult) : 1;
    this.applyActorSpeed();
  }

  private applyActorSpeed(): void {
    const apply = (visual: ActorVisual): void => {
      const skeleton = visual.actor.skeleton;
      if (skeleton?.isValid) skeleton.timeScale = this.actorTimeScale;
    };
    if (this.trainer) apply(this.trainer);
    this.defenders.forEach(apply);
    this.enemies.forEach(apply);
  }

  private setActorLoop(visual: ActorVisual, animation: ActorLoop): void {
    visual.loopAnimation = animation;
    if (visual.actionRemaining > 0 || visual.animation === animation) return;
    visual.animation = animation;
    if (visual.ready) visual.actor.play(animation, true);
  }

  private playActorAction(visual: ActorVisual, animation: string, duration: number): void {
    visual.animation = animation;
    visual.actionRemaining = duration;
    if (visual.ready) visual.actor.play(animation, false);
  }

  update(dt: number): void {
    if (this.disposed) return;
    const animationDt = Math.max(0, dt) * this.actorTimeScale;
    const advance = (visual: ActorVisual): void => {
      if (!visual.ready || visual.actionRemaining <= 0) return;
      // PNG tweens are owned by the helper and run in real time; do not truncate them at 2x speed.
      const actionDt = visual.actor.isPainted ? Math.max(0, dt) : animationDt;
      visual.actionRemaining = Math.max(0, visual.actionRemaining - actionDt);
      if (visual.actionRemaining === 0) {
        visual.animation = visual.loopAnimation;
        visual.actor.play(visual.loopAnimation, true);
      }
    };
    if (this.trainer) advance(this.trainer);
    this.defenders.forEach(advance);
    this.enemies.forEach(advance);
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      if (this.hitstopTimer === 0) this.applyActorSpeed();
    }
  }

  /** Keep the four strongest deployed companions on independent stance roots. */
  syncDefenders(units: readonly PlacedUnitStats[], bagItems: readonly BagItem[]): void {
    if (this.disposed) return;
    this.ensureLayers();
    const sorted = [...units].sort((a, b) => b.tier - a.tier || b.dps - a.dps).slice(0, 4);
    const activeIds = new Set(sorted.map(unit => unit.uid));
    for (const [uid, visual] of this.defenders) {
      if (!activeIds.has(uid)) {
        this.destroyActor(visual);
        this.defenders.delete(uid);
      }
    }
    const offsets = [
      { dx: 68, dy: 6 },
      { dx: -158, dy: 14 },
      { dx: 168, dy: 14 },
      { dx: 0, dy: -26 },
    ];
    sorted.forEach((unit, index) => {
      const slot = offsets[index];
      const pos = designPointToCocos(SUMMON_CIRCLE_POS.x + slot.dx, SUMMON_CIRCLE_POS.y + slot.dy);
      let visual = this.defenders.get(unit.uid);
      if (!visual) {
        const node = this.createChild(this.defendersLayer, `Defender_${unit.uid}`);
        visual = { ...this.createActorVisual(node), uid: unit.uid };
        this.defenders.set(unit.uid, visual);
      }
      visual.node.setPosition(pos.x, pos.y, 0);
      const stanceScale = index === 0 ? 1.08 : 0.94;
      visual.node.setScale(stanceScale, stanceScale, 1);
      const tier = bagItems.find(item => item.uid === unit.uid)?.tier ?? unit.tier;
      void this.setActorArt(visual, resolveUnitArtKeys(unit.defId, tier, this.skin), 142, 0.62, 'idle');
    });
  }

  /** Perspective affects only the root, never the animation layer or health-bar fill geometry. */
  syncEnemies(enemyList: readonly EnemyInstance[]): void {
    if (this.disposed) return;
    this.ensureLayers();
    const aliveIds = new Set(enemyList.map(enemy => enemy.uid));
    for (const [uid, visual] of this.enemies) {
      if (!aliveIds.has(uid)) {
        this.destroyActor(visual);
        this.enemies.delete(uid);
      }
    }
    enemyList.forEach((enemy, index) => {
      let visual = this.enemies.get(enemy.uid);
      if (visual && (visual.defId !== enemy.defId || visual.isBoss !== enemy.isBoss)) {
        this.destroyActor(visual);
        this.enemies.delete(enemy.uid);
        visual = undefined;
      }
      if (!visual) visual = this.createEnemy(enemy, index);
      const pose = computeEnemyStagePose(enemy.distance, visual.laneOffset);
      visual.node.setPosition(pose.x, pose.y, 0);
      visual.node.setScale(pose.scale, pose.scale, 1);
      visual.hpRatio = clampRatio(enemy.hp / Math.max(1, enemy.maxHp));
      if (visual.hpSprite?.isValid) visual.hpSprite.fillRange = visual.hpRatio;
      this.setActorLoop(visual, enemy.shockTimer > 0 ? 'idle' : 'walk');
      if (enemy.distance <= 0 || (enemy.isBoss && enemy.distance > visual.lastDistance + 1)) {
        if (visual.animation !== 'attack') this.playActorAction(visual, 'attack', 0.46);
      }
      visual.lastDistance = enemy.distance;
      this.syncEnemyStatusIcon(visual, 'burn', enemy.burnStacks > 0, -42);
      this.syncEnemyStatusIcon(visual, 'poison', enemy.poisonStacks > 0, -14);
      this.syncEnemyStatusIcon(visual, 'slow', enemy.slowTimer > 0, 14);
      this.syncEnemyStatusIcon(visual, 'shock', enemy.shockTimer > 0, 42);
    });
    // Farther actors render first, so a near actor cannot be hidden behind a distant one.
    [...this.enemies.values()]
      .sort((a, b) => a.lastDistance - b.lastDistance)
      .reverse()
      .forEach((visual, index) => visual.node.setSiblingIndex(index));
  }

  private createEnemy(enemy: EnemyInstance, index: number): EnemyVisual {
    const node = this.createChild(this.enemiesLayer, `Enemy_${enemy.uid}`);
    const actorVisual = this.createActorVisual(node);
    const size = enemy.isBoss ? 248 : 144;
    const hpY = (enemy.isBoss ? Math.max(size, 270) : size) + 18;
    // The overlay is a sibling of PaintedActor, above both its PNG and larger boss Spine bounds.
    const overlay = this.createChild(node, 'EnemyStatusHud');
    const hpBg = this.createChild(overlay, 'HpBg');
    hpBg.setPosition(0, hpY, 0);
    const hpFill = this.createChild(overlay, 'HpFill');
    hpFill.setPosition(0, hpY, 0);
    hpFill.active = false;
    const visual: EnemyVisual = {
      ...actorVisual,
      uid: enemy.uid,
      defId: enemy.defId,
      isBoss: enemy.isBoss,
      laneOffset: enemy.isBoss ? 0 : ((index % 5) - 2) * 96,
      statusY: hpY + (enemy.isBoss ? 32 : 24),
      statusIcons: {},
      hpFill,
      hpSprite: null,
      hpRatio: clampRatio(enemy.hp / Math.max(1, enemy.maxHp)),
      lastDistance: enemy.distance,
      loopAnimation: 'walk',
    };
    this.enemies.set(enemy.uid, visual);
    const dimensions = { width: enemy.isBoss ? 180 : 88, height: enemy.isBoss ? 20 : 12 };
    this.applyDecoration(hpBg, enemy.isBoss ? 'common/ui/bar_boss_bg' : 'common/ui/bar_hp_bg', dimensions);
    void this.loadEnemyHpFill(visual, dimensions);
    void this.setActorArt(visual, resolveUnitArtKeys(enemy.defId, 1, this.skin), size, enemy.isBoss ? 0.92 : 0.68, 'skill');
    return visual;
  }

  private async loadEnemyHpFill(visual: EnemyVisual, dimensions: ApplySpriteOptions): Promise<void> {
    try {
      const sprite = await this.loader.applySprite(
        visual.hpFill,
        visual.isBoss ? 'common/ui/bar_boss_fill' : 'common/ui/bar_hp_fill',
        { ...dimensions, sliced: false },
      );
      if (!this.isLiveNode(visual.hpFill) || this.enemies.get(visual.uid) !== visual) return;
      // applySprite asynchronously writes SIMPLE/SLICED; configure FILLED only after it completes.
      sprite.type = Sprite.Type.FILLED;
      sprite.fillType = Sprite.FillType.HORIZONTAL;
      sprite.fillStart = 0;
      sprite.fillRange = visual.hpRatio;
      sprite.color = visual.isBoss ? new Color(224, 72, 92, 255) : new Color(235, 84, 78, 255);
      visual.hpSprite = sprite;
      visual.hpFill.active = true;
    } catch (error) {
      if (this.isLiveNode(visual.hpFill)) console.warn('[BattleStageView] 敌方血条加载失败', error);
    }
  }

  private syncEnemyStatusIcon(visual: EnemyVisual, kind: EnemyStatus, active: boolean, xOffset: number): void {
    let icon = visual.statusIcons[kind];
    if (!icon && active) {
      const overlay = visual.hpFill.parent;
      if (!overlay) return;
      icon = this.createChild(overlay, `Status_${kind}`);
      icon.setPosition(xOffset, visual.statusY, 0);
      visual.statusIcons[kind] = icon;
      this.applyDecoration(icon, `common/fx/status_${kind}`, { width: 22, height: 22 });
    }
    if (icon) icon.active = active;
  }

  private applyDecoration(node: Node, key: string, options: ApplySpriteOptions = {}): void {
    void this.loader.applySprite(node, key, options).catch(error => {
      if (this.isLiveNode(node)) console.warn('[BattleStageView] 贴图加载失败', key, error);
    });
  }

  private async spawnFx(key: string, options: SpawnFxOptions = {}): Promise<Awaited<ReturnType<typeof spawnSequenceFx>> | null> {
    if (this.disposed || !this.fxLayer || !this.isLiveNode(this.fxLayer)) return null;
    const version = this.sceneVersion;
    try {
      const result = await spawnSequenceFx(this.fxLayer, key, {
        ...options,
        loader: this.loader,
        onFinish: () => {
          if (version === this.sceneVersion && this.isLiveNode(this.fxLayer)) options.onFinish?.();
        },
      });
      if (version !== this.sceneVersion || !this.isLiveNode(result.node)) {
        this.destroyNode(result.node);
        return null;
      }
      return result;
    } catch (error) {
      if (!this.disposed && version === this.sceneVersion) console.warn('[BattleStageView] 特效加载失败', key, error);
      return null;
    }
  }

  // IGameViewBridge event signatures and dispatch order remain unchanged.
  playUnitFire(unitUid: string, targetUid: string, element: string): void {
    if (this.disposed) return;
    const defender = this.defenders.get(unitUid);
    const target = this.enemies.get(targetUid);
    const fxElement = resolveFxElement(element);
    const start = defender ? defender.node.getPosition() : designPointToCocos(SUMMON_CIRCLE_POS.x, SUMMON_CIRCLE_POS.y);
    const end = target ? target.node.getPosition() : new Vec3(start.x, start.y + 180, 0);
    if (defender) this.playActorAction(defender, 'attack', 0.46);
    void this.spawnFx(`common/fx/muzzle_${fxElement}`, { x: start.x, y: start.y + 18, speedScale: this.speedMultiplier });
    void this.spawnFx(`common/fx/proj_${fxElement}`, {
      x: start.x,
      y: start.y + 18,
      autoDestroy: false,
      speedScale: this.speedMultiplier,
    }).then(result => {
      if (!result) return;
      const version = this.sceneVersion;
      this.runTween(tween(result.node)
        .to(0.16 / this.speedMultiplier, { position: new Vec3(end.x, end.y + 20, 0) })
        .call(() => {
          this.destroyNode(result.node);
          if (version !== this.sceneVersion || this.disposed) return;
          void this.spawnFx(`common/fx/impact_${fxElement}`, { x: end.x, y: end.y + 20, speedScale: this.speedMultiplier });
        }));
    });
  }

  playHitFeedback(targetUid: string, damage: number, crit: boolean, _mult: number, hitstop: boolean, shake: boolean): void {
    if (this.disposed) return;
    const target = this.enemies.get(targetUid);
    const pos = target ? target.node.getPosition() : new Vec3(0, 60, 0);
    if (target?.ready) {
      if (target.actor.isPainted) this.playActorAction(target, 'hit', 0.3);
      else target.actor.play('hit', false); // Spine overlays track 1 without interrupting walk/attack/skill.
    }
    void this.spawnFx(crit ? 'common/fx/crit_star' : 'common/fx/hit_spark', {
      x: pos.x, y: pos.y + 24, speedScale: this.speedMultiplier,
    });
    this.spawnFloatingNumber(pos.x + (Math.random() - 0.5) * 24, pos.y + 52,
      crit ? `${damage}!` : `${damage}`, crit ? 'common/font/num_crit' : 'common/font/num_white');
    if (hitstop) {
      this.hitstopTimer = 0.04;
      this.applyActorSpeed();
    }
    if (shake) this.triggerShake(8);
  }

  playChainArc(sourceUid: string, targetUid: string, _damage: number): void {
    if (this.disposed) return;
    const source = this.enemies.get(sourceUid);
    const target = this.enemies.get(targetUid);
    if (!source || !target) return;
    const start = source.node.getPosition();
    const end = target.node.getPosition();
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const removeSoon = (result: Awaited<ReturnType<typeof this.spawnFx>>): void => {
      if (!result) return;
      this.runTween(tween(result.node).delay(0.24).call(() => this.destroyNode(result.node)));
    };
    void this.spawnFx('common/fx/chain_arc', {
      x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 + 20,
      width: Math.max(32, Math.hypot(dx, dy)), height: 54,
      angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
      autoDestroy: false, speedScale: this.speedMultiplier,
    }).then(removeSoon);
    void this.spawnFx('common/fx/chain_node', { x: end.x, y: end.y + 20, autoDestroy: false }).then(removeSoon);
  }

  playMergeEvolve(x: number, y: number, prevTier: number, nextTier: number): void {
    if (!this.disposed) this.bagView?.playMergeEvolve(x, y, prevTier, nextTier);
  }

  syncSynergyLines(links: readonly SynergyLink[]): void {
    if (!this.disposed) this.bagView?.syncSynergyLines(links);
  }

  playWallFeedback(kind: 'hit' | 'heal' | 'thunder_revive', amount: number, currentHp: number): void {
    if (this.disposed) return;
    this.ensureLayers();
    const center = designPointToCocos(SUMMON_CIRCLE_POS.x, SUMMON_CIRCLE_POS.y + 20);
    if (kind === 'hit') {
      const closest = [...this.enemies.values()].sort((a, b) => a.lastDistance - b.lastDistance)[0];
      if (closest) this.playActorAction(closest, 'attack', 0.46);
      void this.spawnFx('common/fx/wall_dust', { x: center.x + (Math.random() - 0.5) * 220, y: center.y });
      this.spawnFloatingNumber(center.x, center.y + 36, `-${amount}`, 'common/font/num_red');
      this.wallCrackNode.active = currentHp > 0 && currentHp <= 60;
      this.triggerShake(10);
      return;
    }
    if (kind === 'heal') {
      void this.spawnFx('common/fx/heal_aura', { x: center.x, y: center.y });
      this.spawnFloatingNumber(center.x, center.y + 42, `+${amount}`, 'common/font/num_heal');
      this.wallCrackNode.active = currentHp > 0 && currentHp <= 60;
      return;
    }
    const stageCenter = topLeftToCocos(0, 107, DESIGN_WIDTH, 560);
    const fullCenter = topLeftToCocos(0, 0, DESIGN_WIDTH, 1334);
    void this.spawnFx('common/fx/thunder_revive', { x: stageCenter.x, y: stageCenter.y });
    void this.spawnFx('common/fx/flash_white', { x: fullCenter.x, y: fullCenter.y });
    this.wallCrackNode.active = false;
    this.triggerShake(14);
  }

  /** Extra battle events retain the same contract used by PokeManorApp. */
  playExtraBattleEvent(event: { type: string; targetUid?: string; damage?: number; gold?: number; success?: boolean }): void {
    if (this.disposed) return;
    if (event.type === 'burn_detonate' && event.targetUid) {
      const target = this.enemies.get(event.targetUid);
      const pos = target ? target.node.getPosition() : new Vec3(0, 60, 0);
      void this.spawnFx('common/fx/skill_fire_lotus', { x: pos.x, y: pos.y + 24 });
      if (event.damage) this.spawnFloatingNumber(pos.x, pos.y + 64, `${event.damage}`, 'common/font/num_crit');
      return;
    }
    if (event.type === 'enemy_defeated' && event.targetUid) {
      const target = this.enemies.get(event.targetUid);
      const pos = target ? target.node.getPosition() : new Vec3(0, 80, 0);
      void this.spawnFx('common/fx/defeat_poof', { x: pos.x, y: pos.y + 20 });
      void this.spawnFx('common/fx/coin_fly', { x: pos.x, y: pos.y + 30, autoDestroy: false }).then(result => {
        if (!result) return;
        const hudTarget = designPointToCocos(180, 56);
        this.runTween(tween(result.node)
          .to(0.45, { position: new Vec3(hudTarget.x, hudTarget.y, 0) })
          .call(() => this.destroyNode(result.node)));
      });
      if (event.gold) this.spawnFloatingNumber(pos.x, pos.y + 40, `+${event.gold}`, 'common/font/num_gold');
      return;
    }
    if (event.type === 'boss_capture') {
      if (this.trainer) this.playActorAction(this.trainer, 'throw', 0.64);
      const center = designPointToCocos(375, 420);
      void this.spawnFx('common/fx/capture_beam', {
        x: center.x, y: center.y,
        onFinish: () => {
          void this.spawnFx(event.success ? 'common/fx/capture_star' : 'common/fx/capture_break', { x: center.x, y: center.y });
        },
      });
    }
  }

  private spawnFloatingNumber(x: number, y: number, text: string, fontKey: string): void {
    if (this.disposed || !this.floatTextLayer) return;
    const node = this.createChild(this.floatTextLayer, 'FloatNum');
    node.setPosition(x, y, 0);
    node.addComponent(UITransform).setContentSize(160, 48);
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontKey.includes('crit') ? 34 : 26;
    label.lineHeight = 42;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    const opacity = node.addComponent(UIOpacity);
    const version = this.sceneVersion;
    // Load first, then bind only if the floating label still belongs to this battle.
    void this.loader.loadBitmapFont(fontKey).then(font => {
      if (version !== this.sceneVersion || !this.isLiveNode(node) || !label.isValid) return;
      label.useSystemFont = false;
      label.font = font;
    }).catch(() => {});
    this.runTween(tween(node).by(0.48, { position: new Vec3(0, 42, 0) }).call(() => this.destroyNode(node)));
    this.runTween(tween(opacity).delay(0.28).to(0.2, { opacity: 0 }));
  }

  private runTween<T extends object>(animation: Tween<T>): void {
    if (this.disposed) return;
    this.runningTweens.add(animation);
    animation.call(() => this.runningTweens.delete(animation)).start();
  }

  private triggerShake(amplitude: number): void {
    if (!this.stageShakeRoot || this.disposed) return;
    if (this.shakeTween) {
      this.shakeTween.stop();
      this.runningTweens.delete(this.shakeTween);
    }
    this.stageShakeRoot.setPosition(0, 0, 0);
    this.shakeTween = tween(this.stageShakeRoot)
      .to(0.03, { position: new Vec3(-amplitude, amplitude * 0.5, 0) })
      .to(0.03, { position: new Vec3(amplitude, -amplitude * 0.4, 0) })
      .to(0.03, { position: new Vec3(0, 0, 0) });
    this.runTween(this.shakeTween);
  }

  private stopTweens(): void {
    this.runningTweens.forEach(animation => animation.stop());
    this.runningTweens.clear();
    this.shakeTween = null;
  }

  private destroyActor(visual: ActorVisual): void {
    visual.ready = false;
    visual.artKey = '';
    visual.artVersion++;
    visual.actor.dispose();
    this.destroyNode(visual.node);
  }

  private clearCombatActors(): void {
    this.defenders.forEach(visual => this.destroyActor(visual));
    this.enemies.forEach(visual => this.destroyActor(visual));
    this.defenders.clear();
    this.enemies.clear();
  }

  private destroyChildren(node: Node): void {
    for (const child of [...node.children]) this.destroyNode(child);
  }

  private destroyNode(node: Node): void {
    if (!node.isValid) return;
    node.active = false;
    node.removeFromParent();
    node.destroy();
  }

  onDestroy(): void {
    this.disposed = true;
    this.sceneVersion++;
    this.unscheduleAllCallbacks();
    this.stopTweens();
    this.clearCombatActors();
    this.trainer?.actor.dispose();
    this.trainer = null;
    this.bagView = null;
    if (this.stageShakeRoot) this.destroyNode(this.stageShakeRoot);
  }
}
