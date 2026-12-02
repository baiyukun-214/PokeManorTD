// 动作时间轴库：按骨骼名识别角色（身体/头/耳/尾/腿/翅/臂…），生成 Spine 3.8 JSON 动画片段。
// 3.8 贝塞尔：curve/c2/c3/c4 四个独立字段（数组形式为 4.0+ 格式，3.8 运行时会解析成 NaN）
const EASE = { curve: 0.25, c2: 0, c3: 0.75, c4: 1 };
const r = v => Math.round(v * 1000) / 1000;
const keys = (arr, n) => arr.map((k, i) => { const o = { time: r(k[0]) }; if (n === 1) o.angle = r(k[1]); else { o.x = r(k[1]); o.y = r(k[2]); } if (i < arr.length - 1) Object.assign(o, EASE); return o; });
const rot = arr => ({ rotate: keys(arr, 1) });
const tr = arr => ({ translate: keys(arr, 2) });
const sc = arr => ({ scale: keys(arr, 2) });
const att = (slot, arr) => ({ slots: { [slot]: { attachment: arr.map(([t, n]) => ({ time: r(t), name: n })) } } });
const ev = arr => ({ events: arr.map(([t, n]) => ({ time: r(t), name: n })) });

function merge(...objs) {
  const out = { bones: {}, slots: {}, events: [] };
  for (const o of objs) {
    for (const [b, tl] of Object.entries(o.bones ?? {})) Object.assign(out.bones[b] ??= {}, tl);
    for (const [s, tl] of Object.entries(o.slots ?? {})) Object.assign(out.slots[s] ??= {}, tl);
    out.events.push(...(o.events ?? []));
  }
  if (!Object.keys(out.slots).length) delete out.slots;
  if (!out.events.length) delete out.events;
  return out;
}
const B = (names, ...tls) => merge(...names.flatMap(n => tls.map(t => ({ bones: { [n]: t } }))));

/** 通用 idle：呼吸、点头、耳颤、尾摆、眨眼 */
const CLIPS = {
  idle(bones, pick, o) {
    const T = o.idleTime ?? 2.6, half = T / 2;
    const body = pick(/^(body|torso)$/), core = pick(/^core$/), head = pick(/^head$/);
    const earL = pick(/^(ear_l|horn_l)$/), earR = pick(/^(ear_r|horn_r)$/), sprout = pick(/^sprout$/);
    const tail = pick(/^tail$/), tip = pick(/^tail_tip$/), neck = pick(/^neck$/), aura = pick(/^aura$/);
    const wFar = pick(/^wing_far$/), wNear = pick(/^wing_near$/), armL = pick(/^arm_l$/), armR = pick(/^arm_r$/);
    const rings = pick(/^ring_/), orbs = pick(/^orb_/);
    return merge(
      B(body, sc([[0, 1, 1], [half, 1.03, 1.05], [T, 1, 1]]), rot([[0, 0], [half, 1.5], [T, 0]])),
      B(core, sc([[0, 1, 1], [half, 1.04, 1.04], [T, 1, 1]]), tr([[0, 0, 0], [half, 0, 4], [T, 0, 0]])),
      B(head, rot([[0, 0], [half, -2.5], [T, 0]]), tr([[0, 0, 0], [half, 0, 1.2], [T, 0, 0]])),
      B(earL, rot([[0, 0], [0.5 * T, 0], [0.56 * T, 10], [0.64 * T, 10], [0.72 * T, 0], [T, 0]])),
      B(earR, rot([[0, 0], [0.12 * T, 0], [0.18 * T, -10], [0.26 * T, -10], [0.34 * T, 0], [T, 0]])),
      B(sprout, rot([[0, 0], [half, 6], [T, 0]])),
      B(tail, rot([[0, 0], [T / 4, 9], [half, 0], [0.75 * T, -9], [T, 0]])),
      B(tip, rot([[0, 0], [T / 4, 14], [half, 0], [0.75 * T, -14], [T, 0]])),
      B(neck, rot([[0, 0], [half, 3], [T, 0]])),
      B(wFar, rot([[0, 0], [half, -4], [T, 0]])), B(wNear, rot([[0, 0], [half, 4], [T, 0]])),
      B(armL, rot([[0, 0], [half, 4], [T, 0]])), B(armR, rot([[0, 0], [half, -3], [T, 0]])),
      B(rings, sc([[0, 1, 1], [half, 1.04, 1.04], [T, 1, 1]])),
      ...orbs.map((b, i) => B([b], tr([[0, 0, 0], [(0.25 + 0.5 * ((i * 0.37) % 1)) * T, 0, 6], [T, 0, 0]]))),
      B(aura, sc([[0, 0.96, 0.96], [half, 1.05, 1.05], [T, 0.96, 0.96]])),
      // 建筑部件
      B(pick(/^smoke$/), tr([[0, 0, 0], [half, 0, 6], [T, 0, 0]]), sc([[0, 0.92, 0.92], [half, 1.06, 1.06], [T, 0.92, 0.92]])),
      B(pick(/^glow$/), sc([[0, 0.97, 0.97], [half, 1.04, 1.04], [T, 0.97, 0.97]])),
      B(pick(/^banner2?$/), rot([[0, 0], [half, 3], [T, 0]])),
      B(pick(/^ring2?$/), sc([[0, 0.98, 0.98], [half, 1.03, 1.03], [T, 0.98, 0.98]])),
      B(pick(/^wheel$/), rot([[0, 0], [T, 60]])),
      o.face ? att('face', [[0, 'face'], [0.6 * T, 'face'], [0.65 * T, 'face_blink'], [0.72 * T, 'face_blink'], [0.77 * T, 'face'], [T, 'face']]) : {},
    );
  },

  walk(bones, pick, o) {
    const T = o.walkTime ?? 0.6, q = T / 4;
    const A = pick(/^(leg_fl|leg_br|foot_l|flipper_far|leg_l)$/), Bb = pick(/^(leg_fr|leg_bl|foot_r|flipper_near|leg_r)$/);
    const body = pick(/^(body|torso|core)$/), head = pick(/^head$/), tail = pick(/^tail$/), neck = pick(/^neck$/);
    const wFar = pick(/^wing_far$/), wNear = pick(/^wing_near$/), armL = pick(/^arm_l$/), armR = pick(/^arm_r$/), coils = pick(/^coil/);
    return merge(
      B(A, rot([[0, 0], [q, 16], [2 * q, 0], [3 * q, -12], [T, 0]])),
      B(Bb, rot([[0, 0], [q, -12], [2 * q, 0], [3 * q, 16], [T, 0]])),
      B(body, tr([[0, 0, 0], [q, 0, 2.5], [2 * q, 0, 0], [3 * q, 0, 2.5], [T, 0, 0]]), rot([[0, 0], [q, 2], [2 * q, 0], [3 * q, -2], [T, 0]])),
      B(head, rot([[0, 0], [2 * q, 3], [T, 0]])),
      B(tail, rot([[0, 0], [2 * q, 10], [T, 0]])),
      B(neck, rot([[0, 0], [q, 4], [2 * q, 0], [3 * q, -4], [T, 0]])),
      B(coils, tr([[0, 0, 0], [q, 0, 2], [2 * q, 0, 0], [3 * q, 0, 2], [T, 0, 0]])),
      B(wFar, rot([[0, 0], [q, -22], [2 * q, 0], [3 * q, -22], [T, 0]])), B(wNear, rot([[0, 0], [q, 22], [2 * q, 0], [3 * q, 22], [T, 0]])),
      B(armL, rot([[0, 0], [q, -14], [2 * q, 0], [3 * q, 14], [T, 0]])), B(armR, rot([[0, 0], [q, 14], [2 * q, 0], [3 * q, -14], [T, 0]])),
      ev([[q, 'footstep'], [3 * q, 'footstep']]),
    );
  },

  attack(bones, pick, o) {
    const T = 0.42, a = 0.07, f = 0.15; // f = 释放帧
    const body = pick(/^(body|torso)$/), core = pick(/^core$/), head = pick(/^head$/);
    const earL = pick(/^(ear_l|horn_l)$/), earR = pick(/^(ear_r|horn_r)$/), tail = pick(/^tail$/), tip = pick(/^tail_tip$/), neck = pick(/^neck$/);
    const wFar = pick(/^wing_far$/), wNear = pick(/^wing_near$/), armR = pick(/^arm_r$/), armL = pick(/^arm_l$/);
    const front = pick(/^(leg_fl|leg_fr)$/), back = pick(/^(leg_bl|leg_br)$/), feet = pick(/^(foot_l|foot_r|flipper_far|flipper_near)$/);
    return merge(
      B(body, sc([[0, 1, 1], [a, 1.1, 0.9], [f, 1.16, 1.12], [T, 1, 1]]), tr([[0, 0, 0], [a, 0, -5], [f, 12, 6], [T, 0, 0]])),
      B(core, sc([[0, 1, 1], [a, 1.15, 0.85], [f, 1.28, 1.28], [T, 1, 1]]), tr([[0, 0, 0], [a, -6, -4], [f, 16, 4], [T, 0, 0]])),
      B(head, rot([[0, 0], [a, -8], [f, 7], [T, 0]])),
      B(earL, rot([[0, 0], [a, 16], [f, -10], [T, 0]])), B(earR, rot([[0, 0], [a, -16], [f, 10], [T, 0]])),
      B(tail, rot([[0, 0], [f, -24], [T, 0]])), B(tip, rot([[0, 0], [f, -16], [T, 0]])),
      B(neck, rot([[0, 0], [a, 12], [f, -14], [T, 0]])),
      B(wFar, rot([[0, 0], [a, -32], [f, 20], [T, 0]])), B(wNear, rot([[0, 0], [a, 32], [f, -20], [T, 0]])),
      B(armR, rot([[0, 0], [a, -45], [f, 65], [T, 0]])), B(armL, rot([[0, 0], [a, 20], [f, -20], [T, 0]])),
      B(front, rot([[0, 0], [a, 10], [f, -8], [T, 0]])), B(back, rot([[0, 0], [a, -10], [f, 8], [T, 0]])),
      B(feet, rot([[0, 0], [f, 14], [T, 0]])),
      o.face ? att('face', [[0, 'face'], [0.04, 'face_open'], [0.3, 'face_open'], [0.38, 'face']]) : {},
      o.boss && o.fx ? att('fx_aura', [[0, null], [0.1, 'fx_aura'], [0.5, 'fx_aura'], [0.7, null]]) : {},
      ev([[f, 'fire']]),
    );
  },

  hit(bones, pick, o) {
    const T = 0.26, a = 0.05;
    const body = pick(/^(body|torso)$/), head = pick(/^head$/), earL = pick(/^(ear_l|horn_l)$/), earR = pick(/^(ear_r|horn_r)$/), tail = pick(/^tail$/), neck = pick(/^neck$/);
    return merge(
      B(body, rot([[0, 0], [a, -9], [T, 0]]), tr([[0, 0, 0], [a, -7, 0], [T, 0, 0]])),
      B(head, rot([[0, 0], [a, 7], [T, 0]])),
      B(earL, rot([[0, 0], [a, -14], [T, 0]])), B(earR, rot([[0, 0], [a, 14], [T, 0]])),
      B(tail, rot([[0, 0], [a, 10], [T, 0]])), B(neck, rot([[0, 0], [a, -10], [T, 0]])),
      o.face ? att('face', [[0, 'face'], [0.03, 'face_blink'], [0.16, 'face_blink'], [0.22, 'face']]) : {},
      ev([[a, 'hit_peak']]),
    );
  },

  skill(bones, pick, o) {
    const T = 1.0, p = 0.4; // p = 技能峰值
    const body = pick(/^(body|torso)$/), core = pick(/^core$/), head = pick(/^head$/);
    const earL = pick(/^(ear_l|horn_l)$/), earR = pick(/^(ear_r|horn_r)$/), tail = pick(/^tail$/), neck = pick(/^neck$/), aura = pick(/^aura$/);
    const wFar = pick(/^wing_far$/), wNear = pick(/^wing_near$/), armL = pick(/^arm_l$/), armR = pick(/^arm_r$/), legs = pick(/^(leg_|foot_|flipper_)/), orbs = pick(/^orb_/);
    return merge(
      B(body, tr([[0, 0, 0], [0.15, 0, 0], [p, 0, 38], [0.72, 0, 0], [T, 0, 0]]), sc([[0, 1, 1], [0.15, 1.12, 0.88], [p, 1.18, 1.18], [0.8, 1, 1], [T, 1, 1]])),
      B(core, sc([[0, 1, 1], [p, 1.3, 1.3], [T, 1, 1]]), tr([[0, 0, 0], [0.15, -8, 0], [p, 18, 14], [0.8, 0, 0], [T, 0, 0]])),
      B(head, rot([[0, 0], [0.15, -12], [p, 12], [T, 0]])),
      B(earL, rot([[0, 0], [0.15, -22], [p, 16], [T, 0]])), B(earR, rot([[0, 0], [0.15, 22], [p, -16], [T, 0]])),
      B(tail, rot([[0, 0], [p, 38], [T, 0]])), B(neck, rot([[0, 0], [0.15, -15], [p, 20], [T, 0]])),
      B(wFar, rot([[0, 0], [0.15, -45], [p, 40], [0.6, -20], [T, 0]])), B(wNear, rot([[0, 0], [0.15, 45], [p, -40], [0.6, 20], [T, 0]])),
      B(armL, rot([[0, 0], [0.15, -60], [p, 30], [T, 0]])), B(armR, rot([[0, 0], [0.15, -60], [p, 30], [T, 0]])),
      B(legs, rot([[0, 0], [0.15, 12], [p, -8], [T, 0]])),
      ...orbs.map((b, i) => B([b], tr([[0, 0, 0], [p, 0, 18 + i * 4], [T, 0, 0]]))),
      B(aura, sc([[0, 1, 1], [p, 1.35, 1.35], [T, 1, 1]])),
      o.fx ? merge(att('fx_aura', [[0, null], [0.2, 'fx_aura'], [0.85, 'fx_aura'], [T, null]]), B(['fx_aura'], sc([[0.2, 0.5, 0.5], [0.45, 1.3, 1.3], [0.85, 1.1, 1.1]]))) : {},
      o.face ? att('face', [[0, 'face'], [0.2, 'face_open'], [0.9, 'face_open'], [T, 'face']]) : {},
      ev([[p, 'skill_peak']]),
    );
  },

  throw(bones, pick, o) {
    const T = 0.6;
    return merge(
      B(pick(/^arm_r$/), rot([[0, 0], [0.15, -95], [0.3, 75], [T, 0]])),
      B(pick(/^arm_l$/), rot([[0, 0], [0.15, 25], [0.3, -15], [T, 0]])),
      B(pick(/^torso$/), rot([[0, 0], [0.15, 10], [0.3, -8], [T, 0]])),
      B(pick(/^head$/), rot([[0, 0], [0.15, -6], [0.3, 8], [T, 0]])),
      o.face ? att('face', [[0, 'face'], [0.2, 'face_open'], [0.5, 'face_open'], [T, 'face']]) : {},
      ev([[0.3, 'fire']]),
    );
  },

  // 建筑：idle / work / upgrade（由建筑 Spine 生成器注入骨骼名）
  work(bones, pick) {
    const T = 1.6;
    return merge(
      B(pick(/^smoke$/), sc([[0, 1, 1], [T / 2, 1.35, 1.4], [T, 1, 1]]), tr([[0, 0, 0], [T / 2, 0, 16], [T, 0, 0]])),
      B(pick(/^glow$/), sc([[0, 1, 1], [T / 2, 1.25, 1.25], [T, 1, 1]])),
      B(pick(/^wheel$/), rot([[0, 0], [T, 360]])),
      B(pick(/^banner2?$/), rot([[0, 0], [T / 4, 7], [T / 2, 0], [0.75 * T, -7], [T, 0]])),
      B(pick(/^ring2?$/), sc([[0, 1, 1], [T / 2, 1.12, 1.12], [T, 1, 1]])),
      B(pick(/^(body)$/), sc([[0, 1, 1], [T / 4, 1.02, 1.025], [T / 2, 1, 1], [0.75 * T, 1.02, 1.025], [T, 1, 1]])),
    );
  },
  upgrade(bones, pick) {
    const T = 1.0;
    return merge(
      B(pick(/^(body|base)$/), sc([[0, 1, 1], [0.2, 1.08, 0.92], [0.45, 1.15, 1.15], [0.8, 1, 1], [T, 1, 1]]), tr([[0, 0, 0], [0.2, 0, 0], [0.45, 0, 24], [0.8, 0, 0], [T, 0, 0]])),
      B(pick(/^fx$/), sc([[0.2, 0.3, 0.3], [0.5, 1.4, 1.4], [T, 1.8, 1.8]])),
      att('fx', [[0, null], [0.2, 'fx'], [0.85, 'fx'], [T, null]]),
      B(pick(/^glow$/), sc([[0, 1, 1], [0.45, 1.5, 1.5], [T, 1, 1]])),
      ev([[0.45, 'skill_peak']]),
    );
  },
};

export function buildAnimations(boneNames, anims, opts) {
  const bones = new Set(boneNames);
  const pick = re => [...bones].filter(b => re.test(b));
  const out = {};
  for (const a of anims) {
    if (!CLIPS[a]) throw new Error('unknown clip ' + a);
    out[a] = CLIPS[a](bones, pick, opts);
  }
  return out;
}
