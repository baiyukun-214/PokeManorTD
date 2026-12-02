/** 零外部音频文件依赖的程序化治愈国风音效合成器（基于 Web Audio API，无环境支持时静默降级）。 */

const MUTE_STORAGE_KEY = 'poke_manor_td_muted_v1';

interface AudioParamLike {
  setValueAtTime(value: number, startTime: number): void;
  exponentialRampToValueAtTime(value: number, endTime: number): void;
}

interface GainNodeLike {
  readonly gain: AudioParamLike;
  connect(dest: unknown): void;
}

interface OscillatorNodeLike {
  type: 'sine' | 'triangle' | 'square' | 'sawtooth';
  readonly frequency: AudioParamLike;
  connect(dest: unknown): void;
  start(when?: number): void;
  stop(when?: number): void;
}

interface AudioContextLike {
  readonly state: string;
  readonly currentTime: number;
  readonly destination: unknown;
  resume(): Promise<void>;
  createOscillator(): OscillatorNodeLike;
  createGain(): GainNodeLike;
}

type AudioCtor = new () => AudioContextLike;

function resolveAudioCtor(): AudioCtor | null {
  const g = globalThis as unknown as {
    AudioContext?: AudioCtor;
    webkitAudioContext?: AudioCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export class SoundFX {
  private ctx: AudioContextLike | null = null;
  private muted: boolean;
  private lastFireAt = 0;
  private lastHitAt = 0;

  constructor() {
    this.muted = this.readSavedMute();
  }

  private readSavedMute(): boolean {
    try {
      const storage = (globalThis as { localStorage?: { getItem(k: string): string | null } }).localStorage;
      return storage?.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private persistMute(): void {
    try {
      const storage = (globalThis as { localStorage?: { setItem(k: string, v: string): void } }).localStorage;
      storage?.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // 忽略无存储环境
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(value: boolean): void {
    this.muted = value;
    this.persistMute();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.persistMute();
    if (!this.muted) this.click();
    return this.muted;
  }

  private ensureContext(): AudioContextLike | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctor = resolveAudioCtor();
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorNodeLike['type'] = 'sine',
    gainLevel = 0.08,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainLevel), now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // 防止底层 Audio 状态异常中断游戏
    }
  }

  /** 温润玉磬轻触音 */
  click(): void {
    this.playTone(620, 740, 0.055, 'triangle', 0.07);
  }

  /** 购买/售出清脆金币双音 */
  buy(): void {
    this.playTone(784, 880, 0.07, 'sine', 0.08, 0);
    this.playTone(1046, 1175, 0.11, 'sine', 0.09, 0.055);
  }

  /** 二合一进化升阶和弦 */
  merge(): void {
    this.playTone(523, 523, 0.14, 'triangle', 0.09, 0);
    this.playTone(659, 659, 0.15, 'triangle', 0.09, 0.06);
    this.playTone(784, 784, 0.18, 'triangle', 0.1, 0.12);
    this.playTone(1046, 1175, 0.24, 'sine', 0.11, 0.18);
  }

  /** 元素施法音（80ms 节流防同帧轰炸） */
  fire(element: string): void {
    const now = Date.now();
    if (now - this.lastFireAt < 80) return;
    this.lastFireAt = now;
    if (element === 'electric') {
      this.playTone(960, 420, 0.07, 'sawtooth', 0.045);
    } else if (element === 'water' || element === 'ice') {
      this.playTone(540, 760, 0.08, 'sine', 0.06);
    } else if (element === 'grass' || element === 'poison') {
      this.playTone(460, 620, 0.07, 'triangle', 0.06);
    } else {
      this.playTone(420, 260, 0.08, 'triangle', 0.065);
    }
  }

  /** 命中受击音（暴击更脆亮，80ms 节流） */
  hit(crit: boolean): void {
    const now = Date.now();
    if (now - this.lastHitAt < 80) return;
    this.lastHitAt = now;
    if (crit) {
      this.playTone(880, 320, 0.09, 'square', 0.055);
      this.playTone(1320, 990, 0.11, 'triangle', 0.07, 0.02);
    } else {
      this.playTone(260, 140, 0.06, 'triangle', 0.055);
    }
  }

  /** 收获与领取奖励轻音 */
  harvest(): void {
    this.playTone(659, 880, 0.09, 'sine', 0.085, 0);
    this.playTone(880, 1175, 0.13, 'sine', 0.09, 0.06);
  }

  /** 建筑升级 / 破境 / 祈愿高光音 */
  upgrade(): void {
    this.playTone(440, 440, 0.11, 'triangle', 0.09, 0);
    this.playTone(554, 554, 0.12, 'triangle', 0.09, 0.07);
    this.playTone(659, 659, 0.14, 'triangle', 0.1, 0.14);
    this.playTone(880, 1046, 0.26, 'sine', 0.11, 0.21);
  }

  /** 操作受阻提示音 */
  error(): void {
    this.playTone(240, 165, 0.11, 'triangle', 0.07);
  }

  /** 波次/通关凯旋音 */
  victory(): void {
    this.playTone(523, 523, 0.1, 'triangle', 0.09, 0);
    this.playTone(659, 659, 0.1, 'triangle', 0.09, 0.09);
    this.playTone(784, 784, 0.12, 'triangle', 0.1, 0.18);
    this.playTone(1046, 1046, 0.28, 'sine', 0.11, 0.28);
  }
}

export const sharedSoundFX = new SoundFX();
