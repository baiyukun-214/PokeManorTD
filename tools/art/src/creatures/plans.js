// 体型方案（body plans）：把配方(recipe)翻译成"部件 + 骨骼枢轴 + 局部绘制函数"序列。
// sink.part(name, bone, [px,py], drawFn) —— 静态渲染按序合成；Spine 导出则把每个 drawFn 单独渲染到以枢轴为中心的贴图上。
import * as P from './parts.js';
import { cel, gloss, groundShadow } from '../kit/pen.js';
import { outlineFor, lighten, shade, alpha } from '../kit/color.js';

const has = (r, k) => !!r.extras?.includes(k);

// ───────────────────────── 四足兽（狐/獭/犬/狮/羊/豹/龟/鲸/龙…） ─────────────────────────
export function quadruped(sink, r, o) {
  const C = r.palette, ol = o.ol, olc = outlineFor(C.main);
  const bw = r.bodyW ?? 62, bh = r.bodyH ?? 54, by = r.bodyY ?? 34, tilt = r.bodyTilt ?? -0.08;
  const hr = r.headR ?? 30;
  const B = [0, by];
  const H = [bw * (r.neckX ?? 0.22), by + bh * (r.neckY ?? 0.42)];
  const hd = [r.headDX ?? 4, r.headDY ?? hr * 0.62];
  const lw = r.legW ?? bw * 0.2;
  const far = { ...C, main: shade(C.main, 0.16), belly: shade(C.belly ?? C.main, 0.12) };
  const wings = has(r, 'wings');

  if (has(r, 'aura')) sink.part('aura', 'root', [0, 0], pen => P.aura(pen, r.auraS ?? hr * 1.3, r.auraColor ?? C.accent, { phase: o.phase ?? 0 }));

  sink.part('tail', 'tail', [B[0] - bw * 0.46, B[1] + bh * 0.12], pen => P.tail(pen, r.tail?.s ?? 26, r.tail?.type ?? 'foxy', C, { ol, fan: r.tail?.fan, color: r.tail?.color, wide: r.tail?.wide, tuft: r.tail?.tuft }));

  const hipY = B[1] - bh * 0.12;
  // 翅膀长在背部（画面左上），两只都在身体之后
  if (wings) sink.part('wing_far', 'wing_far', [B[0] - bw * 0.3, B[1] + bh * 0.3], pen => P.wing(pen, (r.wingS ?? 40) * 0.9, r.wingType ?? 'feather', { ...C, wing: shade(C.wing ?? C.accent, 0.18) }, { ol, side: -1 }));
  if (wings) sink.part('wing_near', 'wing_near', [B[0] - bw * 0.22, B[1] + bh * 0.18], pen => P.wing(pen, r.wingS ?? 40, r.wingType ?? 'feather', C, { ol, side: -1 }));
  sink.part('leg_fl', 'leg_fl', [B[0] + bw * 0.3 + lw * 0.25, hipY], pen => P.leg(pen, lw, hipY, far, { ol }));
  sink.part('leg_bl', 'leg_bl', [B[0] - bw * 0.28 + lw * 0.25, hipY], pen => P.leg(pen, lw, hipY, far, { ol }));

  sink.part('body', 'body', B, pen => {
    cel(pen, q => q.ellipse(0, 0, bw / 2, bh / 2, tilt), C.main, { ol, size: bw / 2, top: bh / 2, bottom: -bh / 2 });
    pen.ctx.save(); pen.begin(); pen.ellipse(0, 0, bw / 2, bh / 2, tilt); pen.ctx.clip();
    if (C.belly) { pen.begin(); pen.ellipse(bw * 0.16, -bh * 0.14, bw * 0.3, bh * 0.34); pen.fill(C.belly); }
    if (r.bodyPattern) P.pattern(pen, r.bodyPattern, bw, bh, r.patternColor ?? alpha(shade(C.main, 0.4), 0.5));
    pen.ctx.restore();
    gloss(pen, -bw * 0.14, bh * 0.2, bw * 0.17, bh * 0.085, 0.38, 0.45);
  });

  const shY = B[1] - bh * 0.2;
  sink.part('leg_fr', 'leg_fr', [B[0] + bw * 0.34, shY], pen => P.leg(pen, lw, shY, C, { ol }));
  sink.part('leg_br', 'leg_br', [B[0] - bw * 0.36, shY], pen => P.leg(pen, lw, shY, C, { ol }));

  if (r.ruff) sink.part('ruff', 'head', H, pen => {
    const col = r.ruff, cx = hd[0], cy = hd[1];
    // 颈后大团 + 沿头部下弧排列的绒毛
    cel(pen, q => q.ellipse(cx - hr * 0.05, cy - hr * 0.62, hr * 0.92, hr * 0.5), col, { ol, size: hr * 0.6, top: cy - hr * 0.1, bottom: cy - hr * 1.1, shade: 0.1 });
    for (const a of [-2.75, -2.4, -2.05, -1.7, -1.35, -1.0, -0.65, -0.35]) {
      const rr = hr * (0.26 + 0.06 * Math.sin(a * 3));
      const x = cx + Math.cos(a) * hr * 0.98, y = cy + Math.sin(a) * hr * 0.98;
      cel(pen, q => q.circle(x, y, rr), col, { ol, size: rr, top: y + rr, bottom: y - rr, shade: 0.1 });
    }
  });

  const earS = r.ear?.s ?? hr * 0.55, earType = r.ear?.type ?? 'pointy';
  sink.part('ear_l', 'ear_l', [H[0] + hd[0] - hr * 0.52, H[1] + hd[1] + hr * 0.78], pen => {
    pen.ctx.save(); pen.ctx.translate(pen.X(0), pen.Y(0)); pen.ctx.rotate(0.18); pen.ctx.translate(-pen.X(0), -pen.Y(0));
    P.ear(pen, earS * 0.94, earType, { ...C, main: shade(C.main, 0.1) }, { ol, color: r.ear?.color ? shade(r.ear.color, 0.08) : undefined, leaf: r.ear?.leaf }); pen.ctx.restore();
  });

  sink.part('head', 'head', H, pen => {
    cel(pen, q => q.ellipse(hd[0], hd[1], hr, hr * 0.96), C.main, { ol, size: hr, top: hd[1] + hr, bottom: hd[1] - hr });
    if (r.forehead) { // 额头色块（如山羊胡/额斑）
      pen.ctx.save(); pen.begin(); pen.ellipse(hd[0], hd[1], hr, hr * 0.96); pen.ctx.clip();
      pen.begin(); pen.ellipse(hd[0] - hr * 0.05, hd[1] + hr * 0.7, hr * 0.6, hr * 0.45); pen.fill(r.forehead); pen.ctx.restore();
    }
    if (r.mark) P.motif(pen, hd[0] + hr * 0.08, hd[1] + hr * 0.6, hr * (r.mark.s ?? 0.2), r.mark.kind, r.mark.color, { olColor: r.mark.outline ? outlineFor(r.mark.color) : 'rgba(0,0,0,0)' });
    gloss(pen, hd[0] - hr * 0.38, hd[1] + hr * 0.58, hr * 0.25, hr * 0.12, 0.5, 0.6);
  });

  sink.part('face', 'head', H, pen => {
    const ex = hd[0], ey = hd[1], er = hr * 0.2;
    P.eye(pen, ex - hr * 0.37, ey + hr * 0.03, er * 0.9, { iris: C.iris, closed: o.blink });
    P.eye(pen, ex + hr * 0.31, ey + hr * 0.08, er, { iris: C.iris, closed: o.blink });
    if (r.blush !== false) { P.blush(pen, ex - hr * 0.56, ey - hr * 0.22, hr * 0.17, hr * 0.1); P.blush(pen, ex + hr * 0.56, ey - hr * 0.16, hr * 0.17, hr * 0.1); }
    P.mouth(pen, ex - hr * 0.02, ey - hr * 0.3, hr * 0.11, { olColor: olc, open: o.mouthOpen });
    if (has(r, 'whiskers')) {
      pen.begin(); pen.moveTo(ex - hr * 0.5, ey - hr * 0.42); pen.quad(ex - hr * 0.9, ey - hr * 0.3, ex - hr * 1.1, ey - hr * 0.05);
      pen.moveTo(ex + hr * 0.45, ey - hr * 0.42); pen.quad(ex + hr * 0.85, ey - hr * 0.3, ex + hr * 1.05, ey - hr * 0.05);
      pen.stroke(alpha('#fff6dc', 0.9), hr * 0.035);
    }
    if (has(r, 'fangs')) { pen.begin(); pen.moveTo(ex - hr * 0.1, ey - hr * 0.34); pen.lineTo(ex - hr * 0.07, ey - hr * 0.24); pen.lineTo(ex - hr * 0.04, ey - hr * 0.34); pen.fill('#fffaf0'); }
  });

  sink.part('ear_r', 'ear_r', [H[0] + hd[0] + hr * 0.5, H[1] + hd[1] + hr * 0.8], pen => {
    pen.ctx.save(); pen.ctx.translate(pen.X(0), pen.Y(0)); pen.ctx.rotate(-0.12); pen.ctx.translate(-pen.X(0), -pen.Y(0));
    P.ear(pen, earS * 1.06, earType, C, { ol, color: r.ear?.color, leaf: r.ear?.leaf }); pen.ctx.restore();
  });

  if (has(r, 'crown')) sink.part('crown', 'head', H, pen => P.crown(pen, hd[1] + hr * 0.82, hr * 0.3, r.crownColor ?? '#f2c864', { ol, gem: r.crownGem }));
  if (has(r, 'halo')) sink.part('halo', 'head', H, pen => P.halo(pen, hd[1] + hr * (r.haloY ?? 1.7), hr * 0.6, r.haloColor ?? '#f2c864'));
}

// ───────────────────────── 双足人形（训练家 / 小鬼 / 树灵 / 花仙） ─────────────────────────
export function biped(sink, r, o) {
  const C = r.palette, ol = o.ol, olc = outlineFor(C.top ?? '#8fbf9a');
  const hipY = r.hipY ?? 36, hr = r.headR ?? 24, tw = r.torsoW ?? 34, th = r.torsoH ?? 34;
  const skin = C.skin ?? '#ffd9b8', hair = C.hair ?? '#5a3a2a';
  const farSkin = shade(skin, 0.12), farTop = shade(C.top, 0.16);
  const T = [0, hipY], Hd = [0, hipY + th * 0.92];

  if (has(r, 'aura')) sink.part('aura', 'root', [0, 0], pen => P.aura(pen, hr * 1.7, r.auraColor ?? C.accent, { phase: o.phase ?? 0 }));

  // 腿（枢轴在髋）
  sink.part('leg_l', 'leg_l', [-tw * 0.22, hipY], pen => P.leg(pen, 13, hipY, { main: C.bottom, belly: C.boots }, { ol, pawColor: shade(C.boots, 0.1) }));
  sink.part('leg_r', 'leg_r', [tw * 0.22, hipY], pen => P.leg(pen, 13, hipY, { main: C.bottom, belly: C.boots }, { ol, pawColor: C.boots }));

  // 远侧手臂（在躯干后面）
  sink.part('arm_l', 'arm_l', [-tw * 0.46, hipY + th * 0.82], pen => P.arm(pen, 11, th * 0.62, { main: farTop }, { ol, dx: -tw * 0.18 }));
  sink.part('hand_l', 'arm_l', [-tw * 0.46, hipY + th * 0.82], pen => { pen.begin(); pen.circle(-tw * 0.18, -th * 0.64, 6.2); pen.fill(farSkin); pen.stroke(outlineFor(skin), ol); });

  // 躯干
  sink.part('torso', 'torso', T, pen => {
    cel(pen, q => q.roundRect(-tw / 2, 0, tw, th, tw * 0.3), C.top, { ol, size: tw, top: th, bottom: 0 });
    pen.ctx.save(); pen.begin(); pen.roundRect(-tw / 2, 0, tw, th, tw * 0.3); pen.ctx.clip();
    if (C.inner) { pen.begin(); pen.roundRect(-tw * 0.16, th * 0.1, tw * 0.32, th * 0.9, tw * 0.15); pen.fill(C.inner); } // 内衬/前襟
    if (C.cape) { pen.begin(); pen.roundRect(-tw * 0.62, th * 0.28, tw * 0.42, th * 0.9, tw * 0.2); pen.fill(C.cape); pen.begin(); pen.roundRect(tw * 0.2, th * 0.28, tw * 0.42, th * 0.9, tw * 0.2); pen.fill(shade(C.cape, 0.08)); }
    if (C.trim) { pen.begin(); pen.roundRect(-tw / 2, th * 0.18, tw, th * 0.1, th * 0.03); pen.fill(C.trim); } // 腰带
    if (C.buckle) { pen.begin(); pen.roundRect(-tw * 0.09, th * 0.17, tw * 0.18, th * 0.12, 2); pen.fill(C.buckle); }
    if (r.collar) { pen.begin(); pen.smooth([[-tw * 0.42, th * 0.98], [-tw * 0.2, th * 0.72], [0, th * 0.86], [tw * 0.2, th * 0.72], [tw * 0.42, th * 0.98]]); pen.fill(r.collar); } // 毛领
    pen.ctx.restore();
  });

  // 头（枢轴在颈部）
  sink.part('head_back', 'head', Hd, pen => {
    if (r.hair?.style === 'long') { cel(pen, q => q.roundRect(-hr * 0.95, -hr * 0.3, hr * 1.9, hr * 1.6, hr * 0.5), hair, { ol, size: hr, top: hr * 1.3, bottom: -hr * 0.3 }); }
    if (r.hat?.type === 'hood') { cel(pen, q => q.ellipse(0, hr * 0.72, hr * 1.12, hr * 1.08), r.hat.color, { ol, size: hr, top: hr * 1.8, bottom: -hr * 0.3 }); }
    cel(pen, q => q.ellipse(0, hr * 0.72, hr, hr * 0.97), skin, { ol, size: hr, top: hr * 1.7, bottom: -hr * 0.25 });
    // 头发：顶部圆帽 + 锯齿刘海
    const hs = r.hair?.style ?? 'short';
    if (hs !== 'none' && r.hat?.type !== 'hood') {
      const p = q => (q.begin(), q.moveTo(-hr * 1.02, hr * 0.72), q.bezier(-hr * 1.1, hr * 1.75, hr * 1.1, hr * 1.75, hr * 1.02, hr * 0.72),
        q.bezier(hr * 0.85, hr * 0.9, hr * 0.7, hr * 1.18, hr * 0.55, hr * 1.02, 0.6), q.bezier(hr * 0.4, hr * 0.9, hr * 0.3, hr * 1.25, hr * 0.1, hr * 1.1, 0.6),
        q.bezier(-hr * 0.1, hr * 0.95, -hr * 0.2, hr * 1.2, -hr * 0.45, hr * 1.05, 0.6), q.bezier(-hr * 0.7, hr * 0.92, -hr * 0.8, hr * 1.05, -hr * 1.02, hr * 0.72), q.close());
      cel(pen, p, hair, { ol, size: hr, top: hr * 1.75, bottom: hr * 0.9, shade: 0.12, rim: false });
      pen.ctx.save(); pen.begin(); p(pen); pen.ctx.clip();
      pen.begin(); pen.ellipse(-hr * 0.35, hr * 1.5, hr * 0.35, hr * 0.12, -0.5); pen.fill(alpha('#ffffff', 0.22)); pen.ctx.restore();
    }
    if (r.hair?.bun) { cel(pen, q => q.circle(hr * 0.55, hr * 1.75, hr * 0.32), hair, { ol, size: hr * 0.4, top: hr * 2, bottom: hr * 1.4 }); pen.begin(); pen.circle(hr * 0.55, hr * 1.75, hr * 0.13); pen.fill(r.hair.tie ?? '#f2c864'); }
    // 帽子
    const hat = r.hat;
    if (hat?.type === 'cap') {
      cel(pen, q => q.ellipse(0, hr * 1.45, hr * 1.12, hr * 0.5), hat.color, { ol, size: hr, top: hr * 1.9, bottom: hr * 1.0 });
      cel(pen, q => q.roundRect(-hr * 1.05, hr * 1.18, hr * 2.1, hr * 0.32, hr * 0.16), shade(hat.color, 0.18), { ol, size: hr * 0.4, top: hr * 1.5, bottom: hr * 1.1 });
    } else if (hat?.type === 'straw') {
      cel(pen, q => q.ellipse(0, hr * 1.4, hr * 1.45, hr * 0.28), hat.color ?? '#e9cf8a', { ol, size: hr, top: hr * 1.7, bottom: hr * 1.1 });
      cel(pen, q => q.ellipse(0, hr * 1.55, hr * 0.75, hr * 0.55), hat.color ?? '#e9cf8a', { ol, size: hr * 0.6, top: hr * 2.1, bottom: hr * 1.0 });
    } else if (hat?.type === 'crown') {
      P.crown(pen, hr * 1.3, hr * 0.42, hat.color ?? '#f2c864', { ol, gem: hat.gem });
    } else if (hat?.type === 'horns') {
      for (const s of [-1, 1]) {
        const pp = pen.clone(pen.X(s * hr * 0.5), pen.Y(hr * 1.5), pen.s);
        pp.ctx.save(); pp.ctx.translate(pp.X(0), pp.Y(0)); pp.ctx.rotate(-s * 0.35); pp.ctx.translate(-pp.X(0), -pp.Y(0));
        P.ear(pp, hr * 0.5, 'horn', {}, { ol, color: hat.color ?? '#f6e3b0' }); pp.ctx.restore();
      }
    } else if (hat?.type === 'leaf') {
      P.ear(pen, hr * 0.55, 'leaf', { leaf: hat.color }, { ol });
    } else if (hat?.type === 'petals') {
      for (let i = 0; i < 6; i++) { const a = Math.PI * (0.12 + i * 0.15); cel(pen, q => q.ellipse(Math.cos(a) * hr * 1.05, hr * 0.72 + Math.sin(a) * hr * 1.05, hr * 0.3, hr * 0.2, a + Math.PI / 2), hat.color ?? '#ffa8d8', { ol, size: hr * 0.3, top: hr * 2, bottom: 0, shade: 0.08 }); }
    }
    gloss(pen, -hr * 0.4, hr * 1.2, hr * 0.22, hr * 0.09, 0.28, 0.6);
  });

  // 脸
  sink.part('face', 'head', Hd, pen => {
    const ey = hr * 0.68, er = hr * 0.2;
    P.eye(pen, -hr * 0.38, ey, er * 0.95, { iris: C.iris, closed: o.blink });
    P.eye(pen, hr * 0.38, ey, er * 0.95, { iris: C.iris, closed: o.blink });
    if (r.blush !== false) { P.blush(pen, -hr * 0.62, hr * 0.42, hr * 0.17, hr * 0.1); P.blush(pen, hr * 0.62, hr * 0.42, hr * 0.17, hr * 0.1); }
    P.mouth(pen, 0, hr * 0.38, hr * 0.11, { olColor: outlineFor(skin), open: o.mouthOpen });
    if (r.fangs) { pen.begin(); pen.moveTo(-hr * 0.1, hr * 0.3); pen.lineTo(-hr * 0.07, hr * 0.42); pen.lineTo(-hr * 0.04, hr * 0.3); pen.fill('#fffaf0'); pen.begin(); pen.moveTo(hr * 0.1, hr * 0.3); pen.lineTo(hr * 0.07, hr * 0.42); pen.lineTo(hr * 0.04, hr * 0.3); pen.fill('#fffaf0'); }
    if (r.mark) P.motif(pen, 0, hr * 1.25, hr * 0.14, r.mark.kind, r.mark.color);
  });

  // 近侧手臂 + 手
  sink.part('arm_r', 'arm_r', [tw * 0.46, hipY + th * 0.82], pen => P.arm(pen, 11, th * 0.62, { main: C.top }, { ol, dx: tw * 0.22 }));
  sink.part('hand_r', 'arm_r', [tw * 0.46, hipY + th * 0.82], pen => { pen.begin(); pen.circle(tw * 0.24, -th * 0.66, 6.4); pen.fill(skin); pen.stroke(outlineFor(skin), ol); });

  // 手持物（枢轴在近手）
  const item = r.item;
  if (item?.type === 'staff') {
    sink.part('staff', 'arm_r', [tw * 0.46, hipY + th * 0.82], pen => {
      const hx = tw * 0.3, hy = -th * 0.66, L = item.len ?? 92;
      cel(pen, q => q.capsule(hx, hy - L * 0.55, hx - 3, hy + L * 0.45, 5.5), item.color ?? '#8a5a3a', { ol, size: 6, top: hy + L, bottom: hy - L, rim: false, shade: 0.14 });
      const tx = hx - 3, ty = hy + L * 0.45;
      const tp = pen.clone(pen.X(tx), pen.Y(ty), pen.s);
      if (item.topper === 'sprout') {
        for (const [rot, sz, col] of [[-0.7, 9, '#7bd36a'], [0.7, 9, '#9be07a']]) {
          tp.ctx.save(); tp.ctx.translate(tp.X(0), tp.Y(0)); tp.ctx.rotate(rot); tp.ctx.translate(-tp.X(0), -tp.Y(0));
          P.ear(tp, sz, 'leaf', { leaf: col }, { ol }); tp.ctx.restore();
        }
      }
      else if (item.topper === 'orb') { cel(tp, q => q.circle(0, 4, 9), item.orb ?? '#7fd1b9', { ol, size: 9, top: 13, bottom: -5, shade: 0.08 }); gloss(tp, -3, 8, 3, 2, 0.7); }
      else if (item.topper === 'flame') { tp.ctx.save(); tp.ctx.translate(tp.X(0), tp.Y(0)); tp.ctx.rotate(2.2); tp.ctx.translate(-tp.X(0), -tp.Y(0)); P.tail(tp, 11, 'flame', { main: item.orb ?? '#ff7a3d', accent: '#ffd23f', flameCore: '#fff1a8' }, { ol }); tp.ctx.restore(); }
    });
  } else if (item?.type === 'torch') {
    sink.part('torch', 'arm_r', [tw * 0.46, hipY + th * 0.82], pen => {
      const hx = tw * 0.72, hy = -th * 0.66;
      cel(pen, q => q.capsule(hx, hy - 22, hx, hy + 12, 6), item.color ?? '#6b4226', { ol, size: 6, top: hy + 14, bottom: hy - 24, rim: false });
      const tp = pen.clone(pen.X(hx), pen.Y(hy + 14), pen.s * 1.15);
      P.tail(tp, 12, 'flame', { main: '#ff7a3d', accent: '#ffd23f', flameCore: '#fff1a8' }, { ol });
    });
  }
  if (has(r, 'halo')) sink.part('halo', 'head', Hd, pen => P.halo(pen, hr * (r.haloY ?? 2.35), hr * 0.6, r.haloColor ?? '#f2c864'));
}

// ───────────────────────── 团子（史莱姆/球豹/贝壳/芽芽团/露珠芽…） ─────────────────────────
export function blob(sink, r, o) {
  const C = r.palette, ol = o.ol, olc = outlineFor(C.main);
  const R = r.r ?? 34, sq = r.squash ?? 0.92, cy = r.cy ?? R * sq;
  if (has(r, 'aura')) sink.part('aura', 'root', [0, 0], pen => P.aura(pen, r.auraS ?? R * 1.4, r.auraColor ?? C.accent, { phase: o.phase ?? 0 }));
  if (r.feet !== false) for (const s of [-1, 1]) {
    sink.part(s < 0 ? 'foot_l' : 'foot_r', s < 0 ? 'foot_l' : 'foot_r', [s * R * 0.5, R * 0.2], pen => P.leg(pen, R * 0.32, R * 0.2, { main: s < 0 ? shade(C.main, 0.14) : C.main, belly: C.belly }, { ol, pawColor: C.belly }));
  }
  if (r.tail) sink.part('tail', 'tail', [-R * 0.82, cy * 0.9], pen => P.tail(pen, r.tail.s ?? 18, r.tail.type, C, { ol, fan: r.tail.fan, wide: r.tail.wide, tuft: r.tail.tuft }));
  sink.part('body', 'body', [0, cy], pen => {
    cel(pen, q => q.ellipse(0, 0, R, R * sq), C.main, { ol, size: R, top: R * sq, bottom: -R * sq, shade: r.shadeAmt ?? 0.2 });
    pen.ctx.save(); pen.begin(); pen.ellipse(0, 0, R, R * sq); pen.ctx.clip();
    if (C.belly) { pen.begin(); pen.ellipse(R * 0.08, -R * sq * 0.5, R * 0.62, R * sq * 0.42); pen.fill(C.belly); }
    if (r.bubbles) for (const [dx, dy, rr] of [[-0.42, 0.32, 0.11], [0.38, 0.5, 0.08], [-0.12, 0.68, 0.06], [0.55, 0.15, 0.05]]) { pen.begin(); pen.circle(dx * R, dy * R * sq, rr * R); pen.fill(alpha('#ffffff', 0.5)); pen.stroke(alpha('#ffffff', 0.8), ol * 0.5); }
    if (r.spots) P.pattern(pen, 'spots', R * 2, R * 2 * sq, r.spotsColor ?? alpha(shade(C.main, 0.4), 0.5));
    if (r.mist) for (const [dx, dy, rr] of [[-0.5, -0.3, 0.4], [0.5, -0.35, 0.36], [0, -0.75, 0.3]]) { pen.begin(); pen.circle(dx * R, dy * R, rr * R); pen.fill(alpha(r.mist, 0.45)); }
    pen.ctx.restore();
    gloss(pen, -R * 0.42, R * sq * 0.5, R * 0.26, R * sq * 0.13, 0.55, 0.6);
  });
  if (r.shell) sink.part('shell', 'body', [0, cy], pen => {
    const sx = -R * 0.12, sy = R * sq * 0.42;
    cel(pen, q => { q.begin(); q.arc(sx, sy, R * 0.66, 0, Math.PI); q.close(); }, r.shell, { ol, size: R * 0.6, top: sy + R * 0.66, bottom: sy });
    pen.ctx.save(); pen.begin(); pen.arc(sx, sy, R * 0.66, 0, Math.PI); pen.close(); pen.ctx.clip();
    for (const rr of [0.2, 0.38, 0.56]) { pen.begin(); pen.arc(sx, sy, R * rr, 0.2, Math.PI - 0.2); pen.stroke(alpha(shade(r.shell, 0.5), 0.6), ol * 0.6); }
    pen.ctx.restore();
  });
  if (r.sprout) {
    const top = cy + R * sq * 0.92;
    sink.part('sprout', 'sprout', [0, top], pen => {
      if (r.sprout.stem !== false) { pen.begin(); pen.moveTo(0, -3); pen.quad(2, 8, 0, 13); pen.stroke('#3f9a4a', ol * 1.2); }
      for (const [rot, s, col] of r.sprout.leaves ?? [[-0.65, 17, null], [0.65, 17, null]]) {
        pen.ctx.save(); pen.ctx.translate(pen.X(0), pen.Y(10)); pen.ctx.rotate(rot); pen.ctx.translate(-pen.X(0), -pen.Y(10));
        P.ear(pen, s, 'leaf', { leaf: col ?? C.leaf ?? '#5cc96b' }, { ol }); pen.ctx.restore();
      }
      if (r.sprout.bud) { cel(pen, q => q.circle(0, 20, 9), r.sprout.bud, { ol, size: 9, top: 29, bottom: 11, shade: 0.12 }); pen.begin(); pen.circle(0, 20, 4); pen.fill(lighten(r.sprout.bud, 0.5)); }
    });
  }
  if (r.horns) for (const s of [-1, 1]) sink.part(s < 0 ? 'horn_l' : 'horn_r', s < 0 ? 'horn_l' : 'horn_r', [s * R * 0.42, cy + R * sq * 0.82], pen => {
    pen.ctx.save(); pen.ctx.translate(pen.X(0), pen.Y(0)); pen.ctx.rotate(-s * 0.3); pen.ctx.translate(-pen.X(0), -pen.Y(0));
    P.ear(pen, r.horns.s ?? 12, r.horns.type ?? 'horn', {}, { ol, color: r.horns.color }); pen.ctx.restore();
  });
  sink.part('face', 'body', [0, cy], pen => {
    const ey = R * 0.02, er = R * 0.2;
    P.eye(pen, -R * 0.38, ey, er * 0.95, { iris: C.iris, closed: o.blink }); P.eye(pen, R * 0.38, ey, er * 0.95, { iris: C.iris, closed: o.blink });
    if (r.blush !== false) { P.blush(pen, -R * 0.62, -R * sq * 0.22, R * 0.17, R * 0.1); P.blush(pen, R * 0.62, -R * sq * 0.22, R * 0.17, R * 0.1); }
    P.mouth(pen, 0, -R * sq * 0.3, R * 0.11, { olColor: olc, open: o.mouthOpen });
    if (r.fangs) { pen.begin(); pen.moveTo(-R * 0.1, -R * sq * 0.32); pen.lineTo(-R * 0.07, -R * sq * 0.2); pen.lineTo(-R * 0.04, -R * sq * 0.32); pen.fill('#fffaf0'); pen.begin(); pen.moveTo(R * 0.1, -R * sq * 0.32); pen.lineTo(R * 0.07, -R * sq * 0.2); pen.lineTo(R * 0.04, -R * sq * 0.32); pen.fill('#fffaf0'); }
  });
  if (has(r, 'halo')) sink.part('halo', 'root', [0, 0], pen => P.halo(pen, cy + R * sq * 2.25, R * 0.7, r.haloColor ?? '#f2c864'));
  if (has(r, 'crown')) sink.part('crown', 'root', [0, 0], pen => P.crown(pen, cy + R * sq * 0.9, R * 0.3, r.crownColor ?? '#f2c864', { ol, gem: r.crownGem }));
}

// ───────────────────────── 蛇形（青竹灵 / 蚀毒蟒 / 玄冥碧蛇 / 毒瘴妖王） ─────────────────────────
export function serpent(sink, r, o) {
  const C = r.palette, ol = o.ol, olc = outlineFor(C.main);
  const cr = r.coilR ?? 30, H = r.height ?? 70, hw = r.headW ?? 26, hh = r.headH ?? 20;
  const N = [cr * 0.15, cr * 0.7], Hd = [cr * 0.42, cr * 0.7 + H];
  if (has(r, 'aura')) sink.part('aura', 'root', [0, 0], pen => P.aura(pen, r.auraS ?? cr * 2.0, r.auraColor ?? C.accent, { phase: o.phase ?? 0 }));
  sink.part('tail_tip', 'tail_tip', [-cr * 0.85, cr * 0.3], pen => P.tail(pen, 13, 'thin', { ...C, tip: C.accent }, { ol, wide: 0.3, tuft: 0.18 }));
  sink.part('coil1', 'root', [0, cr * 0.28], pen => { cel(pen, q => q.ellipse(0, 0, cr, cr * 0.3), C.main, { ol, size: cr * 0.5, top: cr * 0.3, bottom: -cr * 0.3, shade: 0.22 }); });
  sink.part('coil2', 'root', [cr * 0.12, cr * 0.62], pen => { cel(pen, q => q.ellipse(0, 0, cr * 0.74, cr * 0.26), C.main, { ol, size: cr * 0.4, top: cr * 0.26, bottom: -cr * 0.26, shade: 0.16 }); });
  sink.part('neck', 'neck', N, pen => {
    const p = q => (q.begin(), q.moveTo(-cr * 0.24, 0), q.bezier(-cr * 0.55, H * 0.4, cr * 0.42, H * 0.62, cr * 0.22, H), q.lineTo(cr * 0.62, H * 0.96),
      q.bezier(cr * 0.62, H * 0.5, cr * 0.3, H * 0.3, cr * 0.24, -cr * 0.12), q.close());
    cel(pen, p, C.main, { ol, size: cr * 0.4, top: H, bottom: 0, shade: 0.18 });
    pen.ctx.save(); pen.begin(); p(pen); pen.ctx.clip();
    pen.begin(); pen.moveTo(cr * 0.08, 0); pen.bezier(cr * 0.25, H * 0.4, cr * 0.72, H * 0.6, cr * 0.52, H); pen.lineTo(cr * 0.62, H * 0.96);
    pen.bezier(cr * 0.62, H * 0.5, cr * 0.3, H * 0.3, cr * 0.24, -cr * 0.12); pen.close(); pen.fill(C.belly ?? lighten(C.main, 0.35));
    if (r.bodyPattern) P.pattern(pen, r.bodyPattern, cr * 1.2, H, r.patternColor ?? alpha(shade(C.main, 0.45), 0.5));
    pen.ctx.restore();
  });
  if (r.horn) sink.part('horn_l', 'head', Hd, pen => P.ear(pen, r.horn.s ?? 12, r.horn.type ?? 'horn', {}, { ol, color: r.horn.color ? shade(r.horn.color, 0.1) : undefined }));
  sink.part('head', 'head', Hd, pen => {
    cel(pen, q => q.ellipse(6, 2, hw, hh, -0.12), C.main, { ol, size: hw * 0.6, top: hh + 2, bottom: -hh + 2, shade: 0.2 });
    if (r.forehead) { pen.ctx.save(); pen.begin(); pen.ellipse(6, 2, hw, hh, -0.12); pen.ctx.clip(); pen.begin(); pen.ellipse(4, hh * 0.9, hw * 0.7, hh * 0.6); pen.fill(r.forehead); pen.ctx.restore(); }
    if (r.mark) P.motif(pen, 4, hh * 0.62, hw * 0.16, r.mark.kind, r.mark.color);
    gloss(pen, -hw * 0.35, hh * 0.6, hw * 0.25, hh * 0.14, 0.5, 0.6);
  });
  sink.part('face', 'head', Hd, pen => {
    P.eye(pen, -2, 6, hh * 0.32, { iris: C.iris, closed: o.blink }); P.eye(pen, hw * 0.58, 4, hh * 0.3, { iris: C.iris, closed: o.blink });
    if (r.blush !== false) P.blush(pen, hw * 0.3, -hh * 0.45, hw * 0.18, hh * 0.12);
    P.mouth(pen, hw * 0.55, -hh * 0.4, hh * 0.2, { olColor: olc, open: o.mouthOpen });
    if (r.fangs) { pen.begin(); pen.moveTo(hw * 0.4, -hh * 0.42); pen.lineTo(hw * 0.45, -hh * 0.2); pen.lineTo(hw * 0.5, -hh * 0.44); pen.fill('#fffaf0'); }
    if (r.tongue !== false) { pen.begin(); pen.moveTo(hw * 0.92, -hh * 0.38); pen.lineTo(hw * 1.3, -hh * 0.44); pen.moveTo(hw * 1.3, -hh * 0.44); pen.lineTo(hw * 1.5, -hh * 0.28); pen.moveTo(hw * 1.3, -hh * 0.44); pen.lineTo(hw * 1.5, -hh * 0.6); pen.stroke('#ff5a7a', ol * 1.25); }
  });
  if (r.horn) sink.part('horn_r', 'head', Hd, pen => P.ear(pen, (r.horn.s ?? 12) * 1.12, r.horn.type ?? 'horn', {}, { ol, color: r.horn.color }));
  if (has(r, 'crown')) sink.part('crown', 'head', Hd, pen => P.crown(pen, hh * 0.9, hw * 0.32, r.crownColor ?? '#f2c864', { ol, gem: r.crownGem }));
  if (has(r, 'halo')) sink.part('halo', 'head', Hd, pen => P.halo(pen, hh * 2.4, hw * 0.7, r.haloColor ?? '#f2c864'));
}

// ───────────────────────── 鸟形（雷鹰 / 暗翼妖） ─────────────────────────
export function bird(sink, r, o) {
  const C = r.palette, ol = o.ol, olc = outlineFor(C.main);
  const R = r.r ?? 30, cy = r.cy ?? R * 1.08, wt = r.wingType ?? 'feather', ws = r.wingS ?? 30;
  if (has(r, 'aura')) sink.part('aura', 'root', [0, 0], pen => P.aura(pen, r.auraS ?? R * 1.4, r.auraColor ?? C.accent, { phase: o.phase ?? 0 }));
  sink.part('tail', 'tail', [-R * 0.78, cy * 0.72], pen => P.tail(pen, r.tailS ?? 18, r.tailType ?? 'fin', C, { ol, color: C.accent }));
  sink.part('wing_far', 'wing_far', [-R * 0.3, cy + R * 0.25], pen => P.wing(pen, ws * 0.92, wt, { ...C, wing: shade(C.wing ?? C.accent, 0.18) }, { ol, side: -1 }));
  if (r.feet !== false) for (const s of [-1, 1]) sink.part(s < 0 ? 'foot_l' : 'foot_r', s < 0 ? 'foot_l' : 'foot_r', [s * R * 0.36, R * 0.3], pen => P.leg(pen, R * 0.22, R * 0.3, { main: C.feet ?? '#ffb347', belly: C.feet ?? '#ffb347' }, { ol, paw: false }));
  sink.part('body', 'body', [0, cy], pen => {
    cel(pen, q => q.ellipse(0, 0, R, R * 1.03), C.main, { ol, size: R, top: R * 1.03, bottom: -R * 1.03 });
    pen.ctx.save(); pen.begin(); pen.ellipse(0, 0, R, R * 1.03); pen.ctx.clip();
    if (C.belly) { pen.begin(); pen.ellipse(R * 0.1, -R * 0.38, R * 0.64, R * 0.48); pen.fill(C.belly); }
    if (r.bodyPattern) P.pattern(pen, r.bodyPattern, R * 2, R * 2, r.patternColor ?? alpha(shade(C.main, 0.4), 0.5));
    pen.ctx.restore();
    if (r.mark) P.motif(pen, 0, R * 0.62, R * 0.18, r.mark.kind, r.mark.color);
    gloss(pen, -R * 0.4, R * 0.55, R * 0.24, R * 0.12, 0.5, 0.6);
  });
  sink.part('wing_near', 'wing_near', [R * 0.58, cy + R * 0.02], pen => P.wing(pen, ws * 0.8, wt, C, { ol, side: 1 }));
  const et = r.ear?.type ?? 'tuft', es = r.ear?.s ?? R * 0.5;
  sink.part('ear_l', 'ear_l', [-R * 0.45, cy + R * 0.78], pen => P.ear(pen, es * 0.94, et, { ...C, main: shade(C.main, 0.1) }, { ol, color: r.ear?.color }));
  sink.part('face', 'body', [0, cy], pen => {
    const ey = cy + R * 0.12, er = R * 0.2;
    P.eye(pen, -R * 0.4, ey, er * 0.95, { iris: C.iris, closed: o.blink }); P.eye(pen, R * 0.4, ey, er * 0.95, { iris: C.iris, closed: o.blink });
    if (r.blush !== false) { P.blush(pen, -R * 0.64, cy - R * 0.2, R * 0.17, R * 0.1); P.blush(pen, R * 0.64, cy - R * 0.2, R * 0.17, R * 0.1); }
    if (r.beak) { cel(pen, q => { q.begin(); q.moveTo(-R * 0.16, cy - R * 0.05); q.lineTo(R * 0.16, cy - R * 0.05); q.lineTo(0, cy - R * 0.42); q.close(); }, r.beak, { ol, size: R * 0.2, top: cy, bottom: cy - R * 0.42, shade: 0.14 }); }
    else P.mouth(pen, 0, cy - R * 0.3, R * 0.11, { olColor: olc, open: o.mouthOpen });
    if (r.fangs) { pen.begin(); pen.moveTo(-R * 0.1, cy - R * 0.34); pen.lineTo(-R * 0.07, cy - R * 0.2); pen.lineTo(-R * 0.04, cy - R * 0.34); pen.fill('#fffaf0'); pen.begin(); pen.moveTo(R * 0.1, cy - R * 0.34); pen.lineTo(R * 0.07, cy - R * 0.2); pen.lineTo(R * 0.04, cy - R * 0.34); pen.fill('#fffaf0'); }
  });
  sink.part('ear_r', 'ear_r', [R * 0.42, cy + R * 0.82], pen => P.ear(pen, es * 1.06, et, C, { ol, color: r.ear?.color }));
  if (has(r, 'crown')) sink.part('crown', 'body', [0, cy], pen => P.crown(pen, cy + R * 0.9, R * 0.3, r.crownColor ?? '#f2c864', { ol, gem: r.crownGem }));
  if (has(r, 'halo')) sink.part('halo', 'body', [0, cy], pen => P.halo(pen, cy + R * 1.55, R * 0.6, r.haloColor ?? '#f2c864'));
}

// ───────────────────────── 水生（鲸 / 龙龟 / 海狮…） ─────────────────────────
export function aquatic(sink, r, o) {
  const C = r.palette, ol = o.ol, olc = outlineFor(C.main);
  const rw = r.rw ?? 42, rh = r.rh ?? 30, cy = r.cy ?? rh * 1.02;
  if (has(r, 'aura')) sink.part('aura', 'root', [0, 0], pen => P.aura(pen, r.auraS ?? rh * 1.8, r.auraColor ?? C.accent, { phase: o.phase ?? 0 }));
  sink.part('tail', 'tail', [-rw * 0.88, cy], pen => P.tail(pen, r.tailS ?? 22, r.tailType ?? 'fin', C, { ol, color: C.accent }));
  sink.part('flipper_far', 'flipper_far', [rw * 0.25, cy - rh * 0.5], pen => P.arm(pen, rw * 0.2, rh * 0.62, { main: shade(C.accent ?? C.main, 0.16) }, { ol, dx: rw * 0.3 }));
  sink.part('body', 'body', [0, cy], pen => {
    cel(pen, q => q.ellipse(0, 0, rw, rh, r.tilt ?? -0.05), C.main, { ol, size: rh, top: rh, bottom: -rh, shade: 0.18 });
    pen.ctx.save(); pen.begin(); pen.ellipse(0, 0, rw, rh, r.tilt ?? -0.05); pen.ctx.clip();
    if (C.belly) { pen.begin(); pen.ellipse(rw * 0.14, -rh * 0.5, rw * 0.68, rh * 0.5); pen.fill(C.belly);
      pen.begin(); for (let i = -2; i <= 2; i++) { pen.moveTo(rw * 0.14 + i * rw * 0.2, -rh * 0.98); pen.lineTo(rw * 0.14 + i * rw * 0.2 + rw * 0.04, -rh * 0.55); } pen.stroke(alpha(shade(C.belly, 0.3), 0.5), ol * 0.6); }
    if (r.bodyPattern) P.pattern(pen, r.bodyPattern, rw * 2, rh * 2, r.patternColor ?? alpha(shade(C.main, 0.4), 0.5));
    pen.ctx.restore();
    gloss(pen, -rw * 0.4, rh * 0.5, rw * 0.2, rh * 0.14, 0.45, 0.5);
  });
  if (r.shell) sink.part('shell', 'body', [0, cy], pen => {
    const sx = -rw * 0.22, sy = rh * 0.25, srr = r.shell.r ?? rh * 0.9;
    cel(pen, q => { q.begin(); q.arc(sx, sy, srr, 0, Math.PI); q.close(); }, r.shell.color ?? '#7a9a6a', { ol, size: srr * 0.7, top: sy + srr, bottom: sy, shade: 0.16 });
    pen.ctx.save(); pen.begin(); pen.arc(sx, sy, srr, 0, Math.PI); pen.close(); pen.ctx.clip();
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) { const hx = sx + (j - (2 - i) / 2) * srr * 0.48, hy = sy + srr * 0.25 + i * srr * 0.32; pen.begin(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; k ? pen.lineTo(hx + Math.cos(a) * srr * 0.2, hy + Math.sin(a) * srr * 0.2) : pen.moveTo(hx + Math.cos(a) * srr * 0.2, hy + Math.sin(a) * srr * 0.2); } pen.close(); pen.stroke(alpha(shade(r.shell.color ?? '#7a9a6a', 0.5), 0.6), ol * 0.7); }
    pen.ctx.restore();
  });
  sink.part('flipper_near', 'flipper_near', [rw * 0.48, cy - rh * 0.42], pen => P.arm(pen, rw * 0.24, rh * 0.7, { main: C.accent ?? C.main }, { ol, dx: rw * 0.38 }));
  if (r.horn) sink.part('horn', 'body', [0, cy], pen => P.ear(pen, r.horn.s ?? 14, r.horn.type ?? 'horn', {}, { ol, color: r.horn.color }));
  sink.part('face', 'body', [0, cy], pen => {
    const er = rh * 0.2;
    P.eye(pen, rw * 0.28, cy + rh * 0.22, er * 0.95, { iris: C.iris, closed: o.blink }); P.eye(pen, rw * 0.66, cy + rh * 0.2, er * 0.9, { iris: C.iris, closed: o.blink });
    if (r.blush !== false) { P.blush(pen, rw * 0.1, cy - rh * 0.1, rh * 0.2, rh * 0.12); P.blush(pen, rw * 0.74, cy - rh * 0.12, rh * 0.18, rh * 0.11); }
    P.mouth(pen, rw * 0.55, cy - rh * 0.22, rh * 0.12, { olColor: olc, open: o.mouthOpen });
    if (has(r, 'whiskers')) { pen.begin(); pen.moveTo(rw * 0.6, cy - rh * 0.28); pen.quad(rw * 0.95, cy - rh * 0.15, rw * 1.15, cy + rh * 0.1); pen.moveTo(rw * 0.4, cy - rh * 0.36); pen.quad(rw * 0.6, cy - rh * 0.55, rw * 0.9, cy - rh * 0.5); pen.stroke(alpha('#fff6dc', 0.9), ol * 0.9); }
  });
  if (has(r, 'crown')) sink.part('crown', 'body', [0, cy], pen => P.crown(pen, cy + rh * 0.95, rh * 0.32, r.crownColor ?? '#f2c864', { ol, gem: r.crownGem }));
  if (has(r, 'halo')) sink.part('halo', 'body', [0, cy], pen => P.halo(pen, cy + rh * 2.1, rh * 0.65, r.haloColor ?? '#f2c864'));
}

// ───────────────────────── 岩石傀儡 ─────────────────────────
export function golem(sink, r, o) {
  const C = r.palette, ol = o.ol;
  const bw = r.bodyW ?? 60, bh = r.bodyH ?? 50, by = r.bodyY ?? 30;
  const rock = (pen, path, col, size = bw * 0.5, top = bh, bottom = 0) => cel(pen, path, col, { ol, size, top, bottom, shade: 0.26, soft: 0.06 });
  const legH = by - bh * 0.42;
  if (has(r, 'aura')) sink.part('aura', 'root', [0, 0], pen => P.aura(pen, r.auraS ?? bw * 0.8, r.auraColor ?? C.accent, { phase: o.phase ?? 0 }));
  sink.part('arm_l', 'arm_l', [-bw * 0.55, by + bh * 0.3], pen => rock(pen, q => q.roundRect(-9, -bh * 0.92, 18, bh * 0.98, 8), shade(C.main, 0.16), 10, 4, -bh * 0.92));
  for (const s of [-1, 1]) sink.part(s < 0 ? 'leg_l' : 'leg_r', s < 0 ? 'leg_l' : 'leg_r', [s * bw * 0.26, legH], pen => rock(pen, q => q.roundRect(-10, -legH - 2, 20, legH + 4, 7), s < 0 ? shade(C.main, 0.12) : C.main, 10, 2, -legH));
  sink.part('body', 'body', [0, by], pen => {
    rock(pen, q => q.smooth([[-bw / 2, -bh * 0.3, 0.3], [-bw * 0.42, bh * 0.45, 0.5], [0, bh * 0.55, 0.5], [bw * 0.42, bh * 0.45, 0.5], [bw / 2, -bh * 0.3, 0.3], [bw * 0.3, -bh * 0.52, 0.4], [-bw * 0.3, -bh * 0.52, 0.4]]), C.main);
    pen.ctx.save(); pen.begin(); pen.smooth([[-bw / 2, -bh * 0.3, 0.3], [-bw * 0.42, bh * 0.45, 0.5], [0, bh * 0.55, 0.5], [bw * 0.42, bh * 0.45, 0.5], [bw / 2, -bh * 0.3, 0.3], [bw * 0.3, -bh * 0.52, 0.4], [-bw * 0.3, -bh * 0.52, 0.4]]); pen.ctx.clip();
    pen.begin(); pen.moveTo(-bw * 0.2, bh * 0.4); pen.lineTo(-bw * 0.05, bh * 0.1); pen.lineTo(-bw * 0.22, -bh * 0.15); pen.moveTo(bw * 0.25, bh * 0.3); pen.lineTo(bw * 0.12, bh * 0.05); pen.stroke(alpha(shade(C.main, 0.55), 0.6), ol * 0.8);
    if (r.moss) for (const [dx, dy, rr] of [[-0.25, 0.4, 0.14], [0.3, 0.35, 0.11], [-0.05, -0.45, 0.1]]) { pen.begin(); pen.ellipse(dx * bw, dy * bh, rr * bw, rr * bw * 0.7); pen.fill(r.moss); }
    if (r.gem) { pen.begin(); pen.moveTo(0, -bh * 0.1); pen.lineTo(bw * 0.12, bh * 0.05); pen.lineTo(0, bh * 0.2); pen.lineTo(-bw * 0.12, bh * 0.05); pen.close(); pen.fill(r.gem); pen.stroke(outlineFor(r.gem), ol * 0.8); }
    pen.ctx.restore();
  });
  sink.part('arm_r', 'arm_r', [bw * 0.55, by + bh * 0.3], pen => rock(pen, q => q.roundRect(-9, -bh * 0.92, 18, bh * 0.98, 8), C.main, 10, 4, -bh * 0.92));
  const Hd = [bw * 0.06, by + bh * 0.52], hr = r.headR ?? 24;
  sink.part('head', 'head', Hd, pen => {
    rock(pen, q => q.smooth([[-hr, -hr * 0.25, 0.3], [-hr * 0.8, hr * 0.7, 0.5], [0, hr, 0.5], [hr * 0.8, hr * 0.7, 0.5], [hr, -hr * 0.25, 0.3], [hr * 0.45, -hr * 0.55, 0.4], [-hr * 0.45, -hr * 0.55, 0.4]]), r.head ?? C.main, hr, hr, -hr * 0.55);
    if (r.crystals) for (const [dx, rot, s] of [[-hr * 0.4, -0.4, hr * 0.55], [hr * 0.3, 0.3, hr * 0.45]]) { pen.ctx.save(); pen.ctx.translate(pen.X(dx), pen.Y(hr * 0.7)); pen.ctx.rotate(rot); pen.ctx.translate(-pen.X(dx), -pen.Y(hr * 0.7)); cel(pen, q => q.poly([[dx - s * 0.3, hr * 0.7], [dx, hr * 0.7 + s], [dx + s * 0.3, hr * 0.7]]), r.crystals, { ol, size: s, top: hr * 0.7 + s, bottom: hr * 0.7, shade: 0.08 }); pen.ctx.restore(); }
    gloss(pen, -hr * 0.4, hr * 0.5, hr * 0.22, hr * 0.1, 0.3, 0.6);
  });
  sink.part('face', 'head', Hd, pen => {
    const ec = r.eyeColor ?? '#ffd23f';
    pen.ctx.save(); pen.shadowColor = ec; pen.shadowBlur = pen.U(hr * 0.4);
    for (const dx of [-hr * 0.42, hr * 0.42]) { pen.begin(); pen.ellipse(dx, hr * 0.15, hr * 0.2, hr * 0.16, 0); pen.fill(ec); }
    pen.ctx.restore();
    pen.begin(); pen.moveTo(-hr * 0.3, -hr * 0.35); pen.lineTo(hr * 0.3, -hr * 0.35); pen.stroke(shade(C.main, 0.6), ol * 1.1);
  });
  if (has(r, 'crown')) sink.part('crown', 'head', Hd, pen => P.crown(pen, hr * 0.95, hr * 0.3, r.crownColor ?? '#f2c864', { ol, gem: r.crownGem }));
}

// ───────────────────────── 机关（浮磁灵 / 三相磁核 / 天枢雷仪） ─────────────────────────
export function device(sink, r, o) {
  const C = r.palette, ol = o.ol;
  const R = r.r ?? 26, cy = r.cy ?? R * 1.25, tilt = r.ringTilt ?? 0.28;
  const ring = (pen, col, a0, a1) => { pen.ctx.save(); pen.shadowColor = C.glow ?? C.accent; pen.shadowBlur = pen.U(6); pen.ctx.beginPath(); pen.ctx.ellipse(pen.X(0), pen.Y(0), pen.U(R * 1.55), pen.U(R * 0.48), -tilt, a0, a1); pen.ctx.strokeStyle = outlineFor(col); pen.ctx.lineWidth = pen.U(ol * 1.6 + 3); pen.ctx.stroke(); pen.ctx.beginPath(); pen.ctx.ellipse(pen.X(0), pen.Y(0), pen.U(R * 1.55), pen.U(R * 0.48), -tilt, a0, a1); pen.ctx.strokeStyle = col; pen.ctx.lineWidth = pen.U(ol * 1.6); pen.ctx.stroke(); pen.ctx.restore(); };
  if (has(r, 'aura')) sink.part('aura', 'root', [0, 0], pen => P.aura(pen, r.auraS ?? R * 1.5, r.auraColor ?? C.accent, { phase: o.phase ?? 0 }));
  sink.part('ring_back', 'ring_back', [0, cy], pen => ring(pen, C.metal ?? '#c9d3e0', Math.PI, Math.PI * 2));
  if (r.magnets) for (const s of [-1, 1]) {
    sink.part(s < 0 ? 'magnet_l' : 'magnet_r', 'root', [0, 0], pen => {
      const mx = s * R * 1.45, my = cy + R * 0.1, ms = r.magnets.s ?? R * 0.9;
      pen.ctx.save(); pen.ctx.translate(pen.X(mx), pen.Y(my)); pen.ctx.rotate(-s * 0.35); pen.ctx.translate(-pen.X(mx), -pen.Y(my));
      cel(pen, q => { q.begin(); q.moveTo(mx - ms * 0.5, my + ms * 0.5); q.lineTo(mx - ms * 0.5, my - ms * 0.1); q.arc(mx, my - ms * 0.1, ms * 0.5, Math.PI, 0, true); q.lineTo(mx + ms * 0.5, my + ms * 0.5); q.lineTo(mx + ms * 0.24, my + ms * 0.5); q.lineTo(mx + ms * 0.24, my - ms * 0.1); q.arc(mx, my - ms * 0.1, ms * 0.24, 0, Math.PI, false); q.lineTo(mx - ms * 0.24, my + ms * 0.5); q.close(); }, s < 0 ? shade(C.accent ?? '#e04a4a', 0.12) : C.accent ?? '#e04a4a', { ol, size: ms * 0.5, top: my + ms * 0.5, bottom: my - ms * 0.6, shade: 0.12 });
      for (const dx of [-0.37, 0.13]) cel(pen, q => q.roundRect(mx + ms * dx, my + ms * 0.32, ms * 0.24, ms * 0.22, 2), '#d9dee6', { ol, size: ms * 0.2, top: my + ms * 0.55, bottom: my + ms * 0.3, shade: 0.1 });
      pen.ctx.restore();
    });
  }
  sink.part('core', 'core', [0, cy], pen => {
    cel(pen, q => q.circle(0, 0, R), C.main, { ol, size: R, top: R, bottom: -R, shade: 0.2 });
    pen.ctx.save(); pen.begin(); pen.circle(0, 0, R); pen.ctx.clip();
    pen.begin(); pen.arc(0, 0, R * 0.72, 0.3, Math.PI - 0.3); pen.stroke(alpha(shade(C.main, 0.5), 0.5), ol * 0.6);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; pen.begin(); pen.circle(Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84, ol * 0.45); pen.fill(shade(C.main, 0.45)); }
    pen.ctx.restore();
    const er = R * 0.2;
    if (r.cyclops) { pen.ctx.save(); pen.shadowColor = C.glow ?? '#ffd23f'; pen.shadowBlur = pen.U(R * 0.3); pen.begin(); pen.ellipse(0, R * 0.1, R * 0.36, R * 0.3); pen.fill('#fff6c8'); pen.ctx.restore(); pen.begin(); pen.circle(0, R * 0.1, R * 0.17); pen.fill('#3a2016'); pen.begin(); pen.circle(-R * 0.06, R * 0.16, R * 0.06); pen.fill('#ffffff'); }
    else { P.eye(pen, -R * 0.36, R * 0.12, er, { iris: C.iris, closed: o.blink }); P.eye(pen, R * 0.36, R * 0.12, er, { iris: C.iris, closed: o.blink }); }
    if (r.blush !== false && !r.cyclops) { P.blush(pen, -R * 0.62, -R * 0.18, R * 0.17, R * 0.1); P.blush(pen, R * 0.62, -R * 0.18, R * 0.17, R * 0.1); }
    P.mouth(pen, 0, -R * 0.32, R * 0.1, { open: o.mouthOpen });
    gloss(pen, -R * 0.42, R * 0.5, R * 0.26, R * 0.12, 0.55, 0.6);
  });
  sink.part('ring_front', 'ring_front', [0, cy], pen => ring(pen, C.metal ?? '#c9d3e0', 0, Math.PI));
  if (r.sparks) [[-R * 1.9, R * 0.9, R * 0.35, -0.4], [R * 1.85, R * 1.0, R * 0.3, 0.5], [R * 0.6, R * 1.75, R * 0.28, 0.2]].forEach(([dx, dy, s, rot], i) =>
    sink.part('sparks_' + i, 'root', [0, 0], pen => {
      pen.ctx.save(); pen.ctx.shadowColor = C.glow ?? '#ffd23f'; pen.shadowBlur = pen.U(8); P.motif(pen, dx, dy, s, 'spark', '#fff6c8', { rot }); pen.ctx.restore();
    }));
  if (r.orbs) r.orbs.forEach((col, i) => sink.part('orb_' + i, 'root', [0, 0], pen => { const a = i * Math.PI * 2 / r.orbs.length + 0.6, dx = Math.cos(a) * R * 2.1, dy = cy + Math.sin(a) * R * 1.3; cel(pen, q => q.circle(dx, dy, R * 0.2), col, { ol, size: R * 0.2, top: dy + R * 0.2, bottom: dy - R * 0.2, shade: 0.1 }); gloss(pen, dx - R * 0.06, dy + R * 0.07, R * 0.06, R * 0.03, 0.8); }));
  if (has(r, 'halo')) sink.part('halo', 'root', [0, 0], pen => P.halo(pen, cy + R * 2.0, R * 0.7, r.haloColor ?? '#f2c864'));
}

export const PLANS = { quadruped, biped, blob, serpent, bird, aquatic, golem, device };
