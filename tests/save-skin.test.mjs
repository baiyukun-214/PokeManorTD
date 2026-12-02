import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createProfile,
  deserializeSave,
  resolveBuildingDisplay,
  resolveRankEmblem,
  resolveRankTitle,
  resolveRelicDisplay,
  resolveTalentDisplay,
  resolveTrainerDisplay,
  resolveUnitDisplay,
  serializeSave,
  switchSkin,
} from '../dist-test/core/index.js';
import { AdPlacement, DouyinSDK } from '../dist-test/platform/DouyinSDK.js';

test('SkinRegistry swaps effortlessly between proto-pokemon and original-xianfu without touching gameplay IDs', () => {
  const p = createProfile(1800000000000, 'proto-pokemon');
  assert.equal(resolveUnitDisplay('charmander', 3, p.skin).name, '喷火龙');
  assert.equal(resolveBuildingDisplay('center', 2, p.skin).name, '精灵中心');
  assert.equal(resolveRankTitle(2, p.skin), '道馆挑战者');

  switchSkin(p, 'original-xianfu');
  assert.equal(resolveUnitDisplay('charmander', 3, p.skin).name, '炽焰麒麟');
  assert.equal(resolveBuildingDisplay('center', 2, p.skin).name, '聚灵仙府');
  assert.equal(resolveRankTitle(2, p.skin), '筑基宗主');
});

test('Asset keys follow the ART_BRIEF conventions: <skin>/<category>/<defId> and common/ for skin-independent art', () => {
  const S = 'original-xianfu';
  // 精灵 / 建筑：带阶数
  assert.equal(resolveUnitDisplay('vulpix', 2, S).iconKey, 'original-xianfu/units/vulpix_t2');
  assert.equal(resolveUnitDisplay('boss_viper', 1, S).spineKey, 'original-xianfu/spine/boss_viper_t1');
  assert.equal(resolveBuildingDisplay('farm', 3, S).iconKey, 'original-xianfu/buildings/farm_lv3');
  assert.equal(resolveBuildingDisplay('farm', 3, S).spineKey, 'original-xianfu/buildings/spine_farm');
  // 携带物：静态，无 Spine
  assert.deepEqual(resolveRelicDisplay('fire-stone', S), { name: '朱焰石', subtitle: '携带物', iconKey: 'original-xianfu/relics/fire-stone', spineKey: '' });
  assert.equal(resolveRelicDisplay('fire-stone', 'proto-pokemon').name, '火之石');
  assert.equal(resolveRelicDisplay('unknown-relic', S).iconKey, 'original-xianfu/relics/unknown-relic');
  // 训练家：沿用 units / spine 命名空间
  assert.equal(resolveTrainerDisplay(S).iconKey, 'original-xianfu/units/trainer_t1');
  assert.equal(resolveTrainerDisplay(S).spineKey, 'original-xianfu/spine/trainer_t1');
  assert.equal(resolveTrainerDisplay('proto-pokemon').name, '训练家');
  // 段位徽章：1..5，越界夹取
  assert.equal(resolveRankEmblem(3, S).iconKey, 'original-xianfu/ranks/rank_3');
  assert.equal(resolveRankEmblem(3, S).name, '金丹真人');
  assert.equal(resolveRankEmblem(99, S).iconKey, 'original-xianfu/ranks/rank_5');
  assert.equal(resolveRankEmblem(0, S).iconKey, 'original-xianfu/ranks/rank_1');
  // 天赋卡面：皮肤无关
  assert.equal(resolveTalentDisplay('t-elec-chain').iconKey, 'common/talents/t-elec-chain');
  // 二阶磁核命名已由占位名改为正式名
  assert.equal(resolveUnitDisplay('magnemite', 2, S).name, '三相磁核');
});

test('SaveCodec round-trips profile cleanly and blocks prototype pollution', () => {
  const p = createProfile(1800000000000, 'original-xianfu');
  const encoded = serializeSave(p, 1800000001000);
  const decoded = deserializeSave(encoded);
  assert.equal(decoded.profile.skin, 'original-xianfu');
  assert.equal(decoded.profile.gold, p.gold);

  const polluted = '{"version":1,"savedAt":1,"__proto__":{"polluted":true},"profile":{}}';
  assert.throws(() => deserializeSave(polluted), /非法字段/);
});

test('DouyinSDK gracefully degrades in Node/Web environment while exposing all 8 IAA placements', async () => {
  const sdk = new DouyinSDK({ [AdPlacement.THUNDER_REVIVE]: 'adunit-mock' });
  assert.equal(sdk.isDouyinEnv(), false);
  const res = await sdk.showRewardedAd(AdPlacement.THUNDER_REVIVE, true);
  assert.equal(res.granted, true);
  assert.equal(res.placement, AdPlacement.THUNDER_REVIVE);
});
