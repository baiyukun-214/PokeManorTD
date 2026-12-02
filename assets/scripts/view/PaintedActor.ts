import { Color, EffectAsset, Material, Node, Size, Sprite, Tween, UITransform, Vec3, Vec4, resources, sp, tween } from 'cc';
import type { DisplayMeta } from '../core/types';
import { ArtLoader, sharedArtLoader } from './ArtLoader';
import { ART_OVERRIDES } from './generated/ArtOverrides';
import { resolveArtEntry } from './ViewLayout';

export interface PaintedActorOptions {
  /** 高清 PNG 的方形设计画布尺寸，脚底固定在节点原点。 */
  readonly size: number;
  readonly spineScaleMultiplier: number;
  readonly animation?: string;
  readonly onEvent?: (name: string) => void;
}

let flashEffect: Promise<EffectAsset> | null = null;
function loadFlashEffect(): Promise<EffectAsset> {
  if (!flashEffect) {
    flashEffect = new Promise<EffectAsset>((resolve, reject) => {
      resources.load('common/materials/painted-hit', EffectAsset, (error, asset) => {
        if (error || !asset) { flashEffect = null; reject(error ?? new Error('缺少角色受击材质')); }
        else resolve(asset);
      });
    });
  }
  return flashEffect;
}

/**
 * 姿态根节点由舞台控制，动作和呼吸各用独立子层；PNG / Spine 从不共用 UIRenderer 节点。
 * 仅在覆写索引存在高清立绘时启用 PNG，低分辨率背包图标不会被放大当作角色。
 */
export class PaintedActor {
  readonly node: Node;
  readonly pngHost: Node;
  readonly spineHost: Node;
  private readonly motion: Node;
  private readonly breathing: Node;
  private readonly loader: ArtLoader;
  private version = 0;
  private disposed = false;
  private painted = false;
  private sk: sp.Skeleton | null = null;
  private sprite: Sprite | null = null;
  private material: Material | null = null;
  private tint = new Color(255, 255, 255, 255);
  private currentAnimation = '';
  private currentLoop = false;
  private restingAnimation = 'idle';
  private readonly flash = { value: 0 };

  constructor(parent: Node, name = 'Actor', loader: ArtLoader = sharedArtLoader) {
    this.loader = loader;
    this.node = this.child(parent, name);
    this.motion = this.child(this.node, 'Motion');
    this.breathing = this.child(this.motion, 'Breathing');
    this.pngHost = this.child(this.breathing, 'PngHost');
    this.spineHost = this.child(this.breathing, 'SpineHost');
    this.pngHost.active = false;
    this.spineHost.active = false;
  }

  get isPainted(): boolean { return this.painted; }
  get skeleton(): sp.Skeleton | null { return this.sk; }

  private child(parent: Node, name: string): Node {
    const child = new Node(name);
    child.layer = parent.layer;
    parent.addChild(child);
    return child;
  }

  async setArt(meta: Pick<DisplayMeta, 'iconKey' | 'spineKey'>, options: PaintedActorOptions): Promise<void> {
    const version = ++this.version;
    const iconKey = resolveArtEntry(meta.iconKey).key;
    const portraitKey = ART_OVERRIDES[iconKey]?.portraitKey;
    const isCurrent = () => !this.disposed && this.node.isValid && version === this.version;
    if (portraitKey) {
      const frame = await this.loader.loadSpriteFrame(portraitKey);
      if (!isCurrent()) return;
      this.stopMotion();
      const transform = this.pngHost.getComponent(UITransform) ?? this.pngHost.addComponent(UITransform);
      transform.setAnchorPoint(0.5, 0.1);
      transform.setContentSize(new Size(options.size, options.size));
      this.sprite = this.pngHost.getComponent(Sprite) ?? this.pngHost.addComponent(Sprite);
      this.sprite.spriteFrame = frame;
      this.sprite.sizeMode = Sprite.SizeMode.CUSTOM;
      this.sprite.type = Sprite.Type.SIMPLE;
      this.sprite.color = this.tint;
      this.pngHost.setScale(1, 1, 1);
      this.painted = true;
      this.pngHost.active = true;
      this.spineHost.active = false;
      this.sk = null;
      void this.prepareFlash(version);
    } else {
      const data = await this.loader.loadSkeletonData(meta.spineKey);
      if (!isCurrent()) return;
      this.stopMotion();
      this.sk = this.spineHost.getComponent(sp.Skeleton) ?? this.spineHost.addComponent(sp.Skeleton);
      this.sk.skeletonData = data;
      this.sk.premultipliedAlpha = false;
      this.sk.color = this.tint;
      this.sk.setEventListener((_entry, event) => {
        if (isCurrent() && typeof event !== 'number' && event?.data?.name) options.onEvent?.(event.data.name);
      });
      this.sk.setCompleteListener(entry => {
        if (isCurrent() && entry.trackIndex === 0 && !this.currentLoop && entry.animation?.name === this.currentAnimation) this.play(this.restingAnimation, true);
      });
      const scale = 0.5 * options.spineScaleMultiplier;
      this.spineHost.setScale(scale, scale, 1);
      this.painted = false;
      this.pngHost.active = false;
      this.spineHost.active = true;
    }
    this.currentAnimation = '';
    this.restingAnimation = options.animation ?? 'idle';
    this.play(this.restingAnimation, true);
  }

  private async prepareFlash(version: number): Promise<void> {
    try {
      const effect = await loadFlashEffect();
      if (this.disposed || !this.node.isValid || version !== this.version || !this.sprite) return;
      if (!this.material) {
        this.material = new Material();
        this.material.initialize({ effectAsset: effect, defines: { USE_TEXTURE: true } });
      }
      this.material.setProperty('flashParams', new Vec4(0, 0, 0, 0));
      this.sprite.customMaterial = this.material;
    } catch (error) {
      if (!this.disposed && version === this.version) console.warn('[PaintedActor] 受击材质加载失败', error);
    }
  }

  play(animation: string, loop = animation === 'idle' || animation === 'walk'): void {
    if (this.disposed || !this.node.isValid) return;
    if (!this.painted && animation === 'hit') {
      this.sk?.setAnimation(1, animation, false);
      return;
    }
    if (loop && this.currentLoop && animation === this.currentAnimation) return;
    this.currentAnimation = animation;
    this.currentLoop = loop;
    if (loop) this.restingAnimation = animation;
    if (!this.painted) {
      this.sk?.setAnimation(0, animation, loop);
      return;
    }
    Tween.stopAllByTarget(this.motion);
    this.motion.setPosition(0, 0, 0);
    this.motion.setScale(1, 1, 1);
    if (loop) {
      this.startBreathing(animation === 'walk');
      return;
    }
    const resume = () => {
      if (!this.disposed && this.node.isValid && this.currentAnimation === animation) this.play(this.restingAnimation, true);
    };
    if (animation === 'hit') {
      this.flashWhite();
      tween(this.motion)
        .to(0.065, { scale: new Vec3(1.12, 0.86, 1), position: new Vec3(0, -3, 0) }, { easing: 'quadOut' })
        .to(0.18, { scale: new Vec3(1, 1, 1), position: new Vec3(0, 0, 0) }, { easing: 'backOut' })
        .call(resume).start();
    } else if (animation === 'attack' || animation === 'throw') {
      tween(this.motion)
        .to(0.065, { scale: new Vec3(1.04, 0.94, 1), position: new Vec3(0, -4, 0) }, { easing: 'quadOut' })
        .to(0.09, { scale: new Vec3(0.96, 1.07, 1), position: new Vec3(0, 13, 0) }, { easing: 'quadOut' })
        .to(0.18, { scale: new Vec3(1, 1, 1), position: new Vec3(0, 0, 0) }, { easing: 'backOut' })
        .call(resume).start();
    } else {
      tween(this.motion)
        .to(0.14, { scale: new Vec3(0.96, 1.06, 1), position: new Vec3(0, 10, 0) }, { easing: 'quadOut' })
        .to(0.24, { scale: new Vec3(1, 1, 1), position: new Vec3(0, 0, 0) }, { easing: 'backOut' })
        .call(resume).start();
    }
  }

  private startBreathing(walking: boolean): void {
    Tween.stopAllByTarget(this.breathing);
    this.breathing.setScale(1, 1, 1);
    this.breathing.setPosition(0, 0, 0);
    if (walking) {
      tween(this.breathing)
        .to(0.22, { position: new Vec3(0, 5, 0), scale: new Vec3(0.985, 1.025, 1) }, { easing: 'sineOut' })
        .to(0.22, { position: new Vec3(0, 0, 0), scale: new Vec3(1.025, 0.98, 1) }, { easing: 'sineIn' })
        .union().repeatForever().start();
    } else {
      tween(this.breathing)
        .to(1.45, { scale: new Vec3(1.012, 1.027, 1), position: new Vec3(0, 1.5, 0) }, { easing: 'sineInOut' })
        .to(1.45, { scale: new Vec3(1, 1, 1), position: new Vec3(0, 0, 0) }, { easing: 'sineInOut' })
        .union().repeatForever().start();
    }
  }

  private flashWhite(): void {
    Tween.stopAllByTarget(this.flash);
    this.flash.value = 1;
    this.material?.setProperty('flashParams', new Vec4(1, 0, 0, 0));
    tween(this.flash).to(0.18, { value: 0 }, {
      onUpdate: () => this.material?.setProperty('flashParams', new Vec4(this.flash.value, 0, 0, 0)),
    }).start();
  }

  setTint(color: Color): void {
    this.tint = color;
    if (this.sprite) this.sprite.color = color;
    if (this.sk) this.sk.color = color;
  }

  private stopMotion(): void {
    Tween.stopAllByTarget(this.motion);
    Tween.stopAllByTarget(this.breathing);
    Tween.stopAllByTarget(this.flash);
    this.motion.setPosition(0, 0, 0);
    this.motion.setScale(1, 1, 1);
    this.breathing.setPosition(0, 0, 0);
    this.breathing.setScale(1, 1, 1);
    this.flash.value = 0;
    this.material?.setProperty('flashParams', new Vec4(0, 0, 0, 0));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.version++;
    this.stopMotion();
    this.material?.destroy();
    this.material = null;
    if (this.node.isValid) this.node.destroy();
  }
}
