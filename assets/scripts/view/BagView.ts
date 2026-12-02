import { Component, EventTouch, Node, Size, UIOpacity, UITransform, Vec3, _decorator, tween, type Tween } from 'cc';
import type { BagGrid } from '../core/BagGrid';
import type { BagItem, ElementType, SkinBundleId, SynergyLink } from '../core/types';
import { ArtLoader, sharedArtLoader } from './ArtLoader';
import { previewBagDrop } from './BagDragPreview';
import { spawnSequenceFx } from './SequenceFxPlayer';
import {
  BAG_CELL_GAP,
  BAG_CELL_SIZE,
  BAG_COLS,
  BAG_GRID_HEIGHT,
  BAG_GRID_WIDTH,
  BAG_ROWS,
  bagCellLocalPos,
  bagItemLocalRect,
  topLeftToCocos,
} from './ViewLayout';

const { ccclass } = _decorator;

const SYNERGY_LINE_ELEMENTS = new Set<ElementType>(['fire', 'electric', 'grass', 'water']);
const BAG_CONTENT_SCALE = 0.70;
const BAG_TRAY_TOP = 688;
const BAG_TRAY_WIDTH = 640;
const BAG_TRAY_HEIGHT = 460;

function mapElementToSynergyLineKey(element: ElementType): string {
  if (SYNERGY_LINE_ELEMENTS.has(element)) return `common/fx/synergy_line_${element}`;
  if (element === 'poison' || element === 'bug') return 'common/fx/synergy_line_grass';
  if (element === 'ice') return 'common/fx/synergy_line_water';
  return 'common/fx/synergy_line_electric';
}

interface BagItemView {
  readonly node: Node;
  item: BagItem;
  artSignature: string;
  artReady: boolean;
  artRequest: number;
  displayedIcon: Node | null;
  loadingIcon: Node | null;
  ready: Promise<void> | null;
  motion: Tween<Node> | null;
  returning: boolean;
}

interface MergeHighlight {
  readonly node: Node;
  readonly opacity: UIOpacity;
  readonly signature: string;
}

export interface BagViewCallbacks {
  readonly onBoardChanged?: () => void;
  readonly onSelectItem?: (item: BagItem) => void;
  readonly onDragRejected?: (reason: string) => void;
  readonly onVibrate?: () => void;
}

/**
 * 7×5 背包：只缩放共同父层，保留原网格、图标设计尺寸与宽高比。
 * 托盘 y=688..1010；商店 y=1024..1164、按钮 y=1188..1310 由 BattleHudView 管理。
 */
@ccclass('BagView')
export class BagView extends Component {
  private loader: ArtLoader = sharedArtLoader;
  private bag: BagGrid | null = null;
  private skin: SkinBundleId = 'original-xianfu';
  private callbacks: BagViewCallbacks = {};

  private bagRoot!: Node;
  private trayNode!: Node;
  private cellsLayer!: Node;
  private previewLayer!: Node;
  private mergeHighlightLayer!: Node;
  private itemsLayer!: Node;
  private synergyLayer!: Node;
  private fxLayer!: Node;
  private dragLayer!: Node;

  private readonly cellNodes = new Map<string, Node>();
  private readonly cellArtKeys = new Map<string, string>();
  private readonly itemViews = new Map<string, BagItemView>();
  private readonly previewNodes: Node[] = [];
  private readonly mergeHighlights = new Map<string, MergeHighlight>();
  private readonly pendingLandings = new Set<string>();
  private draggingItem: BagItem | null = null;
  private dragOffset = new Vec3();
  private dragStartLocal = new Vec3();
  private previewSignature = '';
  private synergySignature = '';
  private highlightElapsed = 0;

  onLoad(): void {
    this.ensureLayers();
  }

  private ensureLayers(): void {
    if (this.bagRoot) return;
    this.bagRoot = new Node('BagRoot');
    this.bagRoot.layer = this.node.layer;
    this.node.addChild(this.bagRoot);
    this.bagRoot.addComponent(UITransform).setContentSize(new Size(BAG_TRAY_WIDTH, BAG_TRAY_HEIGHT));
    const width = BAG_TRAY_WIDTH * BAG_CONTENT_SCALE;
    const height = BAG_TRAY_HEIGHT * BAG_CONTENT_SCALE;
    const pos = topLeftToCocos((750 - width) / 2, BAG_TRAY_TOP, width, height);
    this.bagRoot.setPosition(pos.x, pos.y, 0);
    this.bagRoot.setScale(BAG_CONTENT_SCALE, BAG_CONTENT_SCALE, 1);

    this.trayNode = new Node('BagTray');
    this.cellsLayer = new Node('BagCells');
    this.previewLayer = new Node('BagPreview');
    this.mergeHighlightLayer = new Node('BagMergeHighlights');
    this.itemsLayer = new Node('BagItems');
    this.synergyLayer = new Node('BagSynergy');
    this.fxLayer = new Node('BagFx');
    this.dragLayer = new Node('BagDrag');
    for (const layer of [this.trayNode, this.cellsLayer, this.mergeHighlightLayer, this.previewLayer,
      this.itemsLayer, this.synergyLayer, this.fxLayer, this.dragLayer]) {
      layer.layer = this.node.layer;
      this.bagRoot.addChild(layer);
    }
    // DragLayer 只有被拿起的物品，不加整屏 UITransform、事件监听或触摸阻挡组件。
  }

  async bind(bag: BagGrid, skin: SkinBundleId, callbacks: BagViewCallbacks = {}, loader: ArtLoader = sharedArtLoader): Promise<void> {
    this.ensureLayers();
    this.resetInteraction();
    if (loader !== this.loader) {
      this.cellArtKeys.clear();
      for (const view of this.itemViews.values()) view.artSignature = '';
    }
    this.bag = bag;
    this.skin = skin;
    this.callbacks = callbacks;
    this.loader = loader;
    this.synergySignature = '';
    this.destroyChildren(this.synergyLayer);
    this.destroyChildren(this.fxLayer);
    await this.loader.applySprite(this.trayNode, 'common/ui/bag_tray');
    await this.refreshAll();
  }

  setSkin(skin: SkinBundleId): void {
    if (skin === this.skin) return;
    this.skin = skin;
    void this.refreshItems();
  }

  async refreshAll(): Promise<void> {
    await this.refreshCells();
    await this.refreshItems();
  }

  async refreshCells(): Promise<void> {
    if (!this.bag) return;
    this.ensureLayers();
    const tasks: Promise<unknown>[] = [];
    for (let gy = 0; gy < BAG_ROWS; gy++) {
      for (let gx = 0; gx < BAG_COLS; gx++) {
        const k = `${gx},${gy}`;
        let cell = this.cellNodes.get(k);
        if (!cell) {
          cell = new Node(`Cell_${gx}_${gy}`);
          const pos = bagCellLocalPos(gx, gy);
          cell.setPosition(pos.x, pos.y, 0);
          this.cellsLayer.addChild(cell);
          this.cellNodes.set(k, cell);
        }
        const key = this.bag.isUnlocked(gx, gy) ? 'common/ui/bag_cell_normal' : 'common/ui/bag_cell_locked';
        if (this.cellArtKeys.get(k) !== key) {
          this.cellArtKeys.set(k, key);
          tasks.push(this.loader.applySprite(cell, key).catch(err => {
            if (this.cellArtKeys.get(k) === key) this.cellArtKeys.delete(k);
            throw err;
          }));
        }
      }
    }
    this.syncMergeHighlights();
    this.refreshDragPreview();
    await Promise.all(tasks);
  }

  /** 按 UID 复用节点；逐帧同步不会重建图标，也不会覆盖拖拽/回弹的 transform。 */
  async refreshItems(): Promise<void> {
    if (!this.bag) return;
    this.ensureLayers();
    const items = this.bag.getItems();
    const activeUids = new Set(items.map(item => item.uid));
    for (const [uid, view] of this.itemViews) {
      if (activeUids.has(uid)) continue;
      if (this.draggingItem?.uid === uid) {
        this.draggingItem = null;
        this.clearFootprintPreview();
        this.clearMergeHighlights();
      }
      this.disposeItemView(view);
      this.itemViews.delete(uid);
      this.pendingLandings.delete(uid);
    }

    const tasks: Promise<void>[] = [];
    for (const item of items) {
      let view = this.itemViews.get(item.uid);
      if (!view) {
        const node = new Node(`BagItem_${item.uid}`);
        node.addComponent(UITransform);
        this.itemsLayer.addChild(node);
        view = {
          node, item: { ...item }, artSignature: '', artReady: false, artRequest: 0,
          displayedIcon: null, loadingIcon: null, ready: null, motion: null, returning: false,
        };
        this.itemViews.set(item.uid, view);
        this.bindDragEvents(view);
      }
      if (this.draggingItem?.uid === item.uid &&
        (item.kind !== this.draggingItem.kind || item.defId !== this.draggingItem.defId ||
          item.tier !== this.draggingItem.tier || item.x !== this.draggingItem.x || item.y !== this.draggingItem.y)) {
        this.cancelDrag(false);
      }
      const moved = view.item.x !== item.x || view.item.y !== item.y;
      view.item = { ...item };
      const rect = bagItemLocalRect(this.bag.shapeOf(item.kind, item.defId, item.tier), item.x, item.y);
      view.node.getComponent(UITransform)!.setContentSize(new Size(rect.width, rect.height));
      if (moved && view.returning) this.stopItemMotion(view);
      if (this.draggingItem?.uid !== item.uid && !view.returning) view.node.setPosition(rect.x, rect.y, 0);

      const signature = `${this.skin}|${item.kind}|${item.defId}|${item.tier}`;
      if (view.artSignature !== signature) this.loadItemIcon(view, signature);
      if (view.ready) tasks.push(view.ready);
      this.flushLanding(view);
    }
    this.syncMergeHighlights();
    this.refreshDragPreview();
    await Promise.all(tasks);
  }

  private loadItemIcon(view: BagItemView, signature: string): void {
    const item = { ...view.item };
    const request = ++view.artRequest;
    view.artSignature = signature;
    view.artReady = false;
    if (view.loadingIcon) this.disposeNode(view.loadingIcon);
    const icon = new Node(`Icon_${item.tier}`);
    icon.active = false;
    view.node.addChild(icon);
    view.loadingIcon = icon;
    const loading = item.kind === 'unit'
      ? this.loader.applyUnitIcon(icon, item.defId, item.tier, this.skin)
      : this.loader.applyRelicIcon(icon, item.defId, this.skin);
    view.ready = loading.then(() => {
      if (!view.node.isValid || !icon.isValid || request !== view.artRequest ||
        this.itemViews.get(item.uid) !== view) return;
      if (view.displayedIcon) this.disposeNode(view.displayedIcon);
      view.displayedIcon = icon;
      view.loadingIcon = null;
      view.artReady = true;
      icon.active = true;
      if (item.kind === 'unit') {
        const rect = bagItemLocalRect(this.bag!.shapeOf(item.kind, item.defId, item.tier), item.x, item.y);
        const tag = new Node('TierTag');
        tag.setPosition(rect.width / 2 - 12, rect.height / 2 - 12, 0);
        icon.addChild(tag);
        void this.loader.applySprite(tag, `common/ui/tag_tier_${item.tier}`, { width: 22, height: 22 })
          .catch(() => undefined);
      }
      // 异步贴图只更换子节点，不 setScale(1)，也不重启已经进行中的落地动画。
      this.flushLanding(view);
    }).catch(err => {
      if (!view.node.isValid || request !== view.artRequest) return;
      view.artSignature = '';
      if (view.loadingIcon === icon) view.loadingIcon = null;
      this.disposeNode(icon);
      console.warn('[BagView] 图标加载失败', err);
    });
  }

  private bindDragEvents(view: BagItemView): void {
    const node = view.node;
    node.on(Node.EventType.TOUCH_START, (ev: EventTouch) => {
      if (!this.bag || this.draggingItem) return;
      const item = this.bag.getItems().find(other => other.uid === view.item.uid);
      if (!item) return;
      this.stopItemMotion(view);
      this.pendingLandings.delete(item.uid);
      this.draggingItem = { ...item };
      const local = this.touchToBagLocal(ev);
      this.dragStartLocal = new Vec3(local.x, local.y, 0);
      const pos = node.getPosition();
      this.dragOffset = new Vec3(pos.x - local.x, pos.y - local.y, 0);
      node.removeFromParent();
      this.dragLayer.addChild(node);
      node.setSiblingIndex(this.dragLayer.children.length - 1);
      node.setScale(1.08, 1.08, 1);
      this.syncMergeHighlights();
      this.refreshDragPreview();
      this.callbacks.onVibrate?.();
    });

    node.on(Node.EventType.TOUCH_MOVE, (ev: EventTouch) => {
      if (this.draggingItem?.uid !== view.item.uid) return;
      const local = this.touchToBagLocal(ev);
      node.setPosition(local.x + this.dragOffset.x, local.y + this.dragOffset.y, 0);
      this.refreshDragPreview();
    });

    node.on(Node.EventType.TOUCH_END, (ev: EventTouch) => {
      if (!this.bag || this.draggingItem?.uid !== view.item.uid) return;
      const local = this.touchToBagLocal(ev);
      node.setPosition(local.x + this.dragOffset.x, local.y + this.dragOffset.y, 0);
      const item = this.draggingItem;
      const pos = node.getPosition();
      const anchor = this.localPointToGridAnchor(item, pos.x, pos.y);
      const moveDist = Math.hypot(local.x - this.dragStartLocal.x, local.y - this.dragStartLocal.y);
      this.draggingItem = null;
      this.clearFootprintPreview();
      this.clearMergeHighlights();
      this.restoreItemParent(view);
      if (moveDist < 12 && anchor.gx === item.x && anchor.gy === item.y) {
        this.returnItem(view, true);
        this.callbacks.onSelectItem?.(item);
        return;
      }
      const result = this.bag.placeOrMerge({ ...item, x: anchor.gx, y: anchor.gy });
      if (!result.ok) {
        this.returnItem(view);
        this.callbacks.onDragRejected?.(result.reason);
        return;
      }
      // 合成保留的是 target UID，不能对已经被移除的 source 排队。
      this.pendingLandings.add(result.item.uid);
      void this.refreshItems();
      if (result.kind === 'merged') {
        this.playMergeEvolve(result.item.x, result.item.y, result.prevTier, result.nextTier);
      }
      this.callbacks.onBoardChanged?.();
    });
    node.on(Node.EventType.TOUCH_CANCEL, () => {
      if (this.draggingItem?.uid === view.item.uid) this.cancelDrag(true);
    });
  }

  private touchToBagLocal(ev: EventTouch): Vec3 {
    const loc = ev.getUILocation();
    return this.bagRoot.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(loc.x, loc.y, 0));
  }

  private restoreItemParent(view: BagItemView): void {
    if (view.node.parent === this.itemsLayer) return;
    view.node.removeFromParent();
    this.itemsLayer.addChild(view.node);
  }

  private cancelDrag(animate: boolean): void {
    const uid = this.draggingItem?.uid;
    this.draggingItem = null;
    this.clearFootprintPreview();
    this.clearMergeHighlights();
    const view = uid ? this.itemViews.get(uid) : undefined;
    if (!view) return;
    this.restoreItemParent(view);
    this.returnItem(view, animate);
  }

  private returnItem(view: BagItemView, animate = true): void {
    if (!this.bag || !view.node.isValid) return;
    this.stopItemMotion(view);
    const item = this.bag.getItems().find(other => other.uid === view.item.uid);
    if (!item) return;
    const rect = bagItemLocalRect(this.bag.shapeOf(item.kind, item.defId, item.tier), item.x, item.y);
    if (!animate) {
      view.node.setPosition(rect.x, rect.y, 0);
      view.node.setScale(1, 1, 1);
      return;
    }
    view.returning = true;
    view.motion = tween(view.node)
      .to(0.24, { position: new Vec3(rect.x, rect.y, 0), scale: new Vec3(1, 1, 1) }, { easing: 'backOut' })
      .call(() => {
        view.returning = false;
        view.motion = null;
        this.flushLanding(view);
      }).start();
  }

  /** 可供商店购买接线；贴图未 ready 时保留反馈，加载完成后只播放一次。 */
  playItemLanding(uid: string): void {
    this.pendingLandings.add(uid);
    const view = this.itemViews.get(uid);
    if (view) this.flushLanding(view);
  }

  private flushLanding(view: BagItemView): void {
    if (!this.pendingLandings.has(view.item.uid) || !view.artReady || view.returning ||
      this.draggingItem?.uid === view.item.uid || !view.node.isValid) return;
    this.pendingLandings.delete(view.item.uid);
    this.stopItemMotion(view);
    view.node.setSiblingIndex(this.itemsLayer.children.length - 1);
    view.node.setScale(0.90, 0.90, 1);
    view.motion = tween(view.node)
      .to(0.10, { scale: new Vec3(1.10, 1.10, 1) }, { easing: 'quadOut' })
      .to(0.32, { scale: new Vec3(1, 1, 1) }, { easing: 'elasticOut' })
      .call(() => { view.motion = null; }).start();
  }

  private stopItemMotion(view: BagItemView): void {
    view.motion?.stop();
    view.motion = null;
    view.returning = false;
  }

  private localPointToGridAnchor(item: BagItem, lx: number, ly: number): { gx: number; gy: number } {
    const shape = this.bag!.shapeOf(item.kind, item.defId, item.tier);
    const cols = Math.max(...shape.map(o => o.dx)) + 1;
    const rows = Math.max(...shape.map(o => o.dy)) + 1;
    const spanW = cols * BAG_CELL_SIZE + (cols - 1) * BAG_CELL_GAP;
    const spanH = rows * BAG_CELL_SIZE + (rows - 1) * BAG_CELL_GAP;
    const topLeftX = lx - spanW / 2 + BAG_GRID_WIDTH / 2;
    const topLeftY = BAG_GRID_HEIGHT / 2 - (ly + spanH / 2);
    // 不钳制到边界：拖到商店或背包外应拒绝并回弹，不能偷偷落到最边缘的格子。
    return {
      gx: Math.round(topLeftX / (BAG_CELL_SIZE + BAG_CELL_GAP)),
      gy: Math.round(topLeftY / (BAG_CELL_SIZE + BAG_CELL_GAP)),
    };
  }

  private refreshDragPreview(): void {
    if (!this.draggingItem || !this.bag) return;
    const view = this.itemViews.get(this.draggingItem.uid);
    if (!view) return;
    const pos = view.node.getPosition();
    const anchor = this.localPointToGridAnchor(this.draggingItem, pos.x, pos.y);
    this.renderFootprintPreview(this.draggingItem, anchor.gx, anchor.gy);
  }

  private clearFootprintPreview(): void {
    for (const node of this.previewNodes) this.disposeNode(node);
    this.previewNodes.length = 0;
    this.previewSignature = '';
  }

  private renderFootprintPreview(item: BagItem, gx: number, gy: number): void {
    if (!this.bag) return;
    const result = previewBagDrop(this.bag, { ...item, x: gx, y: gy });
    const footprint = result.ok && result.kind === 'merged' ? result.item : { ...item, x: gx, y: gy };
    const cells = this.bag.occupiedCells(footprint.kind, footprint.defId, footprint.tier, footprint.x, footprint.y);
    const key = result.ok ? 'common/ui/bag_footprint_ok' : 'common/ui/bag_footprint_deny';
    const signature = `${key}|${cells.map(c => `${c.x},${c.y}`).join(';')}`;
    if (signature === this.previewSignature) return;
    this.clearFootprintPreview();
    this.previewSignature = signature;
    for (const cell of cells) {
      if (cell.x < 0 || cell.x >= BAG_COLS || cell.y < 0 || cell.y >= BAG_ROWS) continue;
      const node = new Node(`Preview_${cell.x}_${cell.y}`);
      const pos = bagCellLocalPos(cell.x, cell.y);
      node.setPosition(pos.x, pos.y, 0);
      this.previewLayer.addChild(node);
      this.previewNodes.push(node);
      void this.loader.applySprite(node, key).catch(() => undefined);
    }
  }

  /** 只有按真实规则能够二合一的目标才闪烁；棋盘未改变时复用节点和闪烁时钟。 */
  private syncMergeHighlights(): void {
    if (!this.bag || !this.draggingItem) {
      this.clearMergeHighlights();
      return;
    }
    const source = this.draggingItem;
    const active = new Set<string>();
    for (const target of this.bag.getItems()) {
      if (target.uid === source.uid || source.kind !== 'unit' || target.kind !== 'unit' ||
        source.defId !== target.defId || source.tier !== target.tier || target.tier >= 3) continue;
      const result = previewBagDrop(this.bag, { ...source, x: target.x, y: target.y });
      if (!result.ok || result.kind !== 'merged' || result.item.uid !== target.uid) continue;
      active.add(target.uid);
      const cells = this.bag.occupiedCells(target.kind, target.defId, target.tier, target.x, target.y);
      const signature = cells.map(c => `${c.x},${c.y}`).join(';');
      const previous = this.mergeHighlights.get(target.uid);
      if (previous?.signature === signature) continue;
      if (previous) this.disposeNode(previous.node);
      const node = new Node(`MergeTarget_${target.uid}`);
      this.mergeHighlightLayer.addChild(node);
      const opacity = node.addComponent(UIOpacity);
      opacity.opacity = 210;
      this.mergeHighlights.set(target.uid, { node, opacity, signature });
      for (const cell of cells) {
        const glow = new Node(`MergeCell_${cell.x}_${cell.y}`);
        const pos = bagCellLocalPos(cell.x, cell.y);
        glow.setPosition(pos.x, pos.y, 0);
        node.addChild(glow);
        void this.loader.applySprite(glow, 'common/ui/bag_footprint_ok').catch(() => undefined);
      }
    }
    for (const [uid, highlight] of this.mergeHighlights) {
      if (active.has(uid)) continue;
      this.disposeNode(highlight.node);
      this.mergeHighlights.delete(uid);
    }
  }

  update(dt: number): void {
    if (this.mergeHighlights.size === 0) return;
    this.highlightElapsed += dt;
    const opacity = Math.round(165 + 85 * Math.sin(this.highlightElapsed * Math.PI * 2 / 0.72));
    for (const highlight of this.mergeHighlights.values()) highlight.opacity.opacity = opacity;
  }

  private clearMergeHighlights(): void {
    for (const highlight of this.mergeHighlights.values()) this.disposeNode(highlight.node);
    this.mergeHighlights.clear();
    this.highlightElapsed = 0;
  }

  /** 合成时在格子中心播 merge_evolve + evolve_column。 */
  playMergeEvolve(gx: number, gy: number, _prevTier: number, _nextTier: number): void {
    this.ensureLayers();
    const pos = bagCellLocalPos(gx, gy);
    void spawnSequenceFx(this.fxLayer, 'common/fx/merge_evolve', { loader: this.loader, x: pos.x, y: pos.y })
      .catch(() => undefined);
    void spawnSequenceFx(this.fxLayer, 'common/fx/evolve_column', { loader: this.loader, x: pos.x, y: pos.y + 80 })
      .catch(() => undefined);
  }

  /** 相同羁绊快照不重建序列帧节点，避免逐帧 sync 把动画不断重置到首帧。 */
  syncSynergyLines(links: readonly SynergyLink[]): void {
    if (!this.bag) return;
    this.ensureLayers();
    const byUid = new Map(this.bag.getItems().map(item => [item.uid, item]));
    const signature = links.map(link => {
      const a = byUid.get(link.fromUid);
      const b = byUid.get(link.toUid);
      return `${link.fromUid}:${a?.x},${a?.y},${a?.tier}|${link.toUid}:${b?.x},${b?.y},${b?.tier}|${link.element}|${link.reason}`;
    }).sort().join(';');
    if (signature === this.synergySignature) return;
    this.synergySignature = signature;
    this.destroyChildren(this.synergyLayer);
    // 独立批次父节点让过期的异步 FX 请求无法挂回当前羁绊层。
    const batch = new Node('SynergyBatch');
    this.synergyLayer.addChild(batch);
    for (const link of links) {
      const a = byUid.get(link.fromUid);
      const b = byUid.get(link.toUid);
      if (!a || !b) continue;
      const rectA = bagItemLocalRect(this.bag.shapeOf(a.kind, a.defId, a.tier), a.x, a.y);
      const rectB = bagItemLocalRect(this.bag.shapeOf(b.kind, b.defId, b.tier), b.x, b.y);
      const dx = rectB.x - rectA.x;
      const dy = rectB.y - rectA.y;
      const mx = (rectA.x + rectB.x) / 2;
      const my = (rectA.y + rectB.y) / 2;
      void spawnSequenceFx(batch, mapElementToSynergyLineKey(link.element), {
        loader: this.loader, x: mx, y: my, width: Math.max(24, Math.hypot(dx, dy)), height: 24,
        angleDeg: Math.atan2(dy, dx) * 180 / Math.PI, autoDestroy: false,
      }).catch(() => undefined);
      void spawnSequenceFx(batch, 'common/fx/synergy_node', {
        loader: this.loader, x: mx, y: my, autoDestroy: false,
      }).catch(() => undefined);
    }
  }

  private disposeNode(node: Node): void {
    if (!node.isValid) return;
    node.active = false;
    node.removeFromParent();
    node.destroy();
  }

  private destroyChildren(parent: Node): void {
    for (const child of [...parent.children]) this.disposeNode(child);
  }

  private disposeItemView(view: BagItemView): void {
    this.stopItemMotion(view);
    ++view.artRequest;
    this.disposeNode(view.node);
  }

  private resetInteraction(): void {
    this.cancelDrag(false);
    this.pendingLandings.clear();
    for (const view of this.itemViews.values()) {
      this.stopItemMotion(view);
      this.returnItem(view, false);
      view.node.setScale(1, 1, 1);
    }
  }

  onDisable(): void {
    if (this.bagRoot) this.resetInteraction();
  }

  onDestroy(): void {
    this.resetInteraction();
    for (const view of this.itemViews.values()) ++view.artRequest;
  }
}
