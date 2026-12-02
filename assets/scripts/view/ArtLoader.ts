import {
  BitmapFont,
  Label,
  Node,
  Size,
  Sprite,
  SpriteFrame,
  UITransform,
  resources,
  sp,
  type Asset,
} from 'cc';
import type { BuildingId, DisplayMeta, SkinBundleId, Tier } from '../core/types';
import {
  BUILDING_LEVEL_SCALE,
  BUILDING_SPINE_SCALE,
  getDesignSize,
  getNineSliceInsets,
  getSequenceFrameKeys,
  resolveArtEntry,
  resolveBuildingArtKeys,
  resolveRankArtKeys,
  resolveRelicArtKeys,
  resolveTalentArtKeys,
  resolveTrainerArtKeys,
  resolveUnitArtKeys,
} from './ViewLayout';

export interface ApplySpriteOptions {
  /** 覆盖设计宽度（例如九宫格拉伸按钮）；不传则按 ArtManifest 像素 ÷ 2 */
  readonly width?: number;
  readonly height?: number;
  /** 默认当存在 insets 时启用 SLICED，传 false 强制 SIMPLE */
  readonly sliced?: boolean;
}

export interface ApplySpineOptions {
  readonly anim?: string;
  readonly loop?: boolean;
  /** 建筑三阶皮肤名：lv1 / lv2 / lv3 */
  readonly spineSkin?: string;
  /** 额外缩放系数（默认 1；会自动乘以 0.5 还原 2× 贴图到设计尺寸） */
  readonly scaleMultiplier?: number;
  readonly premultipliedAlpha?: boolean;
  readonly onEvent?: (eventName: string) => void;
  readonly onComplete?: (animName: string) => void;
}

export interface LoadedSequence {
  readonly key: string;
  readonly frames: SpriteFrame[];
  readonly loop: boolean;
  readonly designWidth: number;
  readonly designHeight: number;
}

/**
 * Cocos Creator 3.8.x 统一资源加载器：
 * - 所有实体键名强制从 SkinRegistry 解析（resolveUnitDisplay / resolveBuildingDisplay / ...）
 * - 尺寸与九宫格边距全部从 ArtManifest.ts 自动读取
 * - 自动应用 2× 缩放规则（Sprite sizeMode=CUSTOM + 设计尺寸；Spine scale=0.5）
 */
export class ArtLoader {
  private readonly inflight = new Map<string, Promise<unknown>>();
  private readonly cache = new Map<string, unknown>();
  private readonly warnedFallback = new Set<string>();

  private loadCached<T>(cacheKey: string, factory: () => Promise<T>): Promise<T> {
    if (this.cache.has(cacheKey)) {
      return Promise.resolve(this.cache.get(cacheKey) as T);
    }
    const existing = this.inflight.get(cacheKey);
    if (existing) {
      return existing as Promise<T>;
    }
    const promise = factory()
      .then(res => {
        this.cache.set(cacheKey, res);
        this.inflight.delete(cacheKey);
        return res;
      })
      .catch(err => {
        this.inflight.delete(cacheKey);
        throw err;
      });
    this.inflight.set(cacheKey, promise);
    return promise;
  }

  private loadAsset<T extends Asset>(path: string, type: new (...args: any[]) => T): Promise<T> {
    return new Promise((resolve, reject) => {
      resources.load(path, type, (err, asset) => {
        if (err || !asset) {
          reject(err ?? new Error(`[ArtLoader] 加载资源失败: ${path}`));
          return;
        }
        resolve(asset);
      });
    });
  }

  private resolveChecked(requestedKey: string) {
    const resolved = resolveArtEntry(requestedKey);
    if (resolved.fallbackUsed && !this.warnedFallback.has(requestedKey)) {
      this.warnedFallback.add(requestedKey);
      console.warn(`[ArtLoader] 皮肤资源 "${requestedKey}" 尚未生成，自动回退至 "${resolved.key}"`);
    }
    return resolved;
  }

  /** 加载静态 SpriteFrame，并在存在九宫格配置时自动写入运行时边距 */
  loadSpriteFrame(requestedKey: string): Promise<SpriteFrame> {
    const resolved = this.resolveChecked(requestedKey);
    return this.loadCached(`sf:${resolved.key}`, async () => {
      const sf = await this.loadAsset(`${resolved.key}/spriteFrame`, SpriteFrame);
      const insets = getNineSliceInsets(resolved.key);
      if (insets) {
        sf.insetLeft = insets[0];
        sf.insetTop = insets[1];
        sf.insetRight = insets[2];
        sf.insetBottom = insets[3];
      }
      return sf;
    });
  }

  /** 把静态图 / 九宫格贴图挂载到节点并强制 CUSTOM + 设计尺寸 */
  async applySprite(node: Node, requestedKey: string, opts: ApplySpriteOptions = {}): Promise<Sprite> {
    const sf = await this.loadSpriteFrame(requestedKey);
    if (!node.isValid) {
      throw new Error(`[ArtLoader] 节点已销毁，取消挂载贴图: ${requestedKey}`);
    }
    if (node.parent) {
      node.layer = node.parent.layer;
    }
    const tf = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    const spComp = node.getComponent(Sprite) ?? node.addComponent(Sprite);
    const insets = getNineSliceInsets(requestedKey);
    const design = getDesignSize(requestedKey);

    spComp.spriteFrame = sf;
    spComp.sizeMode = Sprite.SizeMode.CUSTOM;
    spComp.type = insets && opts.sliced !== false ? Sprite.Type.SLICED : Sprite.Type.SIMPLE;

    const w = opts.width ?? design.width;
    const h = opts.height ?? design.height;
    tf.setContentSize(new Size(w, h));
    return spComp;
  }

  /** 加载 Spine 3.8 SkeletonData */
  loadSkeletonData(requestedSpineKey: string): Promise<sp.SkeletonData> {
    const resolved = this.resolveChecked(requestedSpineKey);
    return this.loadCached(`spine:${resolved.key}`, async () => {
      try {
        return await this.loadAsset(resolved.key, sp.SkeletonData);
      } catch {
        return await this.loadAsset(`${resolved.key}/sp.SkeletonData`, sp.SkeletonData);
      }
    });
  }

  /** 挂载 Spine 并按 2× 规则默认 scale 0.5 还原设计尺寸 */
  async applySpine(node: Node, requestedSpineKey: string, opts: ApplySpineOptions = {}): Promise<sp.Skeleton> {
    const data = await this.loadSkeletonData(requestedSpineKey);
    if (!node.isValid || !node.parent) {
      throw new Error(`[ArtLoader] 节点已销毁，取消挂载 Spine: ${requestedSpineKey}`);
    }
    node.layer = node.parent.layer;
    const sk = node.getComponent(sp.Skeleton) ?? node.addComponent(sp.Skeleton);
    sk.skeletonData = data;
    sk.premultipliedAlpha = opts.premultipliedAlpha ?? false;

    const scale = 0.5 * (opts.scaleMultiplier ?? 1);
    node.setScale(scale, scale, 1);

    if (opts.spineSkin) {
      sk.setSkin(opts.spineSkin);
      sk.setSlotsToSetupPose();
    }
    if (opts.onEvent) {
      sk.setEventListener((_entry, ev) => {
        if (typeof ev !== 'number' && ev?.data?.name) {
          opts.onEvent?.(ev.data.name);
        }
      });
    }
    if (opts.onComplete) {
      sk.setCompleteListener(entry => opts.onComplete?.(entry.animation?.name ?? ''));
    }

    const anim = opts.anim ?? 'idle';
    const loop = opts.loop ?? anim === 'idle';
    sk.setAnimation(0, anim, loop);
    return sk;
  }

  /** 加载序列帧特效 */
  loadSequenceFrames(requestedFxKey: string): Promise<LoadedSequence> {
    const resolved = this.resolveChecked(requestedFxKey);
    return this.loadCached(`seq:${resolved.key}`, async () => {
      const seq = getSequenceFrameKeys(resolved.key);
      const frames = await Promise.all(
        seq.keys.map(frameKey => this.loadAsset(`${frameKey}/spriteFrame`, SpriteFrame)),
      );
      return {
        key: resolved.key,
        frames,
        loop: seq.loop,
        designWidth: seq.width,
        designHeight: seq.height,
      };
    });
  }

  /** 加载艺术字 BMFont 并绑定到 Label */
  loadBitmapFont(requestedFontKey: string): Promise<BitmapFont> {
    const resolved = this.resolveChecked(requestedFontKey);
    return this.loadCached(`fnt:${resolved.key}`, async () => {
      try {
        return await this.loadAsset(resolved.key, BitmapFont);
      } catch {
        return await this.loadAsset(`${resolved.key}/BitmapFont`, BitmapFont);
      }
    });
  }

  async applyBitmapFont(label: Label, requestedFontKey: string): Promise<BitmapFont> {
    const font = await this.loadBitmapFont(requestedFontKey);
    label.useSystemFont = false;
    label.font = font;
    return font;
  }

  // ────────────────────── 业务快捷加载（强依赖 SkinRegistry） ──────────────────────

  async applyUnitIcon(node: Node, defId: string, tier: Tier, skin: SkinBundleId): Promise<{ meta: DisplayMeta; sprite: Sprite }> {
    const meta = resolveUnitArtKeys(defId, tier, skin);
    const sprite = await this.applySprite(node, meta.iconKey);
    return { meta, sprite };
  }

  async applyUnitSpine(
    node: Node,
    defId: string,
    tier: Tier,
    skin: SkinBundleId,
    opts: ApplySpineOptions = {},
  ): Promise<{ meta: DisplayMeta; skeleton: sp.Skeleton }> {
    const meta = resolveUnitArtKeys(defId, tier, skin);
    const skeleton = await this.applySpine(node, meta.spineKey, opts);
    return { meta, skeleton };
  }

  async applyRelicIcon(node: Node, defId: string, skin: SkinBundleId): Promise<{ meta: DisplayMeta; sprite: Sprite }> {
    const meta = resolveRelicArtKeys(defId, skin);
    const sprite = await this.applySprite(node, meta.iconKey);
    return { meta, sprite };
  }

  async applyBuildingIcon(node: Node, id: BuildingId, level: number, skin: SkinBundleId): Promise<{ meta: DisplayMeta; sprite: Sprite }> {
    const meta = resolveBuildingArtKeys(id, level, skin);
    const sprite = await this.applySprite(node, meta.iconKey);
    const scale = BUILDING_LEVEL_SCALE[level] ?? 0.45;
    node.setScale(scale, scale, 1);
    return { meta, sprite };
  }

  async applyBuildingSpine(
    node: Node,
    id: BuildingId,
    level: number,
    skin: SkinBundleId,
    opts: ApplySpineOptions = {},
  ): Promise<{ meta: DisplayMeta; skeleton: sp.Skeleton }> {
    const meta = resolveBuildingArtKeys(id, level, skin);
    const lvScale = BUILDING_SPINE_SCALE[level] ?? 0.72;
    const spineSkin = opts.spineSkin ?? `lv${Math.max(1, Math.min(3, level || 1))}`;
    // 建筑 Spine 骨架自身已按 1× 设计 px 导出，applySpine 默认 0.5，这里传 2 * lvScale 抵消 0.5 还原真实比例
    const skeleton = await this.applySpine(node, meta.spineKey, {
      ...opts,
      spineSkin,
      scaleMultiplier: 2 * lvScale * (opts.scaleMultiplier ?? 1),
    });
    return { meta, skeleton };
  }

  async applyTrainerSpine(node: Node, skin: SkinBundleId, opts: ApplySpineOptions = {}): Promise<{ meta: DisplayMeta; skeleton: sp.Skeleton }> {
    const meta = resolveTrainerArtKeys(skin);
    const skeleton = await this.applySpine(node, meta.spineKey, opts);
    return { meta, skeleton };
  }

  async applyRankEmblem(node: Node, rank: number, skin: SkinBundleId): Promise<{ meta: DisplayMeta; sprite: Sprite }> {
    const meta = resolveRankArtKeys(rank, skin);
    const sprite = await this.applySprite(node, meta.iconKey);
    return { meta, sprite };
  }

  async applyTalentCard(node: Node, talentId: string): Promise<{ meta: DisplayMeta; sprite: Sprite }> {
    const meta = resolveTalentArtKeys(talentId);
    const sprite = await this.applySprite(node, meta.iconKey);
    return { meta, sprite };
  }

  clearCache(): void {
    this.cache.clear();
  }
}

export const sharedArtLoader = new ArtLoader();
