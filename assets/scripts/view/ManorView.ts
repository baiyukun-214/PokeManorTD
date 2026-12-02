import {
  Button, Color, Component, Label, Node, Size, Sprite, Tween, UIOpacity, UITransform, Vec3, _decorator, sp, tween,
} from 'cc';
import { BUILDING_DEFS, STAGE_DEFS } from '../core/catalog';
import { getBattleBonuses, getBuildingRatePerMinute, isAffinityPet, syncProduction } from '../core/ManorSim';
import { resolveRankTitle } from '../core/SkinRegistry';
import type { BuildingId, ManorJob, ManorPet, ManorProfile } from '../core/types';
import { ArtLoader, sharedArtLoader } from './ArtLoader';
import { PaintedActor } from './PaintedActor';
import { SceneLayerView } from './SceneLayerView';
import { spawnSequenceFx } from './SequenceFxPlayer';
import { ART_OVERRIDES } from './generated/ArtOverrides';
import {
  DESIGN_HEIGHT,
  DESIGN_WIDTH,
  MANOR_BUILDING_GROUND_OFFSET_Y,
  MANOR_BUILDING_POSITIONS,
  designPointToCocos,
  resolveArtEntry,
  resolveBuildingArtKeys,
  resolveRankArtKeys,
  resolveUnitArtKeys,
  topLeftToCocos,
} from './ViewLayout';

const { ccclass } = _decorator;
const ALL_BUILDINGS: readonly BuildingId[] = ['center', 'workshop', 'dojo', 'farm', 'mine', 'altar'];
const RESOURCE_NAMES = { gold: '金币', berries: '树果', stone: '晶石' } as const;
const RESOURCE_ICONS = {
  gold: 'common/ui/icon_gold', berries: 'common/ui/icon_berries', stone: 'common/ui/icon_stone',
} as const;
type ManorResource = keyof typeof RESOURCE_NAMES;
const RESOURCES: readonly ManorResource[] = ['gold', 'berries', 'stone'];
const INK = new Color(67, 43, 29, 255);
const CREAM = new Color(255, 244, 210, 255);
const JADE = new Color(157, 228, 176, 255);
const SHORTAGE = new Color(255, 151, 127, 255);
const DRAWER_Y = -337;
const DRAWER_HIDDEN_Y = -997;
const WORKERS_PER_PAGE = 3;
const RETRY_DELAY = 1800;

export interface ManorViewHandlers {
  readonly onEnterBattle: (stageId: string) => void;
  readonly onUpgradeBuilding: (id: BuildingId) => void;
  readonly onCollectBuilding: (id: BuildingId, doubleByAd: boolean) => void;
  readonly onAssignWorker: (id: BuildingId, petUid: string | null) => void;
  readonly onCraftBall: (ballTier: 'great' | 'ultra') => void;
  readonly onTrainPet: (petUid: string) => void;
  readonly onSpeedupJobByAd: (jobId: string) => void;
  readonly onCollectJob: (jobId: string) => void;
  readonly onBreakthrough: () => void;
  readonly onToggleSkin: () => void;
  readonly onDailyTenPullByAd: () => void;
  readonly onToggleMute?: () => void;
  readonly onVibrate?: () => void;
}

interface SpriteSlot {
  readonly host: Node;
  renderedKey: string;
  requestedKey: string;
  version: number;
  pendingNode: Node | null;
  retryAt: number;
}

interface BuildingNodeRefs {
  readonly root: Node;
  readonly breathHost: Node;
  readonly bounceHost: Node;
  readonly pngHost: Node;
  readonly spineHost: Node;
  readonly hitHost: Node;
  readonly label: Label;
  readonly groundGlow: Node;
  readonly waitingBubble: Node;
  readonly harvestAnchor: Node;
  readonly harvestAmount: Label;
  readonly workerHost: Node;
  readonly workerMood: SpriteSlot;
  actor: PaintedActor | null;
  skeleton: sp.Skeleton | null;
  artNode: Node | null;
  pendingArtNode: Node | null;
  renderedKey: string;
  requestedKey: string;
  loadingKey: string;
  loadVersion: number;
  retryAt: number;
  pendingUpgradeKey: string;
  renderedWorkerKey: string;
  requestedWorkerKey: string;
  loadingWorkerKey: string;
  workerVersion: number;
  workerRetryAt: number;
}

interface WorkerRowRefs {
  readonly root: Node;
  readonly button: Button;
  readonly portrait: SpriteSlot;
  readonly label: Label;
}

interface DrawerRefs {
  readonly title: Label;
  readonly rate: Label;
  readonly costs: Record<ManorResource, Label>;
  readonly constraint: Label;
  readonly workerHeading: Label;
  readonly empty: Label;
  readonly rows: WorkerRowRefs[];
  readonly pageLabel: Label;
  readonly previous: Button;
  readonly next: Button;
  readonly upgrade: Button;
  readonly upgradeLabel: Label;
  readonly secondary: Button;
  readonly secondaryLabel: Label;
}

/** 庄园展示仅复用资源贴图；点击、常驻呼吸与瞬时反馈各有独立节点。 */
@ccclass('ManorView')
export class ManorView extends Component {
  private loader: ArtLoader = sharedArtLoader;
  private sceneView!: SceneLayerView;
  private handlers!: ManorViewHandlers;
  private bgRoot!: Node;
  private ambientRoot!: Node;
  private buildingsLayer!: Node;
  private fgRoot!: Node;
  private uiRoot!: Node;
  private fxLayer!: Node;
  private drawerBackdrop!: Node;
  private drawerNode!: Node;
  private drawer!: DrawerRefs;
  private rankIcon!: SpriteSlot;
  private rankLabel!: Label;
  private goldLabel!: Label;
  private berriesLabel!: Label;
  private stoneLabel!: Label;
  private stageLabel!: Label;
  private bonusLabel!: Label;
  private muteLabel!: Label;
  private toastNode!: Node;
  private toastLabel!: Label;
  private toastTween: Tween<Node> | null = null;
  private selectedStageId: 'stage_1' | 'stage_2' = 'stage_1';
  private activeJobByBuilding = new Map<BuildingId, ManorJob>();
  private readonly buildingRefs = new Map<BuildingId, BuildingNodeRefs>();
  private selectedBuilding: BuildingId | null = null;
  private profileRef: ManorProfile | null = null;
  private drawerSignature = '';
  private drawerPage = 0;
  private drawerPetUids: string[] = [];
  private drawerTransition = 0;
  private disposed = false;

  onLoad(): void {
    this.ensureStructure();
  }

  private ensureStructure(): void {
    if (this.buildingsLayer) return;
    this.bgRoot = new Node('ManorBg');
    this.ambientRoot = new Node('SpiritMotes');
    this.buildingsLayer = new Node('ManorBuildings');
    this.fgRoot = new Node('ManorFg');
    this.uiRoot = new Node('ManorHud');
    this.fxLayer = new Node('ManorFx');
    this.drawerBackdrop = new Node('DrawerDismissHitHost');
    this.drawerNode = new Node('BuildingDrawer');
    for (const node of [
      this.bgRoot, this.ambientRoot, this.buildingsLayer, this.fgRoot,
      this.uiRoot, this.drawerBackdrop, this.drawerNode, this.fxLayer,
    ]) this.node.addChild(node);
    this.drawerBackdrop.active = false;
    this.drawerNode.active = false;
    this.sceneView = this.node.addComponent(SceneLayerView);
    this.buildHud();
    this.buildBuildingAnchors();
    this.buildBottomActions();
    this.buildDrawer();
    this.buildAmbientMotes();
  }

  private buildHud(): void {
    const topBar = this.makeNode(this.uiRoot, 'ManorTopBar', 0, DESIGN_HEIGHT / 2 - 54);
    this.applyUiSprite(topBar, 'common/ui/hud_bar', DESIGN_WIDTH, 108, new Color(220, 237, 208, 255));
    const rankPos = topLeftToCocos(12, 18, 54, 54);
    this.rankIcon = this.createSpriteSlot(this.makeNode(this.uiRoot, 'RankBadge', rankPos.x, rankPos.y));
    const textPos = topLeftToCocos(72, 16, 112, 54);
    this.rankLabel = this.createLabel(this.uiRoot, '炼气初期', 18, CREAM, textPos.x, textPos.y, 112, 54);
    this.rankLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
    this.goldLabel = this.createResourceCapsule(188, 'gold');
    this.berriesLabel = this.createResourceCapsule(374, 'berries');
    this.stoneLabel = this.createResourceCapsule(560, 'stone');

    const mutePos = topLeftToCocos(684, 120, 50, 50);
    const btnMute = this.makeNode(this.uiRoot, 'BtnMute', mutePos.x, mutePos.y);
    this.applyUiSprite(btnMute, 'common/ui/btn_icon_n', 50, 50, new Color(220, 236, 206, 255));
    btnMute.addComponent(UITransform).setContentSize(new Size(50, 50));
    this.bindButton(btnMute, () => this.handlers?.onToggleMute?.());
    this.muteLabel = this.createLabel(btnMute, '音', 19, CREAM, 0, 0, 44, 44);

    this.toastNode = this.makeNode(this.uiRoot, 'ManorToast', 0, DESIGN_HEIGHT / 2 - 144);
    this.toastNode.addComponent(UIOpacity).opacity = 255;
    this.applyUiSprite(this.toastNode, 'common/ui/toast_bg', 500, 60);
    this.toastLabel = this.createLabel(this.toastNode, '', 19, CREAM, 0, 0, 464, 48);
    this.toastNode.active = false;
  }

  private createResourceCapsule(x: number, resource: ManorResource): Label {
    const pos = topLeftToCocos(x, 18, 178, 50);
    const cap = this.makeNode(this.uiRoot, `Cap_${resource}`, pos.x, pos.y);
    this.applyUiSprite(cap, 'common/ui/capsule_res', 178, 50, new Color(219, 236, 199, 255));
    const icon = this.makeNode(cap, 'Icon', -57, 0);
    this.applyUiSprite(icon, RESOURCE_ICONS[resource], 32, 32);
    return this.createLabel(cap, '0', 21, CREAM, 20, 0, 116, 42);
  }

  private buildBuildingAnchors(): void {
    for (const [index, id] of ALL_BUILDINGS.entries()) {
      const cfg = MANOR_BUILDING_POSITIONS[id];
      const pos = designPointToCocos(cfg.x, cfg.y + MANOR_BUILDING_GROUND_OFFSET_Y);
      const root = this.makeNode(this.buildingsLayer, `Building_${id}`, pos.x, pos.y);
      const groundGlow = this.makeNode(root, 'AwaitingBuildGlow', 0, 4);
      this.applyUiSprite(groundGlow, 'common/fx/summon_circle', 188, 68, JADE);
      const glowOpacity = groundGlow.addComponent(UIOpacity);
      glowOpacity.opacity = 70;
      tween(glowOpacity).to(1.7, { opacity: 128 }).to(1.7, { opacity: 62 }).union().repeatForever().start();
      tween(groundGlow).to(1.7, { scale: new Vec3(1.055, 1.055, 1) })
        .to(1.7, { scale: new Vec3(1, 1, 1) }).union().repeatForever().start();

      const breathHost = this.makeNode(root, 'BreathingLayer');
      const bounceHost = this.makeNode(breathHost, 'FeedbackLayer');
      const pngHost = this.makeNode(bounceHost, 'PngHost');
      const spineHost = this.makeNode(bounceHost, 'SpineHost');
      pngHost.active = false;
      spineHost.active = false;
      // 常驻呼吸不占用点击反馈层，升阶或按压不会停止它。
      const duration = 2.5 + index * 0.13;
      tween(breathHost).to(duration, { scale: new Vec3(1.007, 1.012, 1), position: new Vec3(0, 1.4, 0) }, { easing: 'sineInOut' })
        .to(duration, { scale: new Vec3(1, 1, 1), position: new Vec3(0, 0, 0) }, { easing: 'sineInOut' })
        .union().repeatForever().start();

      const workerHost = this.makeNode(root, 'WorkerHost', 92, 6);
      const workerMood = this.makeNode(workerHost, 'WorkerMood', 0, 76);
      workerHost.active = false;
      const hitHost = this.makeNode(root, 'HitHost', 0, 4);
      const hitTransform = hitHost.addComponent(UITransform);
      hitTransform.setAnchorPoint(0.5, 0.12);
      hitTransform.setContentSize(new Size(234, 232));
      this.bindButton(hitHost, () => this.onClickBuilding(id), bounceHost);

      // 名牌只使用文字与原生描边，让底图的石台与草木透出来。
      const label = this.createLabel(root, '', 18, CREAM, 0, -38, 244, 36);
      label.outlineWidth = 2.4;
      const waitingBubble = this.makeNode(root, 'AwaitingBuildBubble', 0, 102);
      this.applyUiSprite(waitingBubble, 'common/ui/capsule_cost_ok', 116, 34, new Color(220, 242, 198, 255));
      this.createLabel(waitingBubble, '可建造', 16, CREAM, 0, 0, 104, 30);
      tween(waitingBubble).to(1.8, { position: new Vec3(0, 108, 0) }, { easing: 'sineInOut' })
        .to(1.8, { position: new Vec3(0, 102, 0) }, { easing: 'sineInOut' }).union().repeatForever().start();

      const harvestAnchor = this.makeNode(root, 'HarvestHitHost', 0, 158);
      harvestAnchor.addComponent(UITransform).setContentSize(new Size(94, 100));
      const floatHost = this.makeNode(harvestAnchor, 'FloatingBubble');
      const harvestVisual = this.makeNode(floatHost, 'HarvestBubble');
      this.applyFxSprite(harvestVisual, 'common/fx/harvest_bubble', 88, 88, CREAM);
      const resource = BUILDING_DEFS[id].outputResource;
      if (resource) {
        const icon = this.makeNode(harvestVisual, 'ResourceIcon', 0, 8);
        this.applyUiSprite(icon, RESOURCE_ICONS[resource], 28, 28);
      }
      const harvestAmount = this.createLabel(harvestVisual, '', 17, CREAM, 0, -20, 100, 32);
      tween(floatHost).to(1.65, { position: new Vec3(0, 7, 0) }, { easing: 'sineInOut' })
        .to(1.65, { position: new Vec3(0, 0, 0) }, { easing: 'sineInOut' }).union().repeatForever().start();
      this.bindButton(harvestAnchor, () => this.onClickBuildingBubble(id), harvestVisual);
      harvestAnchor.active = false;

      this.buildingRefs.set(id, {
        root, breathHost, bounceHost, pngHost, spineHost, hitHost, label, groundGlow, waitingBubble,
        harvestAnchor, harvestAmount, workerHost, workerMood: this.createSpriteSlot(workerMood),
        actor: null, skeleton: null, artNode: null, pendingArtNode: null,
        renderedKey: '', requestedKey: '', loadingKey: '', loadVersion: 0, retryAt: 0,
        pendingUpgradeKey: '', renderedWorkerKey: '', requestedWorkerKey: '', loadingWorkerKey: '', workerVersion: 0,
        workerRetryAt: 0,
      });
    }
  }

  private buildBottomActions(): void {
    const stagePos = topLeftToCocos(24, 1186, 224, 46);
    const stageBtn = this.makeNode(this.uiRoot, 'BtnStageSelect', stagePos.x, stagePos.y);
    this.applyUiSprite(stageBtn, 'common/ui/btn_secondary_n', 224, 46, new Color(224, 236, 200, 255));
    stageBtn.addComponent(UITransform).setContentSize(new Size(224, 46));
    this.bindButton(stageBtn, () => this.toggleStageSelection());
    this.stageLabel = this.createLabel(stageBtn, '翡翠山门 ⇄', 17, CREAM, 0, 0, 208, 40);

    const bonusPos = topLeftToCocos(258, 1186, 468, 46);
    const bonusBar = this.makeNode(this.uiRoot, 'ManorBonusBar', bonusPos.x, bonusPos.y);
    this.applyUiSprite(bonusBar, 'common/ui/toast_bg', 468, 46, new Color(204, 226, 186, 225));
    this.bonusLabel = this.createLabel(bonusBar, '防线+0 · 伤害×1 · 捕获+0%', 17, JADE, 0, 0, 444, 40);

    const definitions = [
      { name: 'BtnSkinToggle', x: 24, y: 1248, width: 174, height: 68, key: 'common/ui/btn_secondary_n', text: '切换画风', font: 21,
        tint: new Color(244, 216, 168, 255), action: () => this.handlers?.onToggleSkin() },
      { name: 'BtnTenPull', x: 212, y: 1248, width: 198, height: 68, key: 'common/ui/btn_ad_n', text: '仙坛祈愿', font: 21,
        tint: new Color(205, 233, 188, 255), action: () => this.handlers?.onDailyTenPullByAd() },
      { name: 'BtnEnterBattle', x: 424, y: 1244, width: 302, height: 74, key: 'common/ui/btn_primary_n', text: '秘境守阵', font: 26,
        tint: new Color(172, 231, 186, 255), action: () => this.handlers?.onEnterBattle(this.selectedStageId) },
    ];
    for (const def of definitions) {
      const pos = topLeftToCocos(def.x, def.y, def.width, def.height);
      const node = this.makeNode(this.uiRoot, def.name, pos.x, pos.y);
      this.applyUiSprite(node, def.key, def.width, def.height, def.tint);
      node.addComponent(UITransform).setContentSize(new Size(def.width, def.height));
      this.bindButton(node, def.action);
      if (def.name === 'BtnEnterBattle') this.addButtonHighlight(node, def.width);
      if (def.name === 'BtnTenPull') {
        const icon = this.makeNode(node, 'AdVideoIcon', -65, 0);
        this.applyUiSprite(icon, 'common/ui/icon_ad_video', 30, 30);
      }
      const label = this.createLabel(node, def.text, def.font, CREAM, def.name === 'BtnTenPull' ? 19 : 0, 0, def.width - 18, def.height - 8);
      label.outlineWidth = 2.8;
    }
  }

  private addButtonHighlight(parent: Node, width: number): void {
    const glow = this.makeNode(parent, 'SoftHighlight', 0, 16);
    this.applyFxSprite(glow, 'common/fx/synergy_node', width * 0.66, 24, new Color(255, 250, 215, 255));
    const opacity = glow.addComponent(UIOpacity);
    opacity.opacity = 34;
    tween(opacity).to(2.1, { opacity: 61 }, { easing: 'sineInOut' })
      .to(2.1, { opacity: 28 }, { easing: 'sineInOut' }).union().repeatForever().start();
  }

  private buildAmbientMotes(): void {
    // 小光点直接复用已有 fx 的透明纹理，不绘制场景或装饰。
    const positions = [[100, 320], [637, 366], [291, 557], [83, 761], [662, 813], [330, 852], [108, 1058], [596, 1141]];
    for (const [index, point] of positions.entries()) {
      const pos = designPointToCocos(point[0], point[1]);
      const mote = this.makeNode(this.ambientRoot, `SpiritMote_${index}`, pos.x, pos.y);
      this.applyFxSprite(mote, 'common/fx/synergy_node', 8 + index % 3 * 2, 8 + index % 3 * 2, index % 2 ? CREAM : JADE);
      const opacity = mote.addComponent(UIOpacity);
      opacity.opacity = 30;
      const duration = 3.1 + index * 0.23;
      tween(mote).to(duration, { position: new Vec3(pos.x + 5, pos.y + 21, 0) }, { easing: 'sineInOut' })
        .to(duration, { position: new Vec3(pos.x, pos.y, 0) }, { easing: 'sineInOut' }).union().repeatForever().start();
      tween(opacity).to(duration, { opacity: 91 }).to(duration, { opacity: 25 }).union().repeatForever().start();
    }
  }

  setMuted(muted: boolean): void {
    this.ensureStructure();
    this.setLabel(this.muteLabel, muted ? '静' : '音');
  }

  showToast(message: string): void {
    if (this.disposed) return;
    this.ensureStructure();
    this.toastNode.active = true;
    this.toastNode.setSiblingIndex(this.uiRoot.children.length - 1);
    this.setLabel(this.toastLabel, message);
    this.toastTween?.stop();
    const opacity = this.toastNode.getComponent(UIOpacity) ?? this.toastNode.addComponent(UIOpacity);
    Tween.stopAllByTarget(opacity);
    opacity.opacity = 255;
    this.toastNode.setScale(0.92, 0.92, 1);
    this.toastTween = tween(this.toastNode)
      .to(0.14, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' })
      .delay(1.85)
      .call(() => {
        if (!this.disposed && this.toastNode.isValid) this.toastNode.active = false;
      })
      .start();
  }

  private toggleStageSelection(): void {
    const profile = this.profileRef;
    if (!profile) return;
    if (this.selectedStageId === 'stage_1') {
      if (profile.rank < STAGE_DEFS.stage_2.requiredRank) {
        this.showToast(`需破境至 ${STAGE_DEFS.stage_2.requiredRank} 阶（筑基宗主）解锁${STAGE_DEFS.stage_2.name}`);
        return;
      }
      this.selectedStageId = 'stage_2';
    } else {
      this.selectedStageId = 'stage_1';
    }
    this.syncStageAndBonus(profile);
  }

  private syncStageAndBonus(profile: ManorProfile): void {
    if (this.selectedStageId === 'stage_2' && profile.rank < STAGE_DEFS.stage_2.requiredRank) {
      this.selectedStageId = 'stage_1';
    }
    const stageDef = STAGE_DEFS[this.selectedStageId] ?? STAGE_DEFS.stage_1;
    this.setLabel(this.stageLabel, `${stageDef.name.slice(0, 4)} ⇄`);
    const bonus = getBattleBonuses(profile);
    this.setLabel(
      this.bonusLabel,
      `防线+${bonus.maxWallHpBonus} · 伤害×${bonus.damageMult} · 捕获+${Math.round(bonus.captureBonus * 100)}%`,
    );
  }

  private onClickBuildingBubble(id: BuildingId): void {
    const readyJob = this.profileRef?.jobs.find(j => !j.collected && j.buildingId === id && Date.now() >= j.readyAt);
    if (readyJob) {
      this.handlers?.onCollectJob(readyJob.id);
      return;
    }
    this.handlers?.onCollectBuilding(id, false);
  }

  async init(profile: ManorProfile, handlers: ManorViewHandlers, loader: ArtLoader = sharedArtLoader): Promise<void> {
    this.loader = loader;
    this.handlers = handlers;
    this.ensureStructure();
    await this.sceneView.renderManorScene(this.bgRoot, this.fgRoot, this.loader);
    if (!this.disposed) this.syncFromProfile(profile);
  }

  syncFromProfile(profile: ManorProfile, now = Date.now()): void {
    if (this.disposed) return;
    this.ensureStructure();
    syncProduction(profile, now);
    this.profileRef = profile;
    const rankMeta = resolveRankArtKeys(profile.rank, profile.skin);
    this.syncSprite(this.rankIcon, rankMeta.iconKey, 54, 54, now);
    this.setLabel(this.rankLabel, resolveRankTitle(profile.rank, profile.skin));
    this.setLabel(this.goldLabel, `${Math.floor(profile.gold)}`);
    this.setLabel(this.berriesLabel, `${Math.floor(profile.berries)}`);
    this.setLabel(this.stoneLabel, `${Math.floor(profile.stone)}`);
    this.syncStageAndBonus(profile);
    for (const id of ALL_BUILDINGS) {
      const ref = this.buildingRefs.get(id)!;
      const lv = profile.buildings[id] || 0;
      const meta = resolveBuildingArtKeys(id, lv, profile.skin);
      this.setLabel(ref.label, lv > 0 ? `${meta.name} · ${lv}阶` : `${meta.name} · 待建`);
      ref.groundGlow.active = lv === 0;
      ref.waitingBubble.active = lv === 0;
      this.syncBuildingArt(ref, id, lv, profile.skin, now);
      const resource = BUILDING_DEFS[id].outputResource;
      const accrued = resource ? Math.floor(profile.accrued[resource]) : 0;
      const readyJob = profile.jobs.find(j => !j.collected && j.buildingId === id && now >= j.readyAt);
      ref.harvestAnchor.active = lv > 0 && (accrued > 0 || Boolean(readyJob));
      this.setLabel(ref.harvestAmount, readyJob ? '可领' : accrued > 0 ? `${accrued}` : '');
      const worker = profile.pets.find(p => p.assignedBuilding === id);
      this.syncWorkerVisual(ref, id, worker, profile.skin, now);
    }
    if (this.selectedBuilding && this.drawerNode.active) this.syncBuildingDrawer(this.selectedBuilding, now);
  }

  private syncBuildingArt(ref: BuildingNodeRefs, id: BuildingId, level: number, skin: ManorProfile['skin'], now: number): void {
    const meta = resolveBuildingArtKeys(id, level, skin);
    // 对全部六栋、全部三阶采用同一规则：只有真实覆写记录存在时才显示手绘 PNG。
    const usePng = Boolean(ART_OVERRIDES[resolveArtEntry(meta.iconKey).key]);
    const key = `${usePng ? 'png' : 'spine'}:${usePng ? meta.iconKey : meta.spineKey}:${level}:${skin}`;
    if (ref.requestedKey !== key) {
      ref.requestedKey = key;
      ref.loadVersion++;
      ref.loadingKey = '';
      ref.retryAt = 0;
      if (ref.pendingArtNode) this.destroyTree(ref.pendingArtNode);
      ref.pendingArtNode = null;
      if (ref.pendingUpgradeKey && ref.pendingUpgradeKey !== key) ref.pendingUpgradeKey = '';
    }
    if (ref.renderedKey === key || ref.loadingKey === key || now < ref.retryAt) return;
    ref.loadingKey = key;
    const version = ++ref.loadVersion;
    const host = usePng ? ref.pngHost : ref.spineHost;
    // 加载到独立的临时子节点，旧 Promise 即使最后完成，也无法改写当前 Sprite / Skeleton。
    const art = this.makeNode(host, `Art_${version}`);
    art.active = false;
    art.addComponent(UITransform).setAnchorPoint(0.5, usePng ? 0.16 : 0.1);
    art.addComponent(UIOpacity).opacity = level > 0 ? 255 : 155;
    ref.pendingArtNode = art;
    const size = 226 + Math.max(0, level - 1) * 22;
    const request: Promise<sp.Skeleton | null> = usePng
      ? this.loader.applySprite(art, meta.iconKey, { width: size, height: size }).then(() => null)
      : this.loader.applyBuildingSpine(art, id, Math.max(1, Math.min(3, level || 1)), skin, {
        anim: level > 0 ? 'work' : 'idle', loop: true,
      }).then(result => result.skeleton);
    void request.then(skeleton => {
      if (this.disposed || !ref.root.isValid || version !== ref.loadVersion || ref.requestedKey !== key) {
        this.destroyTree(art);
        return;
      }
      if (ref.artNode) this.destroyTree(ref.artNode);
      ref.artNode = art;
      ref.pendingArtNode = null;
      ref.skeleton = skeleton;
      ref.pngHost.active = usePng;
      ref.spineHost.active = !usePng;
      art.active = true;
      ref.renderedKey = key;
      ref.loadingKey = '';
      ref.retryAt = 0;
      this.flushBuildingUpgrade(ref);
    }).catch(() => {
      this.destroyTree(art);
      if (version !== ref.loadVersion || this.disposed) return;
      ref.pendingArtNode = null;
      ref.loadingKey = '';
      ref.retryAt = Date.now() + RETRY_DELAY;
      // 不提前提交 renderedKey：下次同步仍可重试失败的资源。
    });
  }

  private syncWorkerVisual(
    ref: BuildingNodeRefs, buildingId: BuildingId, worker: ManorPet | undefined, skin: ManorProfile['skin'], now: number,
  ): void {
    const key = worker ? `${worker.uid}:${worker.defId}:${worker.tier}:${skin}` : '';
    ref.workerHost.active = Boolean(worker);
    if (ref.requestedWorkerKey !== key) {
      ref.requestedWorkerKey = key;
      ref.workerVersion++;
      ref.renderedWorkerKey = '';
      ref.loadingWorkerKey = '';
      ref.workerRetryAt = 0;
      // 即使从 A 切至 B 又切回 A，也必须让 actor 收到最新请求以撤销 B 的加载。
      if (!worker) {
        ref.actor?.dispose();
        ref.actor = null;
      }
    }
    if (!worker) return;
    const moodKey = isAffinityPet(buildingId, worker) ? 'common/fx/work_hammer' : 'common/fx/work_sweat';
    this.syncSprite(ref.workerMood, moodKey, 29, 29, now);
    if (ref.renderedWorkerKey === key || ref.loadingWorkerKey === key || now < ref.workerRetryAt) return;
    const version = ++ref.workerVersion;
    ref.loadingWorkerKey = key;
    if (!ref.actor) ref.actor = new PaintedActor(ref.workerHost, 'WorkerActor', this.loader);
    const actor = ref.actor;
    // applySpine 的 0.5 × 0.44，保留旧 worker 约 0.22 的最终骨骼比例。
    void actor.setArt(resolveUnitArtKeys(worker.defId, worker.tier, skin), {
      size: 68, spineScaleMultiplier: 0.44, animation: 'idle',
    }).then(() => {
      if (this.disposed || version !== ref.workerVersion || actor !== ref.actor) return;
      ref.renderedWorkerKey = key;
      ref.loadingWorkerKey = '';
      ref.workerRetryAt = 0;
      ref.workerMood.host.setSiblingIndex(ref.workerHost.children.length - 1);
    }).catch(() => {
      if (version !== ref.workerVersion || this.disposed) return;
      ref.loadingWorkerKey = '';
      ref.workerRetryAt = Date.now() + RETRY_DELAY;
    });
  }

  private onClickBuilding(id: BuildingId): void {
    const ref = this.buildingRefs.get(id);
    if (ref) this.bounceBuilding(ref, false);
    const alreadyOpen = this.drawerNode.active && this.selectedBuilding !== null;
    if (this.selectedBuilding !== id) this.drawerPage = 0;
    this.selectedBuilding = id;
    this.drawerSignature = '';
    this.syncBuildingDrawer(id);
    this.drawerBackdrop.active = true;
    if (alreadyOpen) return;
    const wasActive = this.drawerNode.active;
    this.drawerNode.active = true;
    const transition = ++this.drawerTransition;
    Tween.stopAllByTarget(this.drawerNode);
    if (!wasActive) this.drawerNode.setPosition(0, DRAWER_HIDDEN_Y, 0);
    tween(this.drawerNode).to(0.28, { position: new Vec3(0, DRAWER_Y, 0) }, { easing: 'cubicOut' }).call(() => {
      if (transition === this.drawerTransition) this.drawerNode.setPosition(0, DRAWER_Y, 0);
    }).start();
  }

  private closeDrawer(): void {
    if (!this.drawerNode.active) return;
    this.selectedBuilding = null;
    const transition = ++this.drawerTransition;
    Tween.stopAllByTarget(this.drawerNode);
    tween(this.drawerNode).to(0.2, { position: new Vec3(0, DRAWER_HIDDEN_Y, 0) }, { easing: 'cubicIn' }).call(() => {
      if (transition !== this.drawerTransition || this.disposed) return;
      this.drawerNode.active = false;
      this.drawerBackdrop.active = false;
    }).start();
  }

  private buildDrawer(): void {
    this.drawerBackdrop.addComponent(UITransform).setContentSize(new Size(DESIGN_WIDTH, DESIGN_HEIGHT));
    const dismissVisual = this.makeNode(this.drawerBackdrop, 'DismissPressLayer');
    this.bindButton(this.drawerBackdrop, () => this.closeDrawer(), dismissVisual);
    this.drawerNode.setPosition(0, DRAWER_HIDDEN_Y, 0);
    this.drawerNode.addComponent(UITransform).setContentSize(new Size(710, 624));
    this.applyUiSprite(this.drawerNode, 'common/ui/panel_drawer', 710, 624, new Color(220, 235, 203, 255));
    // 面板空白区域也接收触摸，避免点穿到底下的建筑与底栏。
    const stop = (event: { propagationStopped: boolean }): void => { event.propagationStopped = true; };
    this.drawerNode.on(Node.EventType.TOUCH_START, stop);
    this.drawerNode.on(Node.EventType.TOUCH_END, stop);
    const title = this.createLabel(this.drawerNode, '', 26, CREAM, -30, 262, 580, 42);
    const close = this.makeNode(this.drawerNode, 'BtnDrawerClose', 308, 263);
    this.applyUiSprite(close, 'common/ui/icon_close', 42, 42);
    close.addComponent(UITransform).setContentSize(new Size(48, 48));
    this.bindButton(close, () => this.closeDrawer());
    const rate = this.createLabel(this.drawerNode, '', 19, CREAM, 0, 214, 644, 44);
    const costs = {} as Record<ManorResource, Label>;
    for (const [index, resource] of RESOURCES.entries()) {
      const x = -220 + index * 220;
      const icon = this.makeNode(this.drawerNode, `Cost_${resource}`, x - 72, 160);
      this.applyUiSprite(icon, RESOURCE_ICONS[resource], 26, 26);
      costs[resource] = this.createLabel(this.drawerNode, '', 18, JADE, x + 16, 160, 172, 38);
    }
    const constraint = this.createLabel(this.drawerNode, '', 18, CREAM, 0, 112, 644, 38);
    const divider = this.makeNode(this.drawerNode, 'Divider', 0, 85);
    this.applyUiSprite(divider, 'common/ui/divider', 638, 4);
    const workerHeading = this.createLabel(this.drawerNode, '', 19, CREAM, 0, 59, 644, 36);
    const rows: WorkerRowRefs[] = [];
    for (let index = 0; index < WORKERS_PER_PAGE; index++) {
      const root = this.makeNode(this.drawerNode, `WorkerChoice_${index}`, 0, 14 - index * 63);
      root.addComponent(UITransform).setContentSize(new Size(622, 55));
      this.applyUiSprite(root, 'common/ui/capsule_res', 622, 55, new Color(198, 224, 179, 255));
      const button = this.bindButton(root, () => this.chooseDrawerWorker(index));
      const portraitHost = this.makeNode(root, 'Portrait', -276, 0);
      const portrait = this.createSpriteSlot(portraitHost);
      const label = this.createLabel(root, '', 18, CREAM, 20, 0, 524, 48);
      label.horizontalAlign = Label.HorizontalAlign.LEFT;
      rows.push({ root, button, portrait, label });
    }
    const empty = this.createLabel(this.drawerNode, '暂无可派驻伙伴，特训结束并领取后可派驻', 18, CREAM, 0, -42, 622, 70);
    const previous = this.createDrawerButton('PreviousWorkers', '上一页', -220, -168, 116, 38, 'common/ui/btn_secondary_n').button;
    const next = this.createDrawerButton('NextWorkers', '下一页', 220, -168, 116, 38, 'common/ui/btn_secondary_n').button;
    previous.node.on(Button.EventType.CLICK, () => this.changeWorkerPage(-1));
    next.node.on(Button.EventType.CLICK, () => this.changeWorkerPage(1));
    const pageLabel = this.createLabel(this.drawerNode, '', 17, CREAM, 0, -168, 230, 36);
    const upgrade = this.createDrawerButton('BtnUpgrade', '', -156, -250, 290, 70, 'common/ui/btn_primary_n');
    upgrade.button.node.on(Button.EventType.CLICK, () => {
      if (this.selectedBuilding) this.handlers?.onUpgradeBuilding(this.selectedBuilding);
    });
    this.addButtonHighlight(upgrade.button.node, 290);
    upgrade.label.node.setSiblingIndex(upgrade.button.node.children.length - 1);
    const secondary = this.createDrawerButton('BtnDrawerSecondary', '', 156, -250, 290, 70, 'common/ui/btn_ad_n');
    secondary.button.node.on(Button.EventType.CLICK, () => {
      const id = this.selectedBuilding;
      const profile = this.profileRef;
      if (!id || !profile) return;
      const activeJob = this.activeJobByBuilding.get(id);
      if (activeJob) {
        if (Date.now() >= activeJob.readyAt) this.handlers?.onCollectJob(activeJob.id);
        else this.handlers?.onSpeedupJobByAd(activeJob.id);
        return;
      }
      if (id === 'altar') {
        this.handlers?.onBreakthrough();
      } else if (id === 'workshop') {
        const lv = profile.buildings.workshop || 0;
        this.handlers?.onCraftBall(lv >= 2 ? 'ultra' : 'great');
      } else if (id === 'dojo') {
        const busyPetUids = new Set(profile.jobs.filter(j => !j.collected && j.petUid).map(j => j.petUid));
        const idlePet = profile.pets.find(p => !p.assignedBuilding && !busyPetUids.has(p.uid));
        if (!idlePet) {
          this.showToast('请先撤下一位驻守伙伴再来特训');
          return;
        }
        this.handlers?.onTrainPet(idlePet.uid);
      } else {
        this.handlers?.onCollectBuilding(id, true);
      }
    });
    this.drawer = {
      title, rate, costs, constraint, workerHeading, rows, empty, pageLabel, previous, next,
      upgrade: upgrade.button, upgradeLabel: upgrade.label,
      secondary: secondary.button, secondaryLabel: secondary.label,
    };
  }

  private createDrawerButton(
    name: string, text: string, x: number, y: number, width: number, height: number, key: string,
  ): { button: Button; label: Label } {
    const node = this.makeNode(this.drawerNode, name, x, y);
    node.addComponent(UITransform).setContentSize(new Size(width, height));
    this.applyUiSprite(node, key, width, height, new Color(205, 232, 189, 255));
    const button = this.bindButton(node, () => {});
    const label = this.createLabel(node, text, height < 50 ? 16 : 22, CREAM, 0, 0, width - 16, height - 6);
    return { button, label };
  }

  private eligibleWorkers(profile: ManorProfile, id: BuildingId): ManorPet[] {
    const training = new Set(profile.jobs.filter(job => !job.collected && job.petUid).map(job => job.petUid));
    return profile.pets.filter(pet => !training.has(pet.uid)).sort((a, b) =>
      Number(b.assignedBuilding === id) - Number(a.assignedBuilding === id)
      || Number(isAffinityPet(id, b)) - Number(isAffinityPet(id, a)));
  }

  private syncBuildingDrawer(id: BuildingId, now = Date.now()): void {
    const profile = this.profileRef;
    if (!profile) return;
    const def = BUILDING_DEFS[id];
    const level = profile.buildings[id] || 0;
    const resource = def.outputResource;
    const activeJob = profile.jobs.find(job => !job.collected && job.buildingId === id);
    if (activeJob) this.activeJobByBuilding.set(id, activeJob);
    else this.activeJobByBuilding.delete(id);
    const jobRemainingSec = activeJob ? Math.max(0, Math.ceil((activeJob.readyAt - now) / 1000)) : -1;

    const pets = this.eligibleWorkers(profile, id);
    const pages = Math.max(1, Math.ceil(pets.length / WORKERS_PER_PAGE));
    this.drawerPage = Math.max(0, Math.min(pages - 1, this.drawerPage));
    const signature = [
      id, profile.skin, level, profile.buildings.center, profile.rank,
      ...RESOURCES.map(res => Math.floor(profile[res])),
      profile.balls.normal, profile.balls.great, profile.balls.ultra,
      activeJob ? `${activeJob.id}:${jobRemainingSec}` : 'nojob',
      resource ? Math.floor(profile.accrued[resource]) : 0, this.drawerPage,
      ...pets.map(pet => `${pet.uid}:${pet.defId}:${pet.tier}:${pet.level}:${pet.assignedBuilding}`),
    ].join('|');
    if (signature === this.drawerSignature) {
      // 失败的头像仍可重试，但既有详情和 worker 节点不重建。
      this.syncDrawerPortraits(profile, now);
      return;
    }
    this.drawerSignature = signature;
    const meta = resolveBuildingArtKeys(id, level, profile.skin);
    const full = level >= def.maxLevel;
    const nextLevel = level + 1;
    const cost = full ? undefined : def.costs[nextLevel];
    const centerReady = id === 'center' || profile.buildings.center >= nextLevel;
    const affordable = Boolean(cost && RESOURCES.every(res => profile[res] >= cost[res]));
    this.setLabel(this.drawer.title, `${meta.name} · ${level > 0 ? `${level}阶` : '待建造'}`);
    const rate = getBuildingRatePerMinute(profile, id);
    const roleHint =
      id === 'center' ? '主殿阶数决定各设施扩建上限'
        : id === 'dojo' ? '消耗90金币+3树果特训伙伴升阶'
          : `持球：普×${profile.balls.normal} 超×${profile.balls.great} 高×${profile.balls.ultra}`;
    this.setLabel(this.drawer.rate, resource
      ? `产出 ${rate} ${RESOURCE_NAMES[resource]}/分 · 待收获 ${Math.floor(profile.accrued[resource])}/${def.storageCap?.[level] ?? 0}`
      : roleHint);
    for (const res of RESOURCES) {
      this.setLabel(this.drawer.costs[res], full ? '已满阶' : cost ? `${Math.floor(profile[res])} / ${cost[res]}` : '暂无配置');
      this.drawer.costs[res].color = full || (cost && profile[res] >= cost[res]) ? JADE : SHORTAGE;
    }
    this.setLabel(this.drawer.constraint, full ? '已达最高阶 · 无需继续扩建'
      : !centerReady ? `主殿需达到 ${nextLevel} 阶（当前 ${profile.buildings.center} 阶）`
        : !cost ? '暂不可扩建' : !affordable ? '材料不足 · 绿色为充足，红色为不足'
          : `材料齐备 · 可${level === 0 ? '建造' : '升至'} ${nextLevel} 阶`);
    this.drawer.constraint.color = full || (centerReady && affordable) ? JADE : SHORTAGE;
    this.setLabel(this.drawer.upgradeLabel, full ? '已满阶' : level === 0 ? '修复建造' : '升阶扩建');
    this.setButtonEnabled(this.drawer.upgrade, !full && centerReady && affordable);

    const isJobFacility = id === 'workshop' || id === 'dojo';
    const hasSecondary = id === 'altar' || Boolean(resource) || isJobFacility;
    this.drawer.secondary.node.active = hasSecondary;
    if (activeJob) {
      this.setLabel(this.drawer.secondaryLabel, jobRemainingSec === 0 ? '领取成果' : `加速 (${jobRemainingSec}s)`);
      this.setButtonEnabled(this.drawer.secondary, true);
    } else if (id === 'altar') {
      this.setLabel(this.drawer.secondaryLabel, '渡劫破境');
      this.setButtonEnabled(this.drawer.secondary, level > 0);
    } else if (id === 'workshop') {
      this.setLabel(this.drawer.secondaryLabel, level >= 2 ? '锻造高级球' : '锻造超级球');
      this.setButtonEnabled(this.drawer.secondary, level > 0);
    } else if (id === 'dojo') {
      this.setLabel(this.drawer.secondaryLabel, '特训伙伴');
      this.setButtonEnabled(this.drawer.secondary, level > 0);
    } else {
      this.setLabel(this.drawer.secondaryLabel, '双倍收获');
      this.setButtonEnabled(this.drawer.secondary, level > 0 && Boolean(resource && Math.floor(profile.accrued[resource]) > 0));
    }
    const current = profile.pets.find(pet => pet.assignedBuilding === id);
    const workerName = current ? resolveUnitArtKeys(current.defId, current.tier, profile.skin).name : '暂无驻守';
    this.setLabel(this.drawer.workerHeading, level === 0 ? '建造后可派驻伙伴 · 特训中的伙伴不参与派驻'
      : `${workerName} · 点击派驻，点击当前伙伴可撤下`);
    this.drawerPetUids = pets.slice(this.drawerPage * WORKERS_PER_PAGE, (this.drawerPage + 1) * WORKERS_PER_PAGE).map(pet => pet.uid);
    this.drawer.empty.node.active = pets.length === 0;
    for (const [index, row] of this.drawer.rows.entries()) {
      const pet = pets[this.drawerPage * WORKERS_PER_PAGE + index];
      row.root.active = Boolean(pet);
      if (!pet) continue;
      const name = resolveUnitArtKeys(pet.defId, pet.tier, profile.skin).name;
      const status = pet.assignedBuilding === id ? '驻守中 · 点击撤下'
        : pet.assignedBuilding ? `从${resolveBuildingArtKeys(pet.assignedBuilding, profile.buildings[pet.assignedBuilding], profile.skin).name}调任`
          : '空闲 · 点击派驻';
      this.setLabel(row.label, `${name} ${pet.tier}阶 Lv.${pet.level} · ${status}${isAffinityPet(id, pet) ? ' · 契合' : ''}`);
      row.label.color = pet.assignedBuilding === id || isAffinityPet(id, pet) ? JADE : CREAM;
      this.setButtonEnabled(row.button, level > 0);
    }
    this.setLabel(this.drawer.pageLabel, `${this.drawerPage + 1} / ${pages} · 可派驻 ${pets.length} 位`);
    this.setButtonEnabled(this.drawer.previous, this.drawerPage > 0);
    this.setButtonEnabled(this.drawer.next, this.drawerPage + 1 < pages);
    this.syncDrawerPortraits(profile, now);
  }

  private syncDrawerPortraits(profile: ManorProfile, now: number): void {
    for (const [index, row] of this.drawer.rows.entries()) {
      const pet = profile.pets.find(candidate => candidate.uid === this.drawerPetUids[index]);
      if (!pet || !row.root.active) continue;
      const meta = resolveUnitArtKeys(pet.defId, pet.tier, profile.skin);
      const iconKey = resolveArtEntry(meta.iconKey).key;
      const key = ART_OVERRIDES[iconKey]?.portraitKey ?? meta.iconKey;
      this.syncSprite(row.portrait, key, 44, 44, now);
    }
  }

  private chooseDrawerWorker(index: number): void {
    const id = this.selectedBuilding;
    const profile = this.profileRef;
    const uid = this.drawerPetUids[index];
    if (!id || !profile || !uid || profile.buildings[id] <= 0) return;
    const pet = profile.pets.find(candidate => candidate.uid === uid);
    if (!pet || profile.jobs.some(job => !job.collected && job.petUid === uid)) return;
    this.handlers?.onAssignWorker(id, pet.assignedBuilding === id ? null : uid);
  }

  private changeWorkerPage(delta: number): void {
    if (!this.selectedBuilding) return;
    this.drawerPage += delta;
    this.drawerSignature = '';
    this.syncBuildingDrawer(this.selectedBuilding);
  }

  /** App 在同步新阶数后调用；只有该阶资源真正加载成功才播放反馈。 */
  playBuildingUpgrade(id: BuildingId): void {
    const ref = this.buildingRefs.get(id);
    if (!ref || !ref.requestedKey) return;
    ref.pendingUpgradeKey = ref.requestedKey;
    this.flushBuildingUpgrade(ref);
  }

  private flushBuildingUpgrade(ref: BuildingNodeRefs): void {
    if (!ref.pendingUpgradeKey || ref.renderedKey !== ref.pendingUpgradeKey || !ref.artNode?.isValid) return;
    ref.pendingUpgradeKey = '';
    const pos = ref.root.getPosition();
    void spawnSequenceFx(this.fxLayer, 'common/fx/build_upgrade', {
      loader: this.loader, x: pos.x, y: pos.y + 80,
    }).catch(() => {});
    this.bounceBuilding(ref, true);
    if (ref.skeleton) {
      ref.skeleton.setAnimation(0, 'upgrade', false);
      ref.skeleton.addAnimation(0, 'work', true, 0);
    }
  }

  private bounceBuilding(ref: BuildingNodeRefs, upgraded: boolean): void {
    const node = ref.bounceHost;
    Tween.stopAllByTarget(node);
    node.setScale(1, 1, 1);
    node.setPosition(0, 0, 0);
    tween(node).to(0.08, { scale: new Vec3(1.055, 0.94, 1) })
      .to(upgraded ? 0.2 : 0.14, {
        scale: new Vec3(upgraded ? 0.97 : 0.98, upgraded ? 1.075 : 1.045, 1),
        position: new Vec3(0, upgraded ? 17 : 5, 0),
      }, { easing: 'quadOut' })
      .to(0.22, { scale: new Vec3(1, 1, 1), position: new Vec3(0, 0, 0) }, { easing: 'backOut' }).start();
  }

  /** 仅以成功收获的实际资源和数值显示 +N，包括激励广告翻倍后的数量。 */
  playBuildingHarvest(id: BuildingId, resource: ManorResource, amount: number): void {
    if (amount <= 0 || this.disposed) return;
    const ref = this.buildingRefs.get(id);
    if (!ref) return;
    const pos = ref.root.getPosition();
    const float = this.makeNode(this.fxLayer, `Harvest_${resource}`, pos.x, pos.y + 155);
    const icon = this.makeNode(float, 'ResourceIcon', -76, 0);
    this.applyUiSprite(icon, RESOURCE_ICONS[resource], 30, 30);
    this.createLabel(float, `${RESOURCE_NAMES[resource]} +${amount}`, 25, JADE, 15, 0, 178, 46);
    const opacity = float.addComponent(UIOpacity);
    opacity.opacity = 255;
    tween(float).to(1.05, { position: new Vec3(pos.x, pos.y + 236, 0) }, { easing: 'quadOut' })
      .call(() => this.destroyTree(float)).start();
    tween(opacity).delay(0.6).to(0.43, { opacity: 0 }).start();
  }

  playRankBreakthrough(): void {
    void spawnSequenceFx(this.fxLayer, 'common/fx/rank_breakthrough', { loader: this.loader }).catch(() => {});
  }

  playGachaPull(): void {
    void spawnSequenceFx(this.fxLayer, 'common/fx/gacha_pull', { loader: this.loader }).catch(() => {});
  }

  private bindButton(node: Node, onClick: () => void, pressTarget: Node = node): Button {
    const tf = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    if (tf.width === 0) tf.setContentSize(new Size(140, 64));
    const button = node.addComponent(Button);
    button.transition = 0;
    const base = pressTarget.getScale();
    const basePosition = pressTarget.getPosition();
    let pressed = false;
    const restore = (): void => {
      if (!pressed || !pressTarget.isValid) return;
      pressed = false;
      Tween.stopAllByTarget(pressTarget);
      tween(pressTarget).to(0.16, {
        scale: new Vec3(base.x, base.y, base.z),
        position: new Vec3(basePosition.x, basePosition.y, basePosition.z),
      }, { easing: 'backOut' }).start();
    };
    node.on(Node.EventType.TOUCH_START, () => {
      if (!button.interactable || !pressTarget.isValid) return;
      pressed = true;
      Tween.stopAllByTarget(pressTarget);
      tween(pressTarget).to(0.07, { scale: new Vec3(base.x * 0.94, base.y * 0.94, base.z) }, { easing: 'quadOut' }).start();
    });
    node.on(Node.EventType.TOUCH_END, restore);
    node.on(Node.EventType.TOUCH_CANCEL, restore);
    node.on(Button.EventType.CLICK, () => {
      if (!button.interactable) return;
      // CLICK 在引擎 TOUCH_END 回调中发出；先归还按压控制权，再启动建筑 Q 弹。
      restore();
      this.handlers?.onVibrate?.();
      onClick();
    });
    return button;
  }

  private setButtonEnabled(button: Button, enabled: boolean): void {
    button.interactable = enabled;
    const opacity = button.node.getComponent(UIOpacity) ?? button.node.addComponent(UIOpacity);
    const value = enabled ? 255 : 138;
    if (opacity.opacity !== value) opacity.opacity = value;
  }

  private createSpriteSlot(host: Node): SpriteSlot {
    return { host, renderedKey: '', requestedKey: '', version: 0, pendingNode: null, retryAt: 0 };
  }

  private syncSprite(slot: SpriteSlot, key: string, width: number, height: number, now: number): void {
    if (slot.requestedKey !== key) {
      slot.requestedKey = key;
      slot.version++;
      slot.retryAt = 0;
      if (slot.pendingNode) this.destroyTree(slot.pendingNode);
      slot.pendingNode = null;
    }
    if (slot.renderedKey === key || slot.pendingNode || now < slot.retryAt) return;
    const version = ++slot.version;
    const art = this.makeNode(slot.host, `Sprite_${version}`);
    art.active = false;
    slot.pendingNode = art;
    void this.loader.applySprite(art, key, { width, height }).then(() => {
      if (this.disposed || version !== slot.version || !slot.host.isValid) {
        this.destroyTree(art);
        return;
      }
      for (const child of [...slot.host.children]) if (child !== art) this.destroyTree(child);
      art.active = true;
      slot.renderedKey = key;
      slot.pendingNode = null;
      slot.retryAt = 0;
    }).catch(() => {
      this.destroyTree(art);
      if (version !== slot.version || this.disposed) return;
      slot.pendingNode = null;
      slot.retryAt = Date.now() + RETRY_DELAY;
    });
  }

  private applyUiSprite(node: Node, key: string, width: number, height: number, tint?: Color): void {
    void this.loader.applySprite(node, key, { width, height }).then(sprite => {
      if (node.isValid && tint) sprite.color = tint;
    }).catch(() => {});
  }

  private applyFxSprite(node: Node, key: string, width: number, height: number, tint: Color): void {
    void this.loader.loadSequenceFrames(key).then(sequence => {
      if (this.disposed || !node.isValid || !sequence.frames.length) return;
      const sprite = node.getComponent(Sprite) ?? node.addComponent(Sprite);
      sprite.spriteFrame = sequence.frames[Math.floor(sequence.frames.length / 2)];
      sprite.sizeMode = Sprite.SizeMode.CUSTOM;
      sprite.type = Sprite.Type.SIMPLE;
      sprite.color = tint;
      (node.getComponent(UITransform) ?? node.addComponent(UITransform)).setContentSize(new Size(width, height));
    }).catch(() => {});
  }

  private createLabel(
    parent: Node, text: string, fontSize: number, color: Color, x = 0, y = 0, width = 420, height = 80,
  ): Label {
    const node = this.makeNode(parent, 'Label', x, y);
    node.addComponent(UITransform).setContentSize(new Size(width, height));
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontSize;
    label.lineHeight = Math.round(fontSize * 1.3);
    label.color = color;
    label.enableOutline = true;
    label.outlineColor = INK;
    label.outlineWidth = 2;
    label.overflow = Label.Overflow.SHRINK;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    return label;
  }

  private setLabel(label: Label, value: string): void {
    if (label.string !== value) label.string = value;
  }

  private makeNode(parent: Node, name: string, x = 0, y = 0): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    node.setPosition(x, y, 0);
    parent.addChild(node);
    return node;
  }

  private destroyTree(node: Node): void {
    if (!node.isValid) return;
    this.stopTreeTweens(node);
    node.active = false;
    node.removeFromParent();
    node.destroy();
  }

  private stopTreeTweens(node: Node): void {
    Tween.stopAllByTarget(node);
    const opacity = node.getComponent(UIOpacity);
    if (opacity) Tween.stopAllByTarget(opacity);
    for (const child of node.children) this.stopTreeTweens(child);
  }

  onDestroy(): void {
    this.disposed = true;
    this.drawerTransition++;
    for (const ref of this.buildingRefs.values()) {
      ref.loadVersion++;
      ref.workerVersion++;
      ref.actor?.dispose();
      ref.actor = null;
    }
    this.stopTreeTweens(this.node);
    this.unscheduleAllCallbacks();
  }
}
