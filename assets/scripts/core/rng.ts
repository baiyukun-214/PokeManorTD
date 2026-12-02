/** Deterministic Mulberry32 PRNG so battle & shop outcomes replay identically across Cocos & Node tests. */
export class SeededRng {
  private _state: number;

  constructor(seed: number | string) {
    if (typeof seed === 'string') {
      let h = 2166136261;
      for (let i = 0; i < seed.length; i++) {
        h ^= seed.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      this._state = (h >>> 0) || 1234567;
    } else {
      this._state = (Math.floor(seed) >>> 0) || 1234567;
    }
  }

  get state(): number {
    return this._state >>> 0;
  }

  set state(v: number) {
    this._state = (v >>> 0) || 1;
  }

  next(): number {
    this._state = (this._state + 0x6d2b79f5) >>> 0;
    let t = this._state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(lo: number, hi: number): number {
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  pick<T>(list: readonly T[]): T {
    if (!list.length) throw new Error('Cannot pick from empty list');
    return list[Math.floor(this.next() * list.length)];
  }
}
