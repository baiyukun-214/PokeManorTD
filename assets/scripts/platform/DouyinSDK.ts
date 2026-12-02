/** ByteDance / Douyin Mini-Game SDK wrapper with clean Web fallback */

export enum AdPlacement {
  BAG_EXPAND = 'bag_expand',
  SHOP_REFRESH_ALL = 'shop_refresh_all',
  TALENT_CLAIM_ALL = 'talent_claim_all',
  BOSS_MASTER_BALL = 'boss_master_ball',
  THUNDER_REVIVE = 'thunder_revive',
  OFFLINE_DOUBLE = 'offline_double',
  JOB_INSTANT_FINISH = 'job_instant_finish',
  ALTAR_TEN_PULL = 'altar_ten_pull',
}

interface TTGlobal {
  createRewardedVideoAd?: (opts: { adUnitId: string }) => {
    load: () => Promise<void>;
    show: () => Promise<void>;
    onClose: (cb: (res: { isEnded: boolean }) => void) => void;
    offClose?: (cb: (res: { isEnded: boolean }) => void) => void;
    onError?: (cb: (err: unknown) => void) => void;
  };
  vibrateShort?: (opts?: { type?: 'light' | 'medium' | 'heavy' }) => void;
  onShow?: (cb: (res: { launch_from?: string; location?: string }) => void) => void;
  navigateToScene?: (opts: { scene: 'sidebar' }) => void;
}

declare const tt: TTGlobal | undefined;

export class DouyinSDK {
  private readonly unitIds: Partial<Record<AdPlacement, string>>;
  private launchedFromSidebar = false;

  constructor(unitIds: Partial<Record<AdPlacement, string>> = {}) {
    this.unitIds = unitIds;
    if (typeof tt !== 'undefined' && tt?.onShow) {
      tt.onShow(res => {
        if (res?.launch_from === 'homepage_sidebar' || res?.location === 'sidebar_card') {
          this.launchedFromSidebar = true;
        }
      });
    }
  }

  isDouyinEnv(): boolean {
    return typeof tt !== 'undefined' && typeof tt?.createRewardedVideoAd === 'function';
  }

  isFromSidebar(): boolean {
    return this.launchedFromSidebar;
  }

  vibrate(type: 'light' | 'medium' | 'heavy' = 'light'): void {
    if (typeof tt !== 'undefined' && tt?.vibrateShort) {
      tt.vibrateShort({ type });
    }
  }

  async showRewardedAd(placement: AdPlacement, mockGrantInBrowser = true): Promise<{ granted: boolean; placement: AdPlacement }> {
    if (!this.isDouyinEnv()) {
      return { granted: mockGrantInBrowser, placement };
    }
    const adUnitId = this.unitIds[placement] || '';
    if (!adUnitId || !tt?.createRewardedVideoAd) {
      return { granted: false, placement };
    }
    return new Promise(resolve => {
      const ad = tt.createRewardedVideoAd!({ adUnitId });
      const handler = (res: { isEnded: boolean }) => {
        ad.offClose?.(handler);
        resolve({ granted: !!res?.isEnded, placement });
      };
      ad.onClose(handler);
      ad.onError?.(() => resolve({ granted: false, placement }));
      ad.load()
        .then(() => ad.show())
        .catch(() => resolve({ granted: false, placement }));
    });
  }
}
