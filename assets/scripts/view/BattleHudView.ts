import {
  Button,
  Color,
  Component,
  Label,
  Node,
  Sprite,
  UITransform,
  Vec3,
  _decorator,
  tween,
  type Tween,
} from 'cc';
import type { BattleSim } from '../core/BattleSim';
import { RELIC_DEFS, UNIT_DEFS } from '../core/catalog';
import type { BagItem, BattleRewards, ElementType, PlacedUnitStats, ShopOffer, SkinBundleId, TalentDef } from '../core/types';
import { ArtLoader, sharedArtLoader, type ApplySpriteOptions } from './ArtLoader';
import { PaintedActor } from './PaintedActor';
import {
  DESIGN_WIDTH,
  getDesignSize,
  resolveRelicArtKeys,
  resolveTalentArtKeys,
  resolveUnitArtKeys,
  topLeftToCocos,
} from './ViewLayout';

const { ccclass } = _decorator;

const ELEMENT_LABELS: Readonly<Record<ElementType, string>> = {
  fire: '火系',
  water: '水系',
  grass: '草系',
  electric: '电系',
  poison: '毒系',
  ice: '冰系',
  normal: '无属',
  ground: '地系',
  rock: '岩系',
  steel: '钢系',
  dragon: '龙系',
  psychic: '超能',
  ghost: '幽灵',
  dark: '恶系',
  fairy: '妖精',
  flying: '飞行',
  fighting: '格斗',
  bug: '虫系',
};

export interface BattleHudHandlers {
  readonly onToggleSpeed: () => void;
  readonly onBuyShop: (index: number) => void;
  readonly onRefreshShop: () => void;
  readonly onRefreshShopByAd: () => void;
  readonly onExpandBagByAd: () => void;
  readonly onStartWave: () => void;
  readonly onPickTalent: (index: number) => void;
  readonly onClaimAllTalentsByAd: () => void;
  readonly onCaptureBoss: (guaranteedByAd: boolean) => void;
  readonly onThunderReviveByAd: () => void;
  readonly onGiveUpToSettle: () => void;
  readonly onBackToManor: () => void;
  readonly onRetreatToManor?: () => void;
  readonly onSellBagItem?: (uid: string) => void;
  readonly onToggleMute?: () => void;
  /** App integration can forward this to DouyinSDK.vibrate('light'). */
  readonly onVibrate?: () => void;
}

interface ArtRequest {
  readonly key: string;
  readonly signature: string;
  readonly options: ApplySpriteOptions;
  readonly fillRatio?: () => number;
  readonly tint?: Color;
  readonly host: Node;
  readonly loader: ArtLoader;
  promise: Promise<Sprite | null>;
}

interface ButtonBinding {
  readonly press: () => void;
  readonly release: () => void;
  readonly click: () => void;
  readonly baseScale: Vec3;
  animation: Tween<Node> | null;
}

function clampRatio(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

/** Battle HUD, shop, phase modals and interaction feedback. */
@ccclass('BattleHudView')
export class BattleHudView extends Component {
  private loader: ArtLoader = sharedArtLoader;
  private handlers: BattleHudHandlers | null = null;
  private skin: SkinBundleId = 'original-xianfu';

  private hudRoot!: Node;
  private bottomRoot!: Node;
  private modalRoot!: Node;
  private bossWarningNode!: Node;
  private toastNode!: Node;
  private toastLabel!: Label;
  private plaqueLabel!: Label;
  private goldLabel!: Label;
  private wallHpLabel!: Label;
  private wallBarFill!: Node;
  private waveBarFill!: Node;
  private waveNodesLayer!: Node;
  private speedBtnNode!: Node;
  private muteLabel!: Label;
  private boardSummaryLabel!: Label;
  private shopSlotNodes: Node[] = [];
  private shopPanel!: Node;
  private itemInspector: Node | null = null;
  private talentModal: Node | null = null;
  private captureModal: Node | null = null;
  private rescueModal: Node | null = null;
  private settleModal: Node | null = null;
  private captureActor: PaintedActor | null = null;

  private readonly artRequests = new Map<Node, ArtRequest>();
  private readonly buttonBindings = new Map<Node, ButtonBinding>();
  private readonly labelShadows = new Map<Label, Label>();
  private toastTween: Tween<Node> | null = null;
  private bossWarningRemaining = 0;
  private wallRatio = 1;
  private waveRatio = 0;
  private lastShopSignature = '';
  private lastWaveSignature = '';
  private lastModalPhase = '';
  private battle: BattleSim | null = null;
  private disposed = false;

  onLoad(): void {
    this.ensureUiStructure();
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

  private ensureUiStructure(): void {
    if (this.disposed || this.hudRoot) return;
    this.hudRoot = this.createChild(this.node, 'HudTop');
    this.bottomRoot = this.createChild(this.node, 'BottomBuildUi');
    this.modalRoot = this.createChild(this.node, 'ModalOverlays');
    this.buildTopHud();
    this.buildBottomShopBar();
    this.buildBossWarningAndToast();
  }

  private buildTopHud(): void {
    const bar = this.createChild(this.hudRoot, 'HudBar');
    const barPos = topLeftToCocos(0, 0, DESIGN_WIDTH, 108);
    bar.setPosition(barPos.x, barPos.y, 0);
    void this.applyArt(bar, 'common/ui/hud_bar', { width: DESIGN_WIDTH, height: 108 });

    const plaque = this.createChild(this.hudRoot, 'HudPlaque');
    const plaquePos = topLeftToCocos(220, 8, 310, 66);
    plaque.setPosition(plaquePos.x, plaquePos.y, 0);
    void this.applyArt(plaque, 'common/ui/hud_plaque', { width: 310, height: 66 });
    this.plaqueLabel = this.createLabel(plaque, '第1波', 23, new Color(255, 245, 214, 255), 0, 0, 286, 46);

    const goldCapsule = this.createChild(this.hudRoot, 'GoldCapsule');
    const capPos = topLeftToCocos(16, 16, 180, 56);
    goldCapsule.setPosition(capPos.x, capPos.y, 0);
    void this.applyArt(goldCapsule, 'common/ui/capsule_res', { width: 180, height: 56 });
    const goldIcon = this.createChild(goldCapsule, 'IconGold');
    goldIcon.setPosition(-58, 0, 0);
    void this.applyArt(goldIcon, 'common/ui/icon_gold', { width: 38, height: 38 });
    this.goldLabel = this.createLabel(goldCapsule, '0', 24, Color.WHITE, 20, 0, 116, 44);

    const retreat = this.createChild(this.hudRoot, 'BtnRetreatHome');
    const retreatPos = topLeftToCocos(572, 16, 68, 68);
    retreat.setPosition(retreatPos.x, retreatPos.y, 0);
    this.bindButton(retreat, () => (this.handlers?.onRetreatToManor ?? this.handlers?.onBackToManor)?.());
    void this.applyArt(retreat, 'common/ui/btn_icon_n', { width: 68, height: 68 });
    const homeIcon = this.createChild(retreat, 'IconHome');
    void this.applyArt(homeIcon, 'common/ui/icon_home', { width: 38, height: 38 });

    this.speedBtnNode = this.createChild(this.hudRoot, 'BtnSpeed');
    const speedPos = topLeftToCocos(654, 14, 80, 72);
    this.speedBtnNode.setPosition(speedPos.x, speedPos.y, 0);
    this.bindButton(this.speedBtnNode, () => this.handlers?.onToggleSpeed());
    void this.applyArt(this.speedBtnNode, 'common/ui/hud_speed_x1', { width: 80, height: 72 });

    const muteBtn = this.createChild(this.hudRoot, 'BtnBattleMute');
    const mutePos = topLeftToCocos(16, 700, 120, 48);
    muteBtn.setPosition(mutePos.x, mutePos.y, 0);
    this.bindButton(muteBtn, () => this.handlers?.onToggleMute?.());
    void this.applyArt(muteBtn, 'common/ui/btn_secondary_n', { width: 120, height: 48 });
    this.muteLabel = this.createLabel(muteBtn, '音效: 开', 18, Color.WHITE, 0, 0, 108, 36);

    const summaryCard = this.createChild(this.hudRoot, 'BoardSummaryCard');
    const summaryPos = topLeftToCocos(606, 700, 132, 152);
    summaryCard.setPosition(summaryPos.x, summaryPos.y, 0);
    void this.applyArt(summaryCard, 'common/ui/panel_building', { width: 132, height: 152 }, undefined, new Color(36, 56, 52, 232));
    this.createLabel(summaryCard, '阵容战力', 17, new Color(255, 232, 168, 255), 0, 50, 118, 26);
    this.boardSummaryLabel = this.createLabel(summaryCard, 'DPS 0\n共鸣 0\n伙伴 0', 18, Color.WHITE, 0, -14, 118, 92);

    const waveBg = this.createChild(this.hudRoot, 'WaveBarBg');
    const wavePos = topLeftToCocos(165, 80, 420, 24);
    waveBg.setPosition(wavePos.x, wavePos.y, 0);
    void this.applyArt(waveBg, 'common/ui/bar_wave_bg', { width: 420, height: 24 });
    this.waveBarFill = this.createChild(this.hudRoot, 'WaveBarFill');
    this.waveBarFill.setPosition(wavePos.x, wavePos.y, 0);
    void this.applyArt(
      this.waveBarFill,
      'common/ui/bar_wave_fill',
      { width: 420, height: 24, sliced: false },
      () => this.waveRatio,
      new Color(245, 198, 72, 255),
    );
    this.waveNodesLayer = this.createChild(this.hudRoot, 'WaveNodes');
    this.waveNodesLayer.setPosition(wavePos.x, wavePos.y, 0);

    const wallPos = topLeftToCocos(125, 642, 500, 32);
    const wallBg = this.createChild(this.hudRoot, 'WallBarBg');
    wallBg.setPosition(wallPos.x, wallPos.y, 0);
    void this.applyArt(wallBg, 'common/ui/bar_wall_bg', { width: 500, height: 32 });
    this.wallBarFill = this.createChild(this.hudRoot, 'WallBarFill');
    this.wallBarFill.setPosition(wallPos.x, wallPos.y, 0);
    void this.applyArt(
      this.wallBarFill,
      'common/ui/bar_wall_fill',
      { width: 500, height: 32, sliced: false },
      () => this.wallRatio,
      new Color(78, 208, 122, 255),
    );
    // Text comes after both bar renderers, so the fill cannot paint over its glyphs.
    const wallText = this.createChild(this.hudRoot, 'WallHpText');
    wallText.setPosition(wallPos.x, wallPos.y, 0);
    this.wallHpLabel = this.createLabel(wallText, '防线 100/100', 20, Color.WHITE, 0, 0, 460, 30);
  }

  private buildBottomShopBar(): void {
    this.shopPanel = this.createChild(this.bottomRoot, 'ShopPanel');
    // Bag ownership remains in BagView; these cards stay inside y=1024..1164.
    for (let index = 0; index < 3; index++) {
      const slot = this.createChild(this.shopPanel, `ShopSlot_${index}`);
      const pos = topLeftToCocos(28 + index * 238, 1024, 224, 140);
      slot.setPosition(pos.x, pos.y, 0);
      slot.addComponent(UITransform).setContentSize(224, 140);
      this.bindButton(slot, () => this.handlers?.onBuyShop(index));
      this.shopSlotNodes.push(slot);
    }

    const expand = this.createChild(this.shopPanel, 'BtnExpandBag');
    const expandPos = topLeftToCocos(30, 1192, 80, 84);
    expand.setPosition(expandPos.x, expandPos.y, 0);
    this.bindButton(expand, () => this.handlers?.onExpandBagByAd());
    void this.applyArt(expand, 'common/ui/btn_icon_n', { width: 80, height: 84 });
    const bagIcon = this.createChild(expand, 'IconBag');
    void this.applyArt(bagIcon, 'common/ui/icon_bag', { width: 44, height: 44 });
    this.createLabel(expand, '扩格', 17, new Color(255, 244, 211, 255), 0, -57, 80, 24);

    const refresh = this.createChild(this.shopPanel, 'BtnRefreshShop');
    const refreshPos = topLeftToCocos(124, 1192, 180, 84);
    refresh.setPosition(refreshPos.x, refreshPos.y, 0);
    this.bindButton(refresh, () => this.handlers?.onRefreshShop());
    void this.applyArt(refresh, 'common/ui/btn_secondary_n', { width: 180, height: 84 });
    this.createLabel(refresh, '刷新 (2)', 23, Color.WHITE, 0, 0, 160, 54);

    const adRefresh = this.createChild(this.shopPanel, 'BtnAdRefresh');
    const adPos = topLeftToCocos(316, 1192, 180, 84);
    adRefresh.setPosition(adPos.x, adPos.y, 0);
    this.bindButton(adRefresh, () => this.handlers?.onRefreshShopByAd());
    void this.applyArt(adRefresh, 'common/ui/btn_ad_n', { width: 180, height: 84 });
    this.attachAdVideoIcon(adRefresh, -56);
    this.createLabel(adRefresh, '免费刷新', 21, Color.WHITE, 22, 0, 126, 54);

    const start = this.createChild(this.shopPanel, 'BtnStartWave');
    const startPos = topLeftToCocos(508, 1192, 212, 84);
    start.setPosition(startPos.x, startPos.y, 0);
    this.bindButton(start, () => this.handlers?.onStartWave());
    void this.applyArt(start, 'common/ui/btn_primary_n', { width: 212, height: 84 });
    this.createLabel(start, '开始守阵', 25, Color.WHITE, 0, 0, 188, 54);
  }

  private buildBossWarningAndToast(): void {
    this.bossWarningNode = this.createChild(this.modalRoot, 'BossWarning');
    const warningPos = topLeftToCocos(0, 240, DESIGN_WIDTH, 160);
    this.bossWarningNode.setPosition(warningPos.x, warningPos.y, 0);
    this.bossWarningNode.active = false;
    void this.applyArt(this.bossWarningNode, 'common/ui/boss_warning', { width: DESIGN_WIDTH, height: 160 });
    this.toastNode = this.createChild(this.modalRoot, 'Toast');
    const toastPos = topLeftToCocos(135, 130, 480, 72);
    this.toastNode.setPosition(toastPos.x, toastPos.y, 0);
    this.toastNode.active = false;
    void this.applyArt(this.toastNode, 'common/ui/toast_bg', { width: 480, height: 72 });
    this.toastLabel = this.createLabel(this.toastNode, '', 23, Color.WHITE, 0, 0, 440, 56);
  }

  init(skin: SkinBundleId, handlers: BattleHudHandlers, loader: ArtLoader = sharedArtLoader): void {
    if (this.disposed) return;
    const loaderChanged = this.loader !== loader;
    this.loader = loader;
    this.skin = skin;
    this.handlers = handlers;
    this.ensureUiStructure();
    this.clearPhaseModals();
    this.battle = null;
    this.lastShopSignature = '';
    this.lastWaveSignature = '';
    this.lastModalPhase = '';
    this.onDisable();
    if (loaderChanged) {
      for (const [node, request] of [...this.artRequests]) {
        void this.applyArt(node, request.key, request.options, request.fillRatio, request.tint);
      }
    }
  }

  setSkin(skin: SkinBundleId): void {
    this.skin = skin;
    this.lastShopSignature = '';
  }

  setMuted(muted: boolean): void {
    if (this.disposed) return;
    this.ensureUiStructure();
    this.setLabelText(this.muteLabel, muted ? '音效: 关' : '音效: 开');
  }

  syncBoardSummary(totalDps: number, synergyCount: number, unitCount: number): void {
    if (this.disposed) return;
    this.ensureUiStructure();
    this.setLabelText(this.boardSummaryLabel, `DPS ${Math.round(totalDps)}\n共鸣 ${synergyCount}\n伙伴 ${unitCount}`);
  }

  showItemInspector(item: BagItem, stats: PlacedUnitStats | null, refund: number, canSell = true): void {
    if (this.disposed) return;
    this.ensureUiStructure();
    this.hideItemInspector();

    const card = this.createChild(this.modalRoot, 'ItemInspectorCard');
    card.setPosition(0, 110, 0);
    card.setSiblingIndex(this.modalRoot.children.length - 1);
    this.itemInspector = card;
    void this.applyArt(card, 'common/ui/panel_building', { width: 520, height: 220 }, undefined, new Color(40, 58, 52, 245));

    const meta = item.kind === 'unit'
      ? resolveUnitArtKeys(item.defId, item.tier, this.skin)
      : resolveRelicArtKeys(item.defId, this.skin);

    const icon = this.createChild(card, 'InspectorIcon');
    icon.setPosition(-196, 26, 0);
    void this.applyArt(icon, meta.iconKey, { width: 88, height: 88 });

    const tierText = item.kind === 'unit' ? `${item.tier}阶 · ` : '携带物 · ';
    const primaryElem: ElementType = stats?.element ?? UNIT_DEFS[item.defId]?.types[0] ?? 'normal';
    const title = item.kind === 'unit'
      ? `${tierText}${meta.name} (${ELEMENT_LABELS[primaryElem]})`
      : `${tierText}${meta.name}`;
    this.createLabel(card, title, 22, new Color(255, 240, 192, 255), 42, 68, 356, 38);
    this.createLabel(card, this.formatInspectorStats(item, stats), 19, Color.WHITE, 42, 10, 356, 76);

    const sellBtn = this.createChild(card, 'BtnSellItem');
    sellBtn.setPosition(-96, -68, 0);
    this.bindButton(sellBtn, () => {
      this.hideItemInspector();
      this.handlers?.onSellBagItem?.(item.uid);
    });
    const sellButtonComp = sellBtn.getComponent(Button);
    if (sellButtonComp) sellButtonComp.interactable = canSell;
    void this.applyArt(
      sellBtn,
      'common/ui/btn_secondary_n',
      { width: 210, height: 58 },
      undefined,
      canSell ? undefined : new Color(150, 150, 150, 210),
    );
    this.createLabel(sellBtn, canSell ? `售出 (+${refund}币)` : '不可售出', 20, Color.WHITE, 0, 0, 190, 42);

    const closeBtn = this.createChild(card, 'BtnCloseInspector');
    closeBtn.setPosition(136, -68, 0);
    this.bindButton(closeBtn, () => this.hideItemInspector());
    void this.applyArt(closeBtn, 'common/ui/btn_primary_n', { width: 148, height: 58 });
    this.createLabel(closeBtn, '关闭', 21, Color.WHITE, 0, 0, 130, 42);
  }

  hideItemInspector(): void {
    if (!this.itemInspector) return;
    this.destroyUiNode(this.itemInspector);
    this.itemInspector = null;
  }

  private formatInspectorStats(item: BagItem, stats: PlacedUnitStats | null): string {
    if (item.kind === 'unit') {
      const def = UNIT_DEFS[item.defId];
      const spec = def?.tiers[Math.max(0, Math.min(2, item.tier - 1))];
      const dmg = Math.round(stats?.damage ?? (spec?.baseDamage ?? 10));
      const cd = (stats?.cooldown ?? spec?.cooldown ?? 1).toFixed(2);
      const dps = Math.round(stats?.dps ?? (dmg / Math.max(0.1, Number(cd))));
      const crit = Math.round((stats?.critChance ?? spec?.critChance ?? 0) * 100);
      const extras: string[] = [];
      const chains = stats?.chainTargets ?? spec?.chainTargets ?? 0;
      const burn = stats?.burnStack ?? spec?.burnStack ?? 0;
      const poison = stats?.poisonStack ?? spec?.poisonStack ?? 0;
      const slow = stats?.slowRatio ?? spec?.slowRatio ?? 0;
      const shield = stats?.shieldHeal ?? spec?.shieldHeal ?? 0;
      if (chains > 1) extras.push(`连锁${chains}`);
      if (burn > 0) extras.push(`灼烧+${burn}`);
      if (poison > 0) extras.push(`剧毒+${poison}`);
      if (slow > 0) extras.push(`减速${Math.round(slow * 100)}%`);
      if (shield > 0) extras.push(`回墙+${Math.round(shield)}`);
      return `伤害 ${dmg}  攻速 ${cd}s  暴击 ${crit}%\n秒伤 DPS ${dps}${extras.length ? `  [${extras.join(' ')}]` : ''}`;
    }
    const relic = RELIC_DEFS[item.defId];
    if (!relic) return '提供背包邻格/全队增益。';
    const traits: string[] = [];
    const target = relic.targetType ? `${ELEMENT_LABELS[relic.targetType]}` : '全属性';
    if (relic.damageMult) traits.push(`${target}伤害+${Math.round(relic.damageMult * 100)}%`);
    if (relic.hasteMult) traits.push(`${target}攻速+${Math.round(relic.hasteMult * 100)}%`);
    if (relic.critBonus) traits.push(`暴击+${Math.round(relic.critBonus * 100)}%`);
    if (relic.extraChain) traits.push(`连锁+${relic.extraChain}`);
    if (relic.burnBonus) traits.push(`灼烧+${relic.burnBonus}`);
    if (relic.poisonBonus) traits.push(`剧毒+${relic.poisonBonus}`);
    if (relic.wallHealPerWave) traits.push(`每波护墙+${relic.wallHealPerWave}`);
    if (relic.lifestealRatio) traits.push(`防线吸盾${Math.round(relic.lifestealRatio * 100)}%`);
    if (relic.surviveOnce) traits.push('濒危免死护盾');
    if (relic.expMult) traits.push(`灵气经验+${Math.round(relic.expMult * 100)}%`);
    return traits.length > 0 ? traits.join(' · ') : '邻接增益携带物。';
  }

  setSpeedMultiplier(mult: number): void {
    if (this.disposed) return;
    this.ensureUiStructure();
    void this.applyArt(this.speedBtnNode, mult > 1 ? 'common/ui/hud_speed_x2' : 'common/ui/hud_speed_x1', { width: 80, height: 72 });
  }

  showBossWarning(): void {
    if (this.disposed) return;
    this.ensureUiStructure();
    this.bossWarningNode.active = true;
    this.bossWarningNode.setSiblingIndex(this.modalRoot.children.length - 1);
    this.bossWarningRemaining = 1.8;
  }

  showToast(message: string): void {
    if (this.disposed) return;
    this.ensureUiStructure();
    this.toastTween?.stop();
    this.toastNode.active = true;
    this.toastNode.setSiblingIndex(this.modalRoot.children.length - 1);
    this.setLabelText(this.toastLabel, message);
    this.toastNode.setScale(0.95, 0.95, 1);
    this.toastTween = tween(this.toastNode)
      .to(0.12, { scale: new Vec3(1, 1, 1) })
      .delay(1.5)
      .call(() => {
        if (this.isLiveNode(this.toastNode)) this.toastNode.active = false;
        this.toastTween = null;
      });
    this.toastTween.start();
  }

  update(dt: number): void {
    if (this.disposed || this.bossWarningRemaining <= 0) return;
    this.bossWarningRemaining = Math.max(0, this.bossWarningRemaining - dt);
    if (this.bossWarningRemaining === 0 && this.bossWarningNode.isValid) this.bossWarningNode.active = false;
  }

  /** Refresh values every frame; rebuild artwork only when the corresponding state changes. */
  syncFromBattle(sim: BattleSim, rewards?: BattleRewards | null): void {
    if (this.disposed) return;
    this.ensureUiStructure();
    if (this.battle !== sim) {
      this.battle = sim;
      this.lastShopSignature = '';
      this.lastWaveSignature = '';
      this.lastModalPhase = '';
      this.clearPhaseModals();
    }
    const totalWaves = sim.stage.waves.length;
    this.setLabelText(this.plaqueLabel, `${sim.stage.name} · ${sim.wave}/${totalWaves}波`);
    this.setLabelText(this.goldLabel, `${sim.gold}`);
    this.setLabelText(this.wallHpLabel, `防线 ${Math.max(0, Math.ceil(sim.wallHp))}/${sim.maxWallHp}`);
    this.wallRatio = clampRatio(sim.wallHp / Math.max(1, sim.maxWallHp));
    this.waveRatio = clampRatio(sim.wave / Math.max(1, totalWaves));
    this.updateFill(this.wallBarFill, this.wallRatio);
    this.updateFill(this.waveBarFill, this.waveRatio);
    this.syncWaveIndicators(sim);

    const showShop = sim.phase === 'prep';
    if (!showShop && this.itemInspector) this.hideItemInspector();
    if (this.shopPanel.active && !showShop) this.resetButtons(this.shopPanel);
    this.shopPanel.active = showShop;
    if (showShop) {
      const signature = `${sim.gold}|${this.skin}|` + sim.shop.map(offer => `${offer.kind}:${offer.defId}:${offer.cost}:${offer.bought}`).join(',');
      if (signature !== this.lastShopSignature) {
        this.lastShopSignature = signature;
        this.renderShopOffers(sim.shop, sim.gold);
      }
    }
    if (sim.phase !== this.lastModalPhase) {
      this.lastModalPhase = sim.phase;
      this.clearPhaseModals();
      if (sim.phase === 'talent') this.openTalentModal(sim.talentChoices);
      else if (sim.phase === 'boss_capture' && sim.pendingBossId) this.openBossCaptureModal(sim.pendingBossId);
      else if (sim.phase === 'ko_rescue') this.openKoRescueModal();
      else if ((sim.phase === 'victory' || sim.phase === 'settled') && rewards) this.openSettlementModal(rewards);
    } else if ((sim.phase === 'victory' || sim.phase === 'settled') && rewards && !this.settleModal) {
      this.openSettlementModal(rewards);
    }
  }

  private updateFill(node: Node, ratio: number): void {
    const sprite = this.artRequests.get(node)?.host.getComponent(Sprite);
    if (sprite?.isValid && sprite.type === Sprite.Type.FILLED) sprite.fillRange = clampRatio(ratio);
  }

  private syncWaveIndicators(sim: BattleSim): void {
    const signature = `${sim.stage.id}|${sim.wave}|${sim.stage.waves.map(wave => `${wave.wave}:${wave.bossId ?? ''}`).join(',')}`;
    if (signature === this.lastWaveSignature) return;
    this.lastWaveSignature = signature;
    this.destroyChildren(this.waveNodesLayer);
    const total = sim.stage.waves.length;
    sim.stage.waves.forEach((wave, index) => {
      const state = wave.wave < sim.wave ? 'done' : wave.wave === sim.wave ? 'current' : 'lock';
      const prefix = wave.bossId ? 'wave_node_boss' : 'wave_node';
      const dot = this.createChild(this.waveNodesLayer, `WaveDot_${wave.wave}`);
      dot.setPosition(total <= 1 ? 0 : -180 + (360 * index) / (total - 1), 0, 0);
      const size = wave.bossId ? 28 : 20;
      void this.applyArt(dot, `common/ui/${prefix}_${state}`, { width: size, height: size });
    });
  }

  private renderShopOffers(offers: readonly ShopOffer[], currentGold: number): void {
    this.shopSlotNodes.forEach((slot, index) => {
      const offer = offers[index];
      slot.active = !!offer;
      const oldContent = slot.getChildByName('OfferContent');
      if (oldContent) this.destroyUiNode(oldContent);
      if (!offer) return;
      this.resetButtons(slot);
      const button = slot.getComponent(Button);
      if (button) button.interactable = !offer.bought;
      void this.applyArt(slot, offer.bought ? 'common/ui/shop_card_sold' : 'common/ui/shop_card_n', { width: 224, height: 140 });
      const content = this.createChild(slot, 'OfferContent');
      content.addComponent(UITransform).setContentSize(224, 140);
      const meta = offer.kind === 'unit' ? resolveUnitArtKeys(offer.defId, 1, this.skin) : resolveRelicArtKeys(offer.defId, this.skin);
      const icon = this.createChild(content, 'OfferIcon');
      icon.setPosition(-66, 6, 0);
      void this.applyArt(icon, meta.iconKey, { width: 64, height: 64 });
      this.createLabel(content, meta.name, 21, new Color(48, 32, 18, 255), 36, 26, 120, 46);
      const cost = this.createChild(content, 'CostCapsule');
      cost.setPosition(36, -32, 0);
      const affordable = !offer.bought && currentGold >= offer.cost;
      void this.applyArt(cost, affordable ? 'common/ui/capsule_cost_ok' : 'common/ui/capsule_cost_deny', { width: 120, height: 38 });
      this.createLabel(cost, offer.bought ? '已购' : `${offer.cost} 币`, 19, Color.WHITE, 0, 0, 104, 32);
    });
  }

  private clearPhaseModals(): void {
    this.hideItemInspector();
    this.captureActor?.dispose();
    this.captureActor = null;
    for (const modal of [this.talentModal, this.captureModal, this.rescueModal, this.settleModal]) {
      if (modal) this.destroyUiNode(modal);
    }
    this.talentModal = null;
    this.captureModal = null;
    this.rescueModal = null;
    this.settleModal = null;
  }

  private createMaskBackdrop(name: string): Node {
    const root = this.createChild(this.modalRoot, name);
    const mask = this.createChild(root, 'Mask');
    void this.applyArt(mask, 'common/ui/panel_mask', { width: DESIGN_WIDTH, height: 1334 });
    // A full-screen button consumes touches behind the modal without triggering game actions.
    mask.addComponent(Button).transition = 0;
    return root;
  }

  private openTalentModal(choices: readonly TalentDef[]): void {
    const root = this.createMaskBackdrop('TalentModal');
    this.talentModal = root;
    const panel = this.createChild(root, 'PanelTalent');
    void this.applyArt(panel, 'common/ui/panel_talent', { width: 720, height: 460 });
    this.createLabel(panel, '选择一项神通', 28, new Color(255, 240, 195, 255), 0, 188, 620, 52);
    choices.forEach((talent, index) => {
      const card = this.createChild(panel, `TalentCard_${index}`);
      card.setPosition(-220 + index * 220, 12, 0);
      this.bindButton(card, () => this.handlers?.onPickTalent(index));
      void this.applyArt(card, `common/ui/frame_talent_${talent.rarity}_n`, { width: 204, height: 288 });
      const art = this.createChild(card, 'TalentArt');
      art.setPosition(0, 16, 0);
      void this.applyArt(art, resolveTalentArtKeys(talent.id).iconKey, { width: 136, height: 180 });
      this.createLabel(card, talent.name, 21, Color.WHITE, 0, -96, 184, 48);
    });
    const all = this.createChild(panel, 'BtnTalentAllAd');
    all.setPosition(0, -184, 0);
    this.bindButton(all, () => this.handlers?.onClaimAllTalentsByAd());
    void this.applyArt(all, 'common/ui/btn_ad_n', { width: 320, height: 74 });
    this.attachAdVideoIcon(all, -112);
    this.createLabel(all, '看视频全拿 3 项', 22, Color.WHITE, 22, 0, 240, 52);
  }

  private openBossCaptureModal(bossId: string): void {
    const root = this.createMaskBackdrop('CaptureModal');
    this.captureModal = root;
    const panel = this.createChild(root, 'PanelCapture');
    void this.applyArt(panel, 'common/ui/panel_window', { width: 580, height: 420 });
    const meta = resolveUnitArtKeys(bossId, 1, this.skin);
    this.createLabel(panel, `收服领主 · ${meta.name}`, 27, Color.WHITE, 0, 152, 528, 60);
    const portraitRoot = this.createChild(panel, 'BossPortrait');
    portraitRoot.setPosition(0, -40, 0);
    const actor = new PaintedActor(portraitRoot, 'CaptureBoss', this.loader);
    this.captureActor = actor;
    void actor.setArt(meta, { size: 156, spineScaleMultiplier: 0.6, animation: 'idle' }).then(() => {
      if (this.captureModal !== root || this.captureActor !== actor || !this.isLiveNode(root)) actor.dispose();
    }).catch((error: unknown) => {
      if (this.captureModal === root && this.isLiveNode(root)) console.warn('[BattleHudView] 捕获角色加载失败', error);
    });
    const normal = this.createChild(panel, 'BtnNormalCapture');
    normal.setPosition(-128, -110, 0);
    this.bindButton(normal, () => this.handlers?.onCaptureBoss(false));
    void this.applyArt(normal, 'common/ui/btn_primary_n', { width: 230, height: 78 });
    this.createLabel(normal, '投掷灵球捕获', 21, Color.WHITE, 0, 0, 206, 52);
    const ad = this.createChild(panel, 'BtnMasterAdCapture');
    ad.setPosition(128, -110, 0);
    this.bindButton(ad, () => this.handlers?.onCaptureBoss(true));
    void this.applyArt(ad, 'common/ui/btn_ad_n', { width: 240, height: 78 });
    this.attachAdVideoIcon(ad, -76);
    this.createLabel(ad, '大师球必捉', 21, Color.WHITE, 20, 0, 176, 52);
  }

  private openKoRescueModal(): void {
    const root = this.createMaskBackdrop('RescueModal');
    this.rescueModal = root;
    const panel = this.createChild(root, 'PanelRescue');
    void this.applyArt(panel, 'common/ui/panel_window', { width: 560, height: 340 });
    this.createLabel(panel, '防线危急！是否召唤天雷救场？', 25, Color.WHITE, 0, 90, 512, 64);
    const revive = this.createChild(panel, 'BtnThunderRevive');
    revive.setPosition(0, -10, 0);
    this.bindButton(revive, () => this.handlers?.onThunderReviveByAd());
    void this.applyArt(revive, 'common/ui/btn_ad_n', { width: 320, height: 84 });
    this.attachAdVideoIcon(revive, -112);
    this.createLabel(revive, '天雷清场满血复活', 23, Color.WHITE, 22, 0, 240, 58);
    const settle = this.createChild(panel, 'BtnGiveUp');
    settle.setPosition(0, -112, 0);
    this.bindButton(settle, () => this.handlers?.onGiveUpToSettle());
    void this.applyArt(settle, 'common/ui/btn_secondary_n', { width: 260, height: 68 });
    this.createLabel(settle, '零挫败结算返乡', 21, Color.WHITE, 0, 0, 232, 50);
  }

  private openSettlementModal(rewards: BattleRewards): void {
    const root = this.createMaskBackdrop('SettleModal');
    this.settleModal = root;
    const panel = this.createChild(root, 'PanelSettle');
    void this.applyArt(panel, 'common/ui/panel_window', { width: 600, height: 480 });
    const title = this.createChild(panel, 'TitleBar');
    title.setPosition(0, 196, 0);
    void this.applyArt(title, 'common/ui/title_bar', { width: 420, height: 86 });
    this.createLabel(title, rewards.victory ? '秘境凯旋' : '满载归庄', 28, Color.WHITE, 0, 0, 380, 58);
    const summary = `金币 +${rewards.gold}   灵果 +${rewards.berries}   晶石 +${rewards.stone}\n击退 ${rewards.kills}   捕获伙伴 ${rewards.capturedSpeciesIds.length}`;
    this.createLabel(panel, summary, 23, Color.WHITE, 0, 30, 544, 160);
    const home = this.createChild(panel, 'BtnBackManor');
    home.setPosition(0, -145, 0);
    this.bindButton(home, () => this.handlers?.onBackToManor());
    void this.applyArt(home, 'common/ui/btn_primary_n', { width: 300, height: 86 });
    this.createLabel(home, '返回庄园', 25, Color.WHITE, 0, 0, 268, 58);
  }

  private attachAdVideoIcon(buttonNode: Node, x: number): void {
    const icon = this.createChild(buttonNode, 'IconAdVideo');
    icon.setPosition(x, 0, 0);
    void this.applyArt(icon, 'common/ui/icon_ad_video', { width: 34, height: 34 });
  }

  /** Each request renders into a fresh child; an older async load can never overwrite a newer skin/card. */
  private applyArt(
    node: Node,
    key: string,
    options: ApplySpriteOptions = {},
    fillRatio?: () => number,
    tint?: Color,
  ): Promise<Sprite | null> {
    if (!this.isLiveNode(node)) return Promise.resolve(null);
    const tintSig = tint ? `${tint.r},${tint.g},${tint.b},${tint.a}` : '';
    const signature = `${key}|${options.width ?? ''}|${options.height ?? ''}|${options.sliced ?? ''}|${tintSig}`;
    const previous = this.artRequests.get(node);
    if (previous?.signature === signature && previous.loader === this.loader && this.isLiveNode(previous.host)) return previous.promise;
    if (previous) this.destroyUiNode(previous.host);
    const design = getDesignSize(key);
    const transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    transform.setContentSize(options.width ?? design.width, options.height ?? design.height);
    const host = this.createChild(node, 'Artwork');
    host.setSiblingIndex(0);
    host.active = false;
    const request: ArtRequest = { key, signature, options, fillRatio, tint, host, loader: this.loader, promise: Promise.resolve(null) };
    this.artRequests.set(node, request);
    request.promise = this.loader.applySprite(host, key, options).then(sprite => {
      if (this.artRequests.get(node) !== request || !this.isLiveNode(host)) return null;
      if (tint) sprite.color = tint;
      if (fillRatio) {
        // applySprite can reset the type asynchronously; always configure after awaiting its result.
        sprite.type = Sprite.Type.FILLED;
        sprite.fillType = Sprite.FillType.HORIZONTAL;
        sprite.fillStart = 0;
        sprite.fillRange = clampRatio(fillRatio());
      }
      host.active = true;
      return sprite;
    }).catch(error => {
      if (this.artRequests.get(node) === request && this.isLiveNode(host)) console.warn('[BattleHudView] 贴图加载失败', key, error);
      return null;
    });
    return request.promise;
  }

  private bindButton(node: Node, onClick: () => void): void {
    if (this.buttonBindings.has(node)) return;
    const transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    if (transform.width === 0 || transform.height === 0) transform.setContentSize(160, 72);
    const button = node.getComponent(Button) ?? node.addComponent(Button);
    button.transition = 0;
    const baseScale = node.getScale();
    const animate = (pressed: boolean): void => {
      if (!this.isLiveNode(node)) return;
      const binding = this.buttonBindings.get(node);
      if (!binding) return;
      binding.animation?.stop();
      const factor = pressed ? 0.94 : 1;
      binding.animation = tween(node).to(pressed ? 0.06 : 0.1, {
        scale: new Vec3(baseScale.x * factor, baseScale.y * factor, baseScale.z),
      }, { easing: 'quadOut' });
      binding.animation.start();
    };
    const press = (): void => { if (button.interactable && button.enabled) animate(true); };
    const release = (): void => animate(false);
    const click = (): void => {
      if (!this.isLiveNode(node) || !button.interactable || !button.enabled) return;
      release();
      // Haptic failure must not prevent the original battle action.
      try { this.handlers?.onVibrate?.(); } catch { /* Optional platform feedback. */ }
      onClick();
    };
    this.buttonBindings.set(node, { press, release, click, baseScale, animation: null });
    node.on(Node.EventType.TOUCH_START, press);
    node.on(Node.EventType.TOUCH_END, release);
    node.on(Node.EventType.TOUCH_CANCEL, release);
    node.on(Button.EventType.CLICK, click);
  }

  private resetButtons(root?: Node): void {
    for (const [node, binding] of this.buttonBindings) {
      if (root) {
        let cursor: Node | null = node;
        while (cursor && cursor !== root) cursor = cursor.parent;
        if (!cursor) continue;
      }
      binding.animation?.stop();
      binding.animation = null;
      if (node.isValid) node.setScale(binding.baseScale);
    }
  }

  private createLabel(parent: Node, text: string, fontSize: number, color: Color, x = 0, y = 0, width?: number, height?: number): Label {
    const holder = this.createChild(parent, 'Text');
    holder.setPosition(x, y, 0);
    const labelWidth = width ?? Math.max(48, (parent.getComponent(UITransform)?.width || 460) - 16 - Math.abs(x) * 2);
    const labelHeight = height ?? Math.max(44, fontSize * 2.4);
    holder.addComponent(UITransform).setContentSize(labelWidth, labelHeight);
    const addLabel = (name: string, tint: Color, yOffset: number): Label => {
      const node = this.createChild(holder, name);
      node.setPosition(0, yOffset, 0);
      node.addComponent(UITransform).setContentSize(labelWidth, labelHeight);
      const label = node.addComponent(Label);
      label.string = text;
      label.fontSize = fontSize;
      label.lineHeight = Math.round(fontSize * 1.3);
      label.color = tint;
      label.overflow = Label.Overflow.SHRINK;
      label.horizontalAlign = Label.HorizontalAlign.CENTER;
      label.verticalAlign = Label.VerticalAlign.CENTER;
      return label;
    };
    // Separate renderer nodes preserve Cocos' one-UIRenderer-per-node rule.
    const shadow = addLabel('Shadow', color.r + color.g + color.b > 390 ? new Color(9, 17, 26, 220) : new Color(255, 245, 218, 150), -2);
    const label = addLabel('Glyphs', color, 0);
    this.labelShadows.set(label, shadow);
    return label;
  }

  private setLabelText(label: Label, text: string): void {
    if (label.string === text) return;
    label.string = text;
    const shadow = this.labelShadows.get(label);
    if (shadow?.isValid) shadow.string = text;
  }

  private destroyChildren(node: Node): void {
    for (const child of [...node.children]) this.destroyUiNode(child);
  }

  private destroyUiNode(node: Node): void {
    const clean = (current: Node): void => {
      const binding = this.buttonBindings.get(current);
      if (binding) {
        binding.animation?.stop();
        current.off(Node.EventType.TOUCH_START, binding.press);
        current.off(Node.EventType.TOUCH_END, binding.release);
        current.off(Node.EventType.TOUCH_CANCEL, binding.release);
        current.off(Button.EventType.CLICK, binding.click);
        this.buttonBindings.delete(current);
      }
      this.artRequests.delete(current);
      if (!current.isValid) return;
      const label = current.getComponent(Label);
      if (label) this.labelShadows.delete(label);
      for (const child of [...current.children]) clean(child);
    };
    clean(node);
    if (!node.isValid) return;
    node.active = false;
    node.removeFromParent();
    node.destroy();
  }

  onDisable(): void {
    this.resetButtons();
    this.toastTween?.stop();
    this.toastTween = null;
    this.bossWarningRemaining = 0;
    if (this.toastNode?.isValid) this.toastNode.active = false;
    if (this.bossWarningNode?.isValid) this.bossWarningNode.active = false;
  }

  onDestroy(): void {
    this.onDisable();
    this.disposed = true;
    this.unscheduleAllCallbacks();
    this.clearPhaseModals();
    for (const root of [this.hudRoot, this.bottomRoot, this.modalRoot]) {
      if (root) this.destroyUiNode(root);
    }
    this.artRequests.clear();
    this.buttonBindings.clear();
    this.labelShadows.clear();
    this.shopSlotNodes = [];
    this.battle = null;
    this.handlers = null;
  }
}
