// 仅用于无 Cocos Creator 编辑器环境下的本地 tsc 类型检查与 Node 单测编译。
// Cocos Creator 3.8.x 首次打开工程并合并 tsconfig 后，可移除 tsconfig.json 中的 "paths" 映射，改用引擎内置 cc.d.ts。
declare module 'cc' {
  export class Vec2 {
    x: number;
    y: number;
    constructor(x?: number, y?: number);
  }

  export class Vec3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
  }

  export class Vec4 {
    x: number;
    y: number;
    z: number;
    w: number;
    constructor(x?: number, y?: number, z?: number, w?: number);
  }

  export class Size {
    width: number;
    height: number;
    constructor(width?: number, height?: number);
  }

  export class Color {
    static WHITE: Color;
    static BLACK: Color;
    static RED: Color;
    static GREEN: Color;
    static YELLOW: Color;
    r: number;
    g: number;
    b: number;
    a: number;
    constructor(r?: number | string, g?: number, b?: number, a?: number);
  }

  export class Asset {
    name: string;
    destroy(): boolean;
  }

  export class EffectAsset extends Asset {}

  export class Material extends Asset {
    initialize(info: { effectAsset: EffectAsset; defines?: Record<string, boolean | number> }): void;
    setProperty(name: string, value: number | Vec4): void;
  }

  export class SpriteFrame extends Asset {
    insetLeft: number;
    insetTop: number;
    insetRight: number;
    insetBottom: number;
    rect: { width: number; height: number };
  }

  export class BitmapFont extends Asset {}

  export class Component {
    node: Node;
    enabled: boolean;
    readonly isValid: boolean;
    onLoad?(): void;
    start?(): void;
    update?(dt: number): void;
    lateUpdate?(dt: number): void;
    onDestroy?(): void;
    scheduleOnce(callback: () => void, delay?: number): void;
    unscheduleAllCallbacks(): void;
  }

  export class Node {
    static EventType: {
      TOUCH_START: string;
      TOUCH_MOVE: string;
      TOUCH_END: string;
      TOUCH_CANCEL: string;
    };
    name: string;
    active: boolean;
    readonly isValid: boolean;
    parent: Node | null;
    children: Node[];
    layer: number;
    constructor(name?: string);
    addChild(child: Node): void;
    removeAllChildren(): void;
    removeFromParent(): void;
    destroy(): void;
    setPosition(x: number | Vec3, y?: number, z?: number): void;
    getPosition(out?: Vec3): Vec3;
    setScale(x: number | Vec3, y?: number, z?: number): void;
    getScale(out?: Vec3): Vec3;
    setRotationFromEuler(x: number, y: number, z: number): void;
    setContentSize(size: Size | number, height?: number): void;
    getComponent<T extends Component>(ctor: new (...args: any[]) => T): T | null;
    addComponent<T extends Component>(ctor: new (...args: any[]) => T): T;
    getChildByName(name: string): Node | null;
    on(type: string, callback: (...args: any[]) => void, target?: any): void;
    off(type: string, callback?: (...args: any[]) => void, target?: any): void;
    setSiblingIndex(index: number): void;
  }

  export class UITransform extends Component {
    contentSize: Size;
    width: number;
    height: number;
    anchorX: number;
    anchorY: number;
    setContentSize(size: Size | number, height?: number): void;
    setAnchorPoint(x: number, y?: number): void;
    convertToNodeSpaceAR(worldPoint: Vec3): Vec3;
  }

  export class UIOpacity extends Component {
    opacity: number;
  }

  export class Sprite extends Component {
    static Type: {
      SIMPLE: number;
      SLICED: number;
      TILED: number;
      FILLED: number;
    };
    static SizeMode: {
      CUSTOM: number;
      TRIMMED: number;
      RAW: number;
    };
    static FillType: {
      HORIZONTAL: number;
      VERTICAL: number;
      RADIAL: number;
    };
    spriteFrame: SpriteFrame | null;
    type: number;
    sizeMode: number;
    fillType: number;
    fillStart: number;
    fillRange: number;
    color: Color;
    customMaterial: Material | null;
  }

  export class Label extends Component {
    static HorizontalAlign: { LEFT: number; CENTER: number; RIGHT: number };
    static VerticalAlign: { TOP: number; CENTER: number; BOTTOM: number };
    static Overflow: { NONE: number; CLAMP: number; SHRINK: number; RESIZE_HEIGHT: number };
    string: string;
    fontSize: number;
    lineHeight: number;
    color: Color;
    font: BitmapFont | null;
    useSystemFont: boolean;
    horizontalAlign: number;
    verticalAlign: number;
    overflow: number;
    enableOutline: boolean;
    outlineColor: Color;
    outlineWidth: number;
    enableShadow: boolean;
    shadowColor: Color;
    shadowOffset: Vec2;
    shadowBlur: number;
  }

  export class Graphics extends Component {
    lineWidth: number;
    strokeColor: Color;
    fillColor: Color;
    clear(): void;
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
    stroke(): void;
    circle(x: number, y: number, r: number): void;
    fill(): void;
  }

  export class Button extends Component {
    static EventType: { CLICK: string };
    interactable: boolean;
    transition: number;
  }

  export class EventTouch {
    getUILocation(): Vec2;
    getUIDelta(): Vec2;
  }

  export class Tween<T> {
    static stopAllByTarget(target: object): void;
    to(duration: number, props: Record<string, any>, opts?: { easing?: string; onUpdate?: (target: T, ratio: number) => void }): this;
    by(duration: number, props: Record<string, any>, opts?: { easing?: string; onUpdate?: (target: T, ratio: number) => void }): this;
    delay(duration: number): this;
    call(cb: () => void): this;
    union(): this;
    repeatForever(action?: Tween<T>): this;
    sequence(...actions: Tween<T>[]): this;
    parallel(...actions: Tween<T>[]): this;
    start(): this;
    stop(): this;
  }

  export function tween<T>(target: T): Tween<T>;

  export const profiler: {
    showStats(): void;
    hideStats(): void;
  };

  export const resources: {
    load<T extends Asset>(
      path: string,
      type: new (...args: any[]) => T,
      onComplete: (err: Error | null, asset: T) => void
    ): void;
    load<T extends Asset>(
      path: string,
      onComplete: (err: Error | null, asset: T) => void
    ): void;
  };

  export const _decorator: {
    ccclass: (name?: string) => (target: any) => any;
    property: (options?: any) => (target: any, propertyKey: string) => void;
  };

  export namespace sp {
    export class SkeletonData extends Asset {}

    export interface SpineEventData {
      name: string;
    }

    export interface SpineEvent {
      data: SpineEventData;
    }

    export interface TrackEntry {
      trackIndex: number;
      animation?: { name: string };
    }

    export class Skeleton extends Component {
      skeletonData: SkeletonData | null;
      premultipliedAlpha: boolean;
      timeScale: number;
      color: Color;
      setSkin(skinName: string): void;
      setSlotsToSetupPose(): void;
      setAnimation(trackIndex: number, name: string, loop: boolean): TrackEntry | null;
      addAnimation(trackIndex: number, name: string, loop: boolean, delay?: number): TrackEntry | null;
      setEventListener(listener: (entry: TrackEntry, event: SpineEvent | number) => void): void;
      setCompleteListener(listener: (entry: TrackEntry) => void): void;
    }
  }
}
