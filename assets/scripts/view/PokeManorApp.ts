import { Component, Node, _decorator, profiler } from 'cc';
import { BattleSim } from '../core/BattleSim';
import {
  applyBattleRewards,
  attemptBreakthrough,
  assignWorker,
  collectJob,
  collectProduction,
  createProfile,
  getBattleBonuses,
  performAltarTenPull,
  queueCraftBall,
  queueDojoTrain,
  speedupJobByAd,
  switchSkin,
  syncProduction,
  upgradeBuilding,
} from '../core/ManorSim';
import { deserializeSave, serializeSave } from '../core/SaveCodec';
import type { BagItem, BattleRewards, BuildingId, ManorProfile } from '../core/types';
import { AdPlacement, DouyinSDK } from '../platform/DouyinSDK';
import { sharedArtLoader } from './ArtLoader';
import { BagView } from './BagView';
import { BattleHudView } from './BattleHudView';
import { BattleStageView } from './BattleStageView';
import { ManorView } from './ManorView';
import { SceneLayerView } from './SceneLayerView';
import { sharedSoundFX } from './SoundFX';
import { dispatchBattleEventsToView } from './ViewBridge';

const { ccclass } = _decorator;

const SAVE_STORAGE_KEY = 'poke_manor_td_save_v1';

/**
 * Cocos Creator 3.8.x 游戏主入口组件（挂载到 750×1334 Canvas 节点即可运行）
 * 负责串联 ManorSim <-> BattleSim、DouyinSDK 激励点位与全套 view 层模块。
 */
@ccclass('PokeManorApp')
export class PokeManorApp extends Component {
  private readonly sdk = new DouyinSDK();
  private profile!: ManorProfile;
  private battleSim: BattleSim | null = null;
  private lastRewards: BattleRewards | null = null;
  private speedMultiplier = 1;

  private manorRoot!: Node;
  private battleRoot!: Node;

  private manorView!: ManorView;
  private battleSceneView!: SceneLayerView;
  private battleStageView!: BattleStageView;
  private bagView!: BagView;
  private hudView!: BattleHudView;

  private lastStagePhase = '';
  private bossWarnedWave = -1;

  onLoad(): void {
    profiler?.hideStats?.();
    this.profile = this.loadOrCreateProfile();
    this.ensureSceneNodes();
    this.enterManor();
  }

  private loadOrCreateProfile(): ManorProfile {
    try {
      const storage = (globalThis as { localStorage?: { getItem(k: string): string | null } }).localStorage;
      const raw = storage?.getItem(SAVE_STORAGE_KEY);
      if (raw) {
        return deserializeSave(raw).profile;
      }
    } catch {
      // 存档损坏或无 localStorage 时自动新建
    }
    return createProfile(Date.now(), 'original-xianfu');
  }

  private persistProfile(): void {
    try {
      const storage = (globalThis as { localStorage?: { setItem(k: string, v: string): void } }).localStorage;
      storage?.setItem(SAVE_STORAGE_KEY, serializeSave(this.profile));
    } catch {
      // 忽略测试或无持久化上下文错误
    }
  }

  private ensureSceneNodes(): void {
    if (this.manorRoot) return;
    this.manorRoot = new Node('ManorRoot');
    this.battleRoot = new Node('BattleRoot');
    this.node.addChild(this.manorRoot);
    this.node.addChild(this.battleRoot);

    this.manorView = this.manorRoot.addComponent(ManorView);

    const sceneBgNode = new Node('BattleSceneLayer');
    const stageNode = new Node('BattleStage');
    const bagNode = new Node('BattleBag');
    const hudNode = new Node('BattleHud');
    this.battleRoot.addChild(sceneBgNode);
    this.battleRoot.addChild(stageNode);
    this.battleRoot.addChild(bagNode);
    this.battleRoot.addChild(hudNode);

    this.battleSceneView = sceneBgNode.addComponent(SceneLayerView);
    this.bagView = bagNode.addComponent(BagView);
    this.battleStageView = stageNode.addComponent(BattleStageView);
    this.hudView = hudNode.addComponent(BattleHudView);
  }

  private enterManor(): void {
    this.battleSim = null;
    this.lastRewards = null;
    this.battleRoot.active = false;
    this.manorRoot.active = true;

    syncProduction(this.profile, Date.now());
    this.persistProfile();

    void this.manorView.init(this.profile, {
      onEnterBattle: stageId => this.enterBattle(stageId),
      onUpgradeBuilding: id => this.handleUpgradeBuilding(id),
      onCollectBuilding: (id, byAd) => void this.handleCollectBuilding(id, byAd),
      onAssignWorker: (id, petUid) => this.handleAssignWorker(id, petUid),
      onCraftBall: tier => this.handleCraftBall(tier),
      onTrainPet: petUid => this.handleTrainPet(petUid),
      onSpeedupJobByAd: jobId => void this.handleSpeedupJobByAd(jobId),
      onCollectJob: jobId => this.handleCollectJob(jobId),
      onBreakthrough: () => this.handleBreakthrough(),
      onToggleSkin: () => this.handleToggleSkin(),
      onDailyTenPullByAd: () => void this.handleTenPullByAd(),
      onToggleMute: () => this.handleToggleMute(),
      onVibrate: () => this.sdk.vibrate('light'),
    });
    this.manorView.setMuted(sharedSoundFX.isMuted());
  }

  private async enterBattle(stageId: string): Promise<void> {
    sharedSoundFX.click();
    this.manorRoot.active = false;
    this.battleRoot.active = true;
    this.lastRewards = null;
    this.lastStagePhase = '';
    this.bossWarnedWave = -1;

    const bonus = getBattleBonuses(this.profile);
    const starter = this.profile.pets[0]?.defId ?? 'charmander';
    this.battleSim = new BattleSim({ stageId, manorBonus: bonus, starterUnitId: starter });

    const stageIdx: 1 | 2 = stageId.endsWith('2') ? 2 : 1;
    await this.battleSceneView.renderBattleScene(stageIdx, undefined, undefined, sharedArtLoader);
    await this.battleStageView.init(this.profile.skin, this.bagView, sharedArtLoader);
    await this.bagView.bind(this.battleSim.bag, this.profile.skin, {
      onBoardChanged: () => {
        sharedSoundFX.click();
        this.syncBattleBoard();
      },
      onSelectItem: item => this.handleSelectBagItem(item),
      onDragRejected: reason => {
        sharedSoundFX.error();
        this.hudView.showToast(reason);
      },
      onVibrate: () => this.sdk.vibrate('light'),
    });

    this.hudView.init(this.profile.skin, {
      onToggleSpeed: () => this.toggleSpeed(),
      onBuyShop: idx => this.handleBuyShop(idx),
      onRefreshShop: () => this.handleRefreshShop(false),
      onRefreshShopByAd: () => void this.handleRefreshShop(true),
      onExpandBagByAd: () => void this.handleExpandBagByAd(),
      onStartWave: () => this.handleStartWave(),
      onPickTalent: idx => this.handlePickTalent(idx),
      onClaimAllTalentsByAd: () => void this.handleClaimAllTalentsByAd(),
      onCaptureBoss: byAd => void this.handleCaptureBoss(byAd),
      onThunderReviveByAd: () => void this.handleThunderReviveByAd(),
      onGiveUpToSettle: () => this.handleSettleBattle(),
      onBackToManor: () => this.handleBackToManor(),
      onRetreatToManor: () => this.handleRetreatToManor(),
      onSellBagItem: uid => this.handleSellBagItem(uid),
      onToggleMute: () => this.handleToggleMute(),
      onVibrate: () => this.sdk.vibrate('light'),
    });

    this.hudView.setMuted(sharedSoundFX.isMuted());
    this.hudView.setSpeedMultiplier(this.speedMultiplier);
    this.battleStageView.setSpeedMultiplier(this.speedMultiplier);
    this.syncBattleBoard();
    this.hudView.syncFromBattle(this.battleSim, null);
  }

  update(dt: number): void {
    if (!this.battleSim) {
      if (this.manorRoot?.active) {
        this.manorView.syncFromProfile(this.profile, Date.now());
      }
      return;
    }

    if (this.battleSim.phase === 'wave') {
      const simDt = Math.min(0.1, dt * this.speedMultiplier);
      const events = this.battleSim.step(simDt);
      dispatchBattleEventsToView(events, this.battleStageView);
      for (const ev of events) {
        if (ev.type === 'unit_fire') {
          sharedSoundFX.fire(ev.element);
        } else if (ev.type === 'hit') {
          sharedSoundFX.hit(ev.crit);
        } else if (ev.type === 'burn_detonate' || ev.type === 'enemy_defeated') {
          this.battleStageView.playExtraBattleEvent(ev);
        }
      }
      this.battleStageView.syncEnemies(this.battleSim.enemies);
    }

    if (this.battleSim.phase !== this.lastStagePhase) {
      this.lastStagePhase = this.battleSim.phase;
      if (this.battleSim.phase === 'victory') {
        this.lastRewards = this.battleSim.settleRewards();
        sharedSoundFX.victory();
      } else if (this.battleSim.phase === 'talent' || this.battleSim.phase === 'boss_capture') {
        sharedSoundFX.harvest();
      }
    }

    this.hudView.syncFromBattle(this.battleSim, this.lastRewards);
  }

  lateUpdate(): void {
    this.syncTreeLayer(this.node, this.node.layer);
  }

  private syncTreeLayer(root: Node, targetLayer: number): void {
    if (root.layer !== targetLayer) {
      root.layer = targetLayer;
    }
    for (const child of root.children) {
      this.syncTreeLayer(child, targetLayer);
    }
  }

  private syncBattleBoard(): void {
    if (!this.battleSim) return;
    const board = this.battleSim.evaluateBoard();
    this.battleStageView.syncDefenders(board.units, this.battleSim.bag.getItems());
    this.bagView.syncSynergyLines(board.links);
    this.hudView.syncBoardSummary(board.totalDps, board.links.length, board.units.length);
  }

  private toggleSpeed(): void {
    sharedSoundFX.click();
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    this.hudView.setSpeedMultiplier(this.speedMultiplier);
    this.battleStageView.setSpeedMultiplier(this.speedMultiplier);
  }

  private handleBuyShop(idx: number): void {
    if (!this.battleSim) return;
    try {
      const res = this.battleSim.buyShopOffer(idx);
      if (!res.ok) {
        sharedSoundFX.error();
        this.hudView.showToast(res.reason);
        return;
      }
      if (res.kind === 'merged') {
        sharedSoundFX.merge();
        this.battleStageView.playMergeEvolve(res.item.x, res.item.y, res.prevTier, res.nextTier);
      } else {
        sharedSoundFX.buy();
      }
      void this.bagView.refreshItems();
      this.bagView.playItemLanding(res.item.uid);
      this.syncBattleBoard();
      this.hudView.syncFromBattle(this.battleSim);
    } catch (e) {
      sharedSoundFX.error();
      this.hudView.showToast((e as Error).message);
    }
  }

  private handleSelectBagItem(item: BagItem): void {
    if (!this.battleSim) return;
    if (this.battleSim.phase !== 'prep') {
      this.hudView.showToast('仅备战阶段可查看与调整阵容');
      return;
    }
    const board = this.battleSim.evaluateBoard();
    const stats = board.units.find(u => u.uid === item.uid) ?? null;
    const refund = this.battleSim.estimateSellRefund(item);
    const unitCount = this.battleSim.bag.getItems().filter(i => i.kind === 'unit').length;
    const canSell = item.kind !== 'unit' || unitCount > 1;
    sharedSoundFX.click();
    this.hudView.showItemInspector(item, stats, refund, canSell);
  }

  private handleSellBagItem(uid: string): void {
    if (!this.battleSim) return;
    try {
      const { refund } = this.battleSim.sellBagItem(uid);
      sharedSoundFX.buy();
      void this.bagView.refreshItems();
      this.syncBattleBoard();
      this.hudView.syncFromBattle(this.battleSim);
      this.hudView.showToast(`售出获得 +${refund} 金币`);
    } catch (e) {
      sharedSoundFX.error();
      this.hudView.showToast((e as Error).message);
    }
  }

  private async handleRefreshShop(byAd: boolean): Promise<void> {
    if (!this.battleSim) return;
    try {
      if (byAd) {
        const res = await this.sdk.showRewardedAd(AdPlacement.SHOP_REFRESH_ALL);
        if (!res.granted) return;
        this.battleSim.rollShop(true);
      } else {
        this.battleSim.rollShop(false);
      }
      sharedSoundFX.click();
      this.hudView.syncFromBattle(this.battleSim);
    } catch (e) {
      sharedSoundFX.error();
      this.hudView.showToast((e as Error).message);
    }
  }

  private async handleExpandBagByAd(): Promise<void> {
    if (!this.battleSim) return;
    const res = await this.sdk.showRewardedAd(AdPlacement.BAG_EXPAND);
    if (!res.granted) return;
    const opened = this.battleSim.bag.unlockNextWing(2);
    if (opened.length === 0) {
      this.hudView.showToast('背包已全部解锁');
      return;
    }
    sharedSoundFX.upgrade();
    await this.bagView.refreshCells();
    this.hudView.showToast(`解锁了 ${opened.length} 个背包格`);
  }

  private handleStartWave(): void {
    if (!this.battleSim) return;
    try {
      this.hudView.hideItemInspector();
      this.battleSim.startWave();
      sharedSoundFX.click();
      const cfg = this.battleSim.stage.waves[this.battleSim.wave - 1];
      if (cfg?.bossId && this.bossWarnedWave !== this.battleSim.wave) {
        this.bossWarnedWave = this.battleSim.wave;
        this.hudView.showBossWarning();
      }
      this.hudView.syncFromBattle(this.battleSim);
    } catch (e) {
      sharedSoundFX.error();
      this.hudView.showToast((e as Error).message);
    }
  }

  private handlePickTalent(idx: number): void {
    if (!this.battleSim) return;
    this.battleSim.chooseTalent(idx);
    void this.bagView.refreshCells();
    this.syncBattleBoard();
    this.hudView.syncFromBattle(this.battleSim);
  }

  private async handleClaimAllTalentsByAd(): Promise<void> {
    if (!this.battleSim) return;
    const ad = await this.sdk.showRewardedAd(AdPlacement.TALENT_CLAIM_ALL);
    if (!ad.granted) return;
    this.battleSim.claimAllTalentsByAd();
    void this.bagView.refreshCells();
    this.syncBattleBoard();
    this.hudView.syncFromBattle(this.battleSim);
  }

  private async handleCaptureBoss(guaranteedByAd: boolean): Promise<void> {
    if (!this.battleSim) return;
    if (guaranteedByAd) {
      const ad = await this.sdk.showRewardedAd(AdPlacement.BOSS_MASTER_BALL);
      if (!ad.granted) return;
    }
    const ev = this.battleSim.attemptBossCapture(1, guaranteedByAd);
    this.battleStageView.playExtraBattleEvent(ev);
    if (this.battleSim.phase === 'victory') {
      this.lastRewards = this.battleSim.settleRewards();
    }
    this.hudView.syncFromBattle(this.battleSim, this.lastRewards);
  }

  private async handleThunderReviveByAd(): Promise<void> {
    if (!this.battleSim) return;
    const ad = await this.sdk.showRewardedAd(AdPlacement.THUNDER_REVIVE);
    if (!ad.granted) return;
    const ev = this.battleSim.reviveWithThunderByAd();
    dispatchBattleEventsToView([ev], this.battleStageView);
    this.hudView.syncFromBattle(this.battleSim);
  }

  private handleSettleBattle(): void {
    if (!this.battleSim) return;
    this.lastRewards = this.battleSim.settleRewards();
    this.hudView.syncFromBattle(this.battleSim, this.lastRewards);
  }

  private handleBackToManor(): void {
    sharedSoundFX.click();
    if (this.lastRewards) {
      applyBattleRewards(this.profile, this.lastRewards);
      this.persistProfile();
    }
    this.enterManor();
  }

  private handleRetreatToManor(): void {
    if (this.battleSim && !this.lastRewards) {
      this.lastRewards = this.battleSim.settleRewards();
    }
    this.handleBackToManor();
  }

  private handleToggleMute(): void {
    const muted = sharedSoundFX.toggleMute();
    this.manorView.setMuted(muted);
    this.hudView.setMuted(muted);
  }

  private handleUpgradeBuilding(id: BuildingId): void {
    try {
      const now = Date.now();
      upgradeBuilding(this.profile, id, now);
      sharedSoundFX.upgrade();
      this.manorView.syncFromProfile(this.profile, now);
      this.manorView.playBuildingUpgrade(id);
      this.persistProfile();
    } catch (e) {
      sharedSoundFX.error();
      this.manorView.showToast((e as Error).message);
    }
  }

  private async handleCollectBuilding(id: BuildingId, doubleByAd: boolean): Promise<void> {
    try {
      if (doubleByAd) {
        const ad = await this.sdk.showRewardedAd(AdPlacement.OFFLINE_DOUBLE);
        if (!ad.granted) return;
      }
      const now = Date.now();
      const { resource, amount } = collectProduction(this.profile, id, now, doubleByAd);
      this.manorView.syncFromProfile(this.profile, now);
      if (amount > 0) {
        sharedSoundFX.harvest();
        this.manorView.playBuildingHarvest(id, resource, amount);
      }
      this.persistProfile();
    } catch (e) {
      sharedSoundFX.error();
      this.manorView.showToast((e as Error).message);
    }
  }

  private handleAssignWorker(id: BuildingId, petUid: string | null): void {
    try {
      const now = Date.now();
      assignWorker(this.profile, id, petUid, now);
      sharedSoundFX.click();
      this.manorView.syncFromProfile(this.profile, now);
      this.persistProfile();
    } catch (e) {
      sharedSoundFX.error();
      this.manorView.showToast((e as Error).message);
    }
  }

  private handleCraftBall(ballTier: 'great' | 'ultra'): void {
    try {
      const now = Date.now();
      queueCraftBall(this.profile, ballTier, now);
      sharedSoundFX.buy();
      this.manorView.syncFromProfile(this.profile, now);
      this.manorView.showToast(ballTier === 'great' ? '已开始锻造超级球' : '已开始锻造高级球');
      this.persistProfile();
    } catch (e) {
      sharedSoundFX.error();
      this.manorView.showToast((e as Error).message);
    }
  }

  private handleTrainPet(petUid: string): void {
    try {
      const now = Date.now();
      queueDojoTrain(this.profile, petUid, now);
      sharedSoundFX.click();
      this.manorView.syncFromProfile(this.profile, now);
      this.manorView.showToast('已派遣伙伴进行演武特训');
      this.persistProfile();
    } catch (e) {
      sharedSoundFX.error();
      this.manorView.showToast((e as Error).message);
    }
  }

  private async handleSpeedupJobByAd(jobId: string): Promise<void> {
    try {
      const ad = await this.sdk.showRewardedAd(AdPlacement.JOB_INSTANT_FINISH);
      if (!ad.granted) return;
      const now = Date.now();
      speedupJobByAd(this.profile, jobId, now);
      sharedSoundFX.upgrade();
      this.manorView.syncFromProfile(this.profile, now);
      this.manorView.showToast('工序已秒完，请点击领取成果！');
      this.persistProfile();
    } catch (e) {
      sharedSoundFX.error();
      this.manorView.showToast((e as Error).message);
    }
  }

  private handleCollectJob(jobId: string): void {
    try {
      const now = Date.now();
      const job = collectJob(this.profile, jobId, now);
      sharedSoundFX.harvest();
      this.manorView.syncFromProfile(this.profile, now);
      this.manorView.showToast(job.kind === 'craft_ball' ? '成功领取锻造灵球 +1！' : '特训收获满满，伙伴经验提升！');
      this.persistProfile();
    } catch (e) {
      sharedSoundFX.error();
      this.manorView.showToast((e as Error).message);
    }
  }

  private handleBreakthrough(): void {
    try {
      attemptBreakthrough(this.profile);
      sharedSoundFX.upgrade();
      this.manorView.playRankBreakthrough();
      this.manorView.syncFromProfile(this.profile, Date.now());
      this.persistProfile();
    } catch (e) {
      sharedSoundFX.error();
      this.manorView.showToast((e as Error).message);
    }
  }

  private handleToggleSkin(): void {
    sharedSoundFX.click();
    const next = this.profile.skin === 'original-xianfu' ? 'proto-pokemon' : 'original-xianfu';
    switchSkin(this.profile, next);
    this.manorView.syncFromProfile(this.profile, Date.now());
    this.persistProfile();
  }

  private async handleTenPullByAd(): Promise<void> {
    const ad = await this.sdk.showRewardedAd(AdPlacement.ALTAR_TEN_PULL);
    if (!ad.granted) return;
    const result = performAltarTenPull(this.profile, Date.now());
    sharedSoundFX.upgrade();
    this.manorView.playGachaPull();
    this.manorView.syncFromProfile(this.profile, Date.now());
    this.manorView.showToast(result.summary);
    this.persistProfile();
  }
}
