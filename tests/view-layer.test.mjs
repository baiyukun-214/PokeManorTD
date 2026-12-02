import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDING_DEFS,
  BattleSim,
  ENEMY_DEFS,
  RELIC_DEFS,
  TALENT_DEFS,
  UNIT_DEFS,
} from '../dist-test/core/index.js';
import { dispatchBattleEventsToView } from '../dist-test/view/ViewBridge.js';
import {
  BAG_GRID_HEIGHT,
  BAG_GRID_WIDTH,
  DESIGN_HEIGHT,
  DESIGN_WIDTH,
  MANOR_BUILDING_POSITIONS,
  bagItemLocalRect,
  computeEnemyStagePose,
  getBattleSceneLayers,
  getDesignSize,
  getManorSceneLayers,
  getNineSliceInsets,
  getSequenceFrameKeys,
  resolveArtEntry,
  resolveBuildingArtKeys,
  resolveRankArtKeys,
  resolveRelicArtKeys,
  resolveTalentArtKeys,
  resolveTrainerArtKeys,
  resolveUnitArtKeys,
  topLeftToCocos,
} from '../dist-test/view/ViewLayout.js';
import { ART } from '../dist-test/view/generated/ArtManifest.js';

test('All gameplay catalog entities resolve cleanly to ArtManifest keys via SkinRegistry with safe proto-pokemon fallback', () => {
  for (const skin of ['original-xianfu', 'proto-pokemon']) {
    const expectFallback = skin === 'proto-pokemon';

    for (const u of Object.values(UNIT_DEFS)) {
      for (const t of [1, 2, 3]) {
        const meta = resolveUnitArtKeys(u.id, t, skin);
        const icon = resolveArtEntry(meta.iconKey);
        const spine = resolveArtEntry(meta.spineKey);
        assert.equal(icon.fallbackUsed, expectFallback);
        assert.equal(spine.fallbackUsed, expectFallback);
        assert.equal(spine.entry.type, 'spine');
      }
    }

    for (const e of Object.values(ENEMY_DEFS)) {
      const meta = resolveUnitArtKeys(e.id, 1, skin);
      assert.equal(resolveArtEntry(meta.iconKey).entry.type, 'png');
      assert.ok(resolveArtEntry(meta.spineKey).entry.anims?.includes('walk'));
    }

    for (const r of Object.values(RELIC_DEFS)) {
      const meta = resolveRelicArtKeys(r.id, skin);
      assert.equal(resolveArtEntry(meta.iconKey).entry.type, 'png');
      assert.equal(meta.spineKey, '');
    }

    for (const bId of Object.keys(BUILDING_DEFS)) {
      for (const lv of [1, 2, 3]) {
        const meta = resolveBuildingArtKeys(bId, lv, skin);
        assert.equal(resolveArtEntry(meta.iconKey).entry.type, 'png');
        assert.deepEqual(getDesignSize(meta.iconKey), { width: 400, height: 400 });
        assert.equal(resolveArtEntry(meta.spineKey).entry.type, 'spine');
      }
    }

    const trainer = resolveTrainerArtKeys(skin);
    assert.ok(resolveArtEntry(trainer.spineKey).entry.anims?.includes('throw'));

    for (let rank = 1; rank <= 5; rank++) {
      const emblem = resolveRankArtKeys(rank, skin);
      assert.deepEqual(getDesignSize(emblem.iconKey), { width: 96, height: 96 });
    }
  }

  for (const talent of TALENT_DEFS) {
    const meta = resolveTalentArtKeys(talent.id);
    assert.deepEqual(getDesignSize(meta.iconKey), { width: 200, height: 280 });
  }
});

test('2x design dimensions, 9-slice insets, and bag grid footprint sizes match ART_HANDOFF specs', () => {
  // Bag 1x1=72x72, 1x2=72x158, 2x1=158x72, 2x2=158x158
  assert.equal(BAG_GRID_WIDTH, 596);
  assert.equal(BAG_GRID_HEIGHT, 424);

  assert.deepEqual(getDesignSize('original-xianfu/units/charmander_t1'), { width: 72, height: 72 });
  assert.deepEqual(getDesignSize('original-xianfu/units/charmander_t2'), { width: 72, height: 158 });
  assert.deepEqual(getDesignSize('original-xianfu/units/pikachu_t3'), { width: 158, height: 72 });
  assert.deepEqual(getDesignSize('original-xianfu/units/charmander_t3'), { width: 158, height: 158 });

  const rect2x2 = bagItemLocalRect(UNIT_DEFS.charmander.tiers[2].shape, 2, 1);
  assert.equal(rect2x2.width, 158);
  assert.equal(rect2x2.height, 158);

  const slicedKeys = Object.entries(ART).filter(([, v]) => Array.isArray(v.insets));
  assert.equal(slicedKeys.length, 62);
  assert.deepEqual(getNineSliceInsets('common/ui/btn_primary_n'), [96, 64, 96, 64]);
  assert.deepEqual(getNineSliceInsets('common/ui/panel_drawer'), [80, 80, 80, 0]);
});

test('Scene layer coordinates, sequence frame expansion & enemy perspective scaling align with ART_HANDOFF', () => {
  const s1 = getBattleSceneLayers(1);
  assert.equal(s1.length, 5);
  assert.deepEqual(topLeftToCocos(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT), { x: 0, y: 0 });
  assert.deepEqual(topLeftToCocos(0, 107, 750, 560), { x: 0, y: 280 });

  const manorLayers = getManorSceneLayers();
  assert.equal(manorLayers.length, 3);
  assert.equal(MANOR_BUILDING_POSITIONS.center.y, 486);

  const far = computeEnemyStagePose(100, 100);
  const near = computeEnemyStagePose(0, 100);
  assert.equal(far.scale, 0.6);
  assert.equal(near.scale, 1);
  assert.ok(far.y > near.y); // horizon is higher in Cocos y-up coords than wall

  const seq = getSequenceFrameKeys('common/fx/merge_evolve');
  assert.equal(seq.keys.length, 10);
  assert.equal(seq.keys[0], 'common/fx/merge_evolve_00');
  assert.equal(seq.keys[9], 'common/fx/merge_evolve_09');
  assert.deepEqual({ width: seq.width, height: seq.height }, { width: 256, height: 256 });
});

test('dispatchBattleEventsToView routes BattleSim events to IGameViewBridge implementation', () => {
  const calls = [];
  const bridge = {
    playUnitFire: (u, t, e) => calls.push(['fire', u, t, e]),
    playHitFeedback: (t, dmg, crit) => calls.push(['hit', t, dmg, crit]),
    playChainArc: (s, t, dmg) => calls.push(['chain', s, t, dmg]),
    playMergeEvolve: (x, y, p, n) => calls.push(['merge', x, y, p, n]),
    syncSynergyLines: links => calls.push(['synergy', links.length]),
    playWallFeedback: (kind, amt, hp) => calls.push(['wall', kind, amt, hp]),
  };

  const sim = new BattleSim({ stageId: 'stage_1', seed: 42, starterUnitId: 'pikachu' });
  sim.startWave();
  const collected = [];
  for (let i = 0; i < 60 && sim.phase === 'wave'; i++) {
    collected.push(...sim.step(0.1));
  }
  dispatchBattleEventsToView(collected, bridge);

  assert.ok(calls.some(c => c[0] === 'fire'));
  assert.ok(calls.some(c => c[0] === 'hit'));
});
