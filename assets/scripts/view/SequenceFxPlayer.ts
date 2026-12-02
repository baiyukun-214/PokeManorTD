import { Component, Node, Size, Sprite, SpriteFrame, UITransform, _decorator } from 'cc';
import { ArtLoader, sharedArtLoader } from './ArtLoader';

const { ccclass } = _decorator;

export interface SpawnFxOptions {
  readonly loader?: ArtLoader;
  readonly x?: number;
  readonly y?: number;
  readonly scale?: number;
  readonly width?: number;
  readonly height?: number;
  readonly angleDeg?: number;
  readonly fps?: number;
  readonly speedScale?: number;
  readonly autoDestroy?: boolean;
  readonly onFinish?: () => void;
}

@ccclass('SequenceFxPlayer')
export class SequenceFxPlayer extends Component {
  private frames: SpriteFrame[] = [];
  private fps = 24;
  private loop = false;
  private autoDestroy = true;
  private speedScale = 1;
  private elapsed = 0;
  private frameIdx = -1;
  private sprite: Sprite | null = null;
  private finished = false;
  private onFinish?: () => void;

  init(
    frames: SpriteFrame[],
    opts: {
      loop: boolean;
      designWidth: number;
      designHeight: number;
      fps?: number;
      speedScale?: number;
      autoDestroy?: boolean;
      onFinish?: () => void;
    },
  ): void {
    this.frames = frames;
    this.loop = opts.loop;
    this.fps = opts.fps ?? 24;
    this.speedScale = opts.speedScale ?? 1;
    this.autoDestroy = opts.autoDestroy ?? !opts.loop;
    this.onFinish = opts.onFinish;
    this.elapsed = 0;
    this.frameIdx = -1;
    this.finished = false;

    const tf = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    const sp = this.node.getComponent(Sprite) ?? this.node.addComponent(Sprite);
    sp.sizeMode = Sprite.SizeMode.CUSTOM;
    sp.type = Sprite.Type.SIMPLE;
    tf.setContentSize(new Size(opts.designWidth, opts.designHeight));
    this.sprite = sp;

    if (this.frames.length > 0) {
      this.applyFrame(0);
    }
  }

  setSpeedScale(scale: number): void {
    this.speedScale = Math.max(0.1, scale);
  }

  private applyFrame(idx: number): void {
    if (!this.sprite || idx === this.frameIdx || idx < 0 || idx >= this.frames.length) return;
    this.frameIdx = idx;
    this.sprite.spriteFrame = this.frames[idx];
  }

  update(dt: number): void {
    if (this.finished || this.frames.length <= 1) {
      if (!this.finished && this.frames.length === 1 && !this.loop) {
        this.elapsed += dt * this.speedScale;
        if (this.elapsed >= 0.16) {
          this.complete();
        }
      }
      return;
    }

    this.elapsed += dt * this.speedScale;
    const rawIndex = Math.floor(this.elapsed * this.fps);
    if (this.loop) {
      this.applyFrame(rawIndex % this.frames.length);
      return;
    }

    if (rawIndex >= this.frames.length) {
      this.applyFrame(this.frames.length - 1);
      this.complete();
      return;
    }
    this.applyFrame(rawIndex);
  }

  private complete(): void {
    if (this.finished) return;
    this.finished = true;
    this.onFinish?.();
    if (this.autoDestroy && this.node.isValid) {
      this.node.destroy();
    }
  }
}

/** 按资源键加载序列帧并在父节点下播放（自动还原 2× 设计尺寸） */
export async function spawnSequenceFx(
  parent: Node,
  fxKey: string,
  opts: SpawnFxOptions = {},
): Promise<{ node: Node; player: SequenceFxPlayer }> {
  const loader = opts.loader ?? sharedArtLoader;
  const seq = await loader.loadSequenceFrames(fxKey);
  if (!parent.isValid) {
    throw new Error(`[SequenceFxPlayer] 父节点已销毁，取消生成特效: ${fxKey}`);
  }

  const node = new Node(`fx_${fxKey.split('/').pop() ?? 'seq'}`);
  node.layer = parent.layer;
  node.setPosition(opts.x ?? 0, opts.y ?? 0, 0);
  if (opts.scale !== undefined) {
    node.setScale(opts.scale, opts.scale, 1);
  }
  if (opts.angleDeg !== undefined) {
    node.setRotationFromEuler(0, 0, opts.angleDeg);
  }
  parent.addChild(node);

  const player = node.addComponent(SequenceFxPlayer);
  player.init(seq.frames, {
    loop: seq.loop,
    designWidth: opts.width ?? seq.designWidth,
    designHeight: opts.height ?? seq.designHeight,
    fps: opts.fps ?? 24,
    speedScale: opts.speedScale ?? 1,
    autoDestroy: opts.autoDestroy,
    onFinish: opts.onFinish,
  });
  return { node, player };
}
