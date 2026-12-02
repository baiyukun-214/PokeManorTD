// 生物部件库：每个部件相对自身"骨骼枢轴"绘制（y-up 单位坐标），便于静态合成与 Spine 拆件复用。
import { cel, gloss, groundShadow } from '../kit/pen.js';
import { outlineFor, lighten, shade, alpha, mix, adjust } from '../kit/color.js';

const OL = o => o.ol ?? 3;

// ───────────────────────── 五官 ─────────────────────────

/** 大眼睛：深棕瞳 + 双高光 + 可选元素色虹膜 */
export function eye(pen, x, y, r, o = {}) {
  const iris = o.iris;
  if (o.closed) {
    pen.begin(); pen.moveTo(x - r * 0.9, y + r * 0.1); pen.quad(x, y - r * 0.7, x + r * 0.9, y + r * 0.1);
    pen.stroke(o.olColor ?? '#3a1d15', r * 0.32);
    return;
  }
  const rx = r * (o.wide ?? 0.86), ry = r;
  pen.begin(); pen.ellipse(x, y, rx, ry); pen.fill(o.pupil ?? '#3a2016');
  if (iris) { // 底部虹膜弧
    pen.ctx.save(); pen.begin(); pen.ellipse(x, y, rx, ry); pen.ctx.clip();
    pen.begin(); pen.ellipse(x, y - ry * 0.75, rx * 1.1, ry * 0.8); pen.fill(alpha(iris, 0.75)); pen.ctx.restore();
  }
  pen.begin(); pen.ellipse(x - rx * 0.35, y + ry * 0.42, rx * 0.42, ry * 0.38, 0.4); pen.fill('rgba(255,255,255,0.95)');
  pen.begin(); pen.ellipse(x + rx * 0.38, y - ry * 0.38, rx * 0.2, ry * 0.18); pen.fill('rgba(255,255,255,0.8)');
}

/** 嘴：ω 微笑 / 张嘴 */
export function mouth(pen, x, y, s, o = {}) {
  if (o.open) {
    pen.begin(); pen.moveTo(x - s, y); pen.quad(x, y - s * 0.2, x + s, y); pen.quad(x + s * 0.6, y - s * 1.5, x, y - s * 1.5);
    pen.quad(x - s * 0.6, y - s * 1.5, x - s, y); pen.close();
    pen.fill('#8a2f3a'); pen.stroke(o.olColor ?? outlineFor('#8a2f3a'), s * 0.22);
    pen.begin(); pen.ellipse(x, y - s * 1.05, s * 0.5, s * 0.32); pen.fill('#ff8a9a');
    return;
  }
  pen.begin(); pen.moveTo(x - s, y); pen.quad(x - s * 0.5, y - s * 0.75, x, y); pen.quad(x + s * 0.5, y - s * 0.75, x + s, y);
  pen.stroke(o.olColor ?? '#3a1d15', s * 0.26);
}

/** 腮红 */
export function blush(pen, x, y, rx, ry, a = 0.55, rot = 0) {
  pen.begin(); pen.ellipse(x, y, rx, ry, rot); pen.fill(pen.rg(x, y, rx, [[0, `rgba(255,130,150,${a})`], [1, 'rgba(255,130,150,0)']], ry));
}

// ───────────────────────── 耳 / 角 ─────────────────────────

/** 耳朵或角：枢轴在耳根，向上生长 */
export function ear(pen, s, type, C, o = {}) {
  const ol = OL(o), main = C.main ?? C.leaf ?? '#9aa7b5', inner = C.inner ?? lighten(C.accent ?? main, 0.35);
  switch (type) {
    case 'pointy': {
      const p = q => q ? (q.begin(), q.moveTo(-0.6 * s, 0.1 * s), q.bezier(-0.5 * s, 0.7 * s, -0.25 * s, 1.1 * s, -0.02 * s, 1.3 * s),
        q.bezier(0.2 * s, 0.95 * s, 0.42 * s, 0.5 * s, 0.55 * s, 0.0 * s), q.close()) : null;
      cel(pen, p, main, { ol, size: s * 0.6, top: 1.3 * s, bottom: 0 });
      pen.ctx.save(); pen.begin(); p(pen); pen.ctx.clip();
      pen.begin(); pen.moveTo(-0.35 * s, 0.15 * s); pen.lineTo(-0.02 * s, 1.0 * s); pen.lineTo(0.3 * s, 0.1 * s); pen.close();
      pen.fill(inner); pen.ctx.restore();
      break;
    }
    case 'round': {
      cel(pen, q => q.ellipse(0, 0.42 * s, 0.58 * s, 0.58 * s), main, { ol, size: s * 0.6, top: s, bottom: -0.1 * s });
      pen.begin(); pen.ellipse(0, 0.42 * s, 0.3 * s, 0.3 * s); pen.fill(inner);
      break;
    }
    case 'long': {
      cel(pen, q => q.ellipse(0.08 * s, 0.95 * s, 0.34 * s, 0.98 * s, 0.12), main, { ol, size: s * 0.6, top: 1.9 * s, bottom: 0 });
      pen.ctx.save(); pen.begin(); pen.ellipse(0.08 * s, 0.95 * s, 0.34 * s, 0.98 * s, 0.12); pen.ctx.clip();
      pen.begin(); pen.ellipse(0.08 * s, 0.8 * s, 0.18 * s, 0.7 * s, 0.12); pen.fill(inner); pen.ctx.restore();
      break;
    }
    case 'horn': {
      const p = q => (q.begin(), q.moveTo(-0.3 * s, 0), q.bezier(-0.35 * s, 0.7 * s, 0.1 * s, 1.0 * s, 0.45 * s, 1.45 * s),
        q.bezier(0.2 * s, 0.9 * s, 0.35 * s, 0.5 * s, 0.3 * s, 0), q.close());
      cel(pen, p, o.color ?? '#f6e3b0', { ol, size: s * 0.5, top: 1.4 * s, bottom: 0, shade: 0.14 });
      pen.begin(); pen.moveTo(-0.15 * s, 0.45 * s); pen.lineTo(0.22 * s, 0.52 * s); pen.moveTo(-0.12 * s, 0.8 * s); pen.lineTo(0.2 * s, 0.86 * s);
      pen.stroke(alpha(o.color ?? '#f6e3b0', 0.9), s * 0.08);
      break;
    }
    case 'leaf': {
      const p = q => (q.begin(), q.moveTo(0, 0), q.bezier(-0.7 * s, 0.5 * s, -0.55 * s, 1.3 * s, 0.05 * s, 1.55 * s),
        q.bezier(0.65 * s, 1.1 * s, 0.55 * s, 0.4 * s, 0, 0), q.close());
      cel(pen, p, C.leaf ?? '#5cc96b', { ol, size: s * 0.6, top: 1.5 * s, bottom: 0 });
      pen.begin(); pen.moveTo(0, 0.1 * s); pen.quad(0.05 * s, 0.8 * s, 0.05 * s, 1.4 * s); pen.stroke(alpha('#ffffff', 0.35), s * 0.07);
      break;
    }
    case 'fin': {
      const p = q => (q.begin(), q.moveTo(-0.45 * s, 0), q.bezier(-0.4 * s, 0.8 * s, 0.1 * s, 1.2 * s, 0.5 * s, 1.1 * s),
        q.bezier(0.55 * s, 0.6 * s, 0.4 * s, 0.2 * s, 0.45 * s, 0), q.close());
      cel(pen, p, o.color ?? C.accent ?? main, { ol, size: s * 0.6, top: 1.1 * s, bottom: 0, shade: 0.12 });
      pen.begin(); pen.moveTo(-0.1 * s, 0.15 * s); pen.lineTo(0.1 * s, 0.9 * s); pen.moveTo(0.2 * s, 0.1 * s); pen.lineTo(0.3 * s, 0.85 * s);
      pen.stroke(alpha('#ffffff', 0.4), s * 0.07);
      break;
    }
    case 'tuft': {
      cel(pen, q => q.smooth([[-0.4 * s, 0], [-0.3 * s, 0.55 * s, 0.6], [0.05 * s, 0.9 * s, 0.6], [0.3 * s, 0.55 * s, 0.6], [0.42 * s, 0]]),
        main, { ol, size: s * 0.5, top: s, bottom: 0, shade: 0.1 });
      break;
    }
    default: break;
  }
}

// ───────────────────────── 四肢 ─────────────────────────

/** 短粗腿：枢轴在髋/肩，向下延伸 h；paw: 脚掌颜色 */
export function leg(pen, w, h, C, o = {}) {
  const ol = OL(o);
  const p = q => q.roundRect(-w / 2, -h, w, h + w * 0.3, w * 0.48);
  cel(pen, p, o.color ?? C.main, { ol, size: w, top: 0, bottom: -h, offset: 0.3, rim: false });
  if (o.paw !== false) {
    pen.ctx.save(); pen.begin(); p(pen); pen.ctx.clip();
    pen.begin(); pen.ellipse(0, -h + w * 0.25, w * 0.55, w * 0.38); pen.fill(o.pawColor ?? C.belly ?? lighten(C.main, 0.4)); pen.ctx.restore();
  }
}

/** 手臂/鳍：枢轴在肩 */
export function arm(pen, w, h, C, o = {}) {
  const ol = OL(o);
  const p = q => q.capsule(0, 0, o.dx ?? 0, -h, w);
  cel(pen, p, o.color ?? C.main, { ol, size: w, top: 0, bottom: -h, offset: 0.3, rim: false });
}

// ───────────────────────── 尾巴 ─────────────────────────

/** 尾巴：枢轴在尾根，向左（-x）延伸并上翘 */
export function tail(pen, s, type, C, o = {}) {
  const ol = OL(o), main = C.main, acc = C.accent ?? C.main;
  const drawOne = (rot = 0) => {
    pen.ctx.save();
    if (rot) { pen.ctx.translate(pen.X(0), pen.Y(0)); pen.ctx.rotate(rot); pen.ctx.translate(-pen.X(0), -pen.Y(0)); }
    switch (type) {
      case 'flame': {
        const p = q => (q.begin(), q.moveTo(0.1 * s, -0.25 * s), q.bezier(-0.5 * s, -0.3 * s, -1.25 * s, 0.1 * s, -1.35 * s, 0.7 * s),
          q.bezier(-1.4 * s, 1.1 * s, -1.05 * s, 1.4 * s, -0.95 * s, 1.75 * s, 0.6), q.bezier(-0.7 * s, 1.25 * s, -0.2 * s, 1.15 * s, 0.05 * s, 0.55 * s),
          q.bezier(0.2 * s, 0.2 * s, 0.3 * s, -0.05 * s, 0.1 * s, -0.25 * s), q.close());
        cel(pen, p, main, { ol, size: s, top: 1.7 * s, bottom: -0.3 * s, shade: 0.12, gradient: false });
        pen.ctx.save(); pen.begin(); p(pen); pen.ctx.clip();
        pen.begin(); pen.ellipse(-0.85 * s, 0.55 * s, 0.95 * s, 1.1 * s); pen.fill(pen.rg(-0.9 * s, 0.4 * s, s, [[0, acc], [0.55, acc], [1, alpha(acc, 0)]], s * 1.2));
        pen.begin(); pen.smooth([[0, -0.1 * s], [-0.45 * s, 0.2 * s], [-0.55 * s, 0.75 * s, 0.6], [-0.5 * s, 1.15 * s], [-0.2 * s, 0.6 * s]]);
        pen.fill(pen.rg(-0.4 * s, 0.5 * s, s, [[0, C.flameCore ?? '#ffe58a'], [1, alpha(C.flameCore ?? '#ffd23f', 0)]], s * 0.9));
        pen.ctx.restore();
        pen.begin(); p(pen); pen.stroke(outlineFor(acc), ol);
        break;
      }
      case 'foxy': {
        const p = q => (q.begin(), q.moveTo(0.15 * s, -0.3 * s), q.bezier(-0.6 * s, -0.5 * s, -1.7 * s, 0.1 * s, -2.0 * s, 1.25 * s),
          q.bezier(-1.55 * s, 0.55 * s, -0.6 * s, 0.65 * s, 0.25 * s, 0.4 * s), q.close());
        cel(pen, p, main, { ol, size: s, top: 1.3 * s, bottom: -0.4 * s, shade: 0.12 });
        pen.ctx.save(); pen.begin(); p(pen); pen.ctx.clip();
        pen.begin(); pen.ellipse(-1.85 * s, 1.15 * s, 0.7 * s, 0.8 * s); pen.fill(pen.rg(-1.85 * s, 1.15 * s, s, [[0, C.tip ?? lighten(acc, 0.5)], [0.45, C.tip ?? lighten(acc, 0.5)], [1, alpha(C.tip ?? acc, 0)]], s * 0.8));
        pen.ctx.restore();
        pen.begin(); p(pen); pen.stroke(outlineFor(main), ol);
        break;
      }
      case 'puff': {
        for (const [dx, dy, r] of [[-0.35, 0.25, 0.5], [-0.85, 0.55, 0.48], [-0.55, 0.95, 0.42]]) {
          cel(pen, q => q.circle(dx * s, dy * s, r * s), C.puff ?? '#fff2dc', { ol, size: s * 0.5, top: dy * s + r * s, bottom: dy * s - r * s, shade: 0.1 });
        }
        break;
      }
      case 'thin': {
        pen.begin(); pen.moveTo(0, 0); pen.bezier(-0.7 * s, -0.05 * s, -1.2 * s, 0.5 * s, -1.25 * s, 1.2 * s);
        pen.stroke(outlineFor(main), (o.wide ?? 0.22) * s + ol * 2);
        pen.begin(); pen.moveTo(0, 0); pen.bezier(-0.7 * s, -0.05 * s, -1.2 * s, 0.5 * s, -1.25 * s, 1.2 * s);
        pen.stroke(main, (o.wide ?? 0.22) * s);
        pen.begin(); pen.circle(-1.25 * s, 1.25 * s, (o.tuft ?? 0.3) * s); pen.fill(C.tip ?? acc); pen.stroke(outlineFor(C.tip ?? acc), ol);
        break;
      }
      case 'bolt': {
        const p = q => q.poly([[0.15 * s, -0.2 * s], [-0.55 * s, 0.1 * s], [-0.3 * s, 0.45 * s], [-1.1 * s, 0.75 * s], [-0.8 * s, 1.05 * s], [-1.6 * s, 1.55 * s], [-1.2 * s, 1.0 * s], [-1.5 * s, 0.75 * s], [-0.75 * s, 0.4 * s], [-1.0 * s, 0.1 * s], [0.2 * s, -0.45 * s]]);
        cel(pen, p, o.color ?? '#ffe066', { ol, size: s, top: 1.5 * s, bottom: -0.4 * s, shade: 0.08, gradient: false });
        break;
      }
      case 'fin': {
        const p = q => (q.begin(), q.moveTo(0.1 * s, 0), q.bezier(-0.6 * s, 0.3 * s, -1.1 * s, 1.0 * s, -1.55 * s, 1.35 * s),
          q.bezier(-1.35 * s, 0.8 * s, -1.4 * s, 0.3 * s, -1.6 * s, 0.05 * s), q.bezier(-1.1 * s, 0.0 * s, -0.5 * s, -0.3 * s, 0.1 * s, -0.3 * s), q.close());
        cel(pen, p, o.color ?? acc, { ol, size: s, top: 1.4 * s, bottom: -0.3 * s, shade: 0.12 });
        pen.begin(); pen.moveTo(-0.2 * s, 0); pen.lineTo(-1.25 * s, 1.05 * s); pen.moveTo(-0.3 * s, -0.1 * s); pen.lineTo(-1.35 * s, 0.45 * s);
        pen.stroke(alpha('#ffffff', 0.35), s * 0.07);
        break;
      }
      case 'crystal': {
        const p = q => q.poly([[0.1 * s, -0.3 * s], [-0.7 * s, -0.1 * s], [-1.4 * s, 0.55 * s], [-1.1 * s, 1.35 * s], [-0.55 * s, 0.9 * s], [0.2 * s, 0.45 * s]]);
        cel(pen, p, o.color ?? '#a8e8ff', { ol, size: s, top: 1.3 * s, bottom: -0.3 * s, shade: 0.1 });
        pen.begin(); pen.moveTo(-0.6 * s, -0.05 * s); pen.lineTo(-1.05 * s, 1.2 * s); pen.moveTo(-0.6 * s, -0.05 * s); pen.lineTo(-1.25 * s, 0.6 * s);
        pen.stroke(alpha('#ffffff', 0.5), s * 0.07);
        break;
      }
      default: break;
    }
    pen.ctx.restore();
  };
  if (o.fan) { for (const r of o.fan) drawOne(r); } else drawOne(0);
}

// ───────────────────────── 翅膀 ─────────────────────────

/** 翅膀：枢轴在肩，side=+1 近侧（向右上展开）/ -1 远侧 */
export function wing(pen, s, type, C, o = {}) {
  const ol = OL(o), d = o.side ?? 1;
  pen.ctx.save();
  pen.ctx.translate(pen.X(0), pen.Y(0)); pen.ctx.scale(d, 1); pen.ctx.translate(-pen.X(0), -pen.Y(0));
  if (type === 'feather') {
    const p = q => (q.begin(), q.moveTo(0, 0.2 * s), q.bezier(0.5 * s, 1.0 * s, 1.3 * s, 1.1 * s, 1.7 * s, 0.6 * s),
      q.bezier(1.35 * s, 0.6 * s, 1.2 * s, 0.45 * s, 1.05 * s, 0.25 * s), q.bezier(0.9 * s, 0.35 * s, 0.7 * s, 0.2 * s, 0.55 * s, 0.02 * s),
      q.bezier(0.4 * s, 0.1 * s, 0.2 * s, -0.05 * s, 0, -0.2 * s), q.close());
    cel(pen, p, o.color ?? C.wing ?? C.main, { ol, size: s, top: 1.1 * s, bottom: -0.2 * s, shade: 0.14 });
  } else { // membrane（龙/蝙蝠）
    const p = q => (q.begin(), q.moveTo(0, 0.2 * s), q.bezier(0.5 * s, 1.2 * s, 1.4 * s, 1.3 * s, 1.9 * s, 0.75 * s),
      q.lineTo(1.35 * s, 0.3 * s), q.lineTo(1.55 * s, -0.15 * s), q.lineTo(0.9 * s, 0.0 * s), q.lineTo(0.85 * s, -0.4 * s), q.lineTo(0.3 * s, -0.1 * s), q.close());
    cel(pen, p, o.color ?? C.wing ?? C.accent ?? C.main, { ol, size: s, top: 1.2 * s, bottom: -0.4 * s, shade: 0.12 });
    pen.begin(); pen.moveTo(0, 0.2 * s); pen.lineTo(1.9 * s, 0.75 * s); pen.moveTo(0.05 * s, 0.15 * s); pen.lineTo(1.55 * s, -0.15 * s); pen.moveTo(0.05 * s, 0.1 * s); pen.lineTo(0.85 * s, -0.4 * s);
    pen.stroke(alpha('#ffffff', 0.3), s * 0.07);
  }
  pen.ctx.restore();
}

// ───────────────────────── 元素纹样 / 配饰 ─────────────────────────

/** 小纹样（额纹/身体印记） */
export function motif(pen, x, y, s, kind, color, o = {}) {
  const c = pen.ctx; c.save(); c.translate(pen.X(x), pen.Y(y)); c.scale(pen.s, -pen.s);
  if (o.rot) c.rotate(o.rot);
  c.fillStyle = color; c.strokeStyle = o.olColor ?? 'rgba(58,29,21,0.0)';
  switch (kind) {
    case 'flame':
      c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(-s * 0.9, -s * 0.2, -s * 0.7, s * 0.5, 0, s); c.bezierCurveTo(s * 0.15, s * 0.5, s * 0.55, s * 0.6, s * 0.5, s * 0.1);
      c.bezierCurveTo(s * 0.8, -s * 0.1, s * 0.5, -s * 0.6, 0, -s); c.fill(); break;
    case 'spark':
      c.beginPath(); c.moveTo(s * 0.35, -s); c.lineTo(-s * 0.5, s * 0.15); c.lineTo(-s * 0.05, s * 0.2); c.lineTo(-s * 0.35, s); c.lineTo(s * 0.5, -s * 0.15); c.lineTo(s * 0.05, -s * 0.2); c.closePath(); c.fill(); break;
    case 'leaf':
      c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s, s * 0.4, -s * 0.8, -s * 0.8, 0, -s); c.bezierCurveTo(s * 0.8, -s * 0.8, s, s * 0.4, 0, s); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = s * 0.12; c.beginPath(); c.moveTo(0, s * 0.8); c.lineTo(0, -s * 0.8); c.stroke(); break;
    case 'droplet':
      c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s * 0.9, 0, -s * 0.8, -s, 0, -s); c.bezierCurveTo(s * 0.8, -s, s * 0.9, 0, 0, s); c.fill(); break;
    case 'snow':
      c.strokeStyle = color; c.lineWidth = s * 0.22; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s); c.stroke(); c.rotate(Math.PI / 3); } break;
    case 'bubble':
      c.beginPath(); c.arc(0, 0, s * 0.8, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.arc(-s * 0.25, -s * 0.25, s * 0.22, 0, Math.PI * 2); c.fill(); break;
    case 'star': {
      c.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.45 : s, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      c.closePath(); c.fill(); break;
    }
    case 'rock':
      c.beginPath(); c.moveTo(-s, -s * 0.3); c.lineTo(-s * 0.5, -s * 0.9); c.lineTo(s * 0.6, -s * 0.8); c.lineTo(s, s * 0.2); c.lineTo(s * 0.3, s * 0.9); c.lineTo(-s * 0.7, s * 0.7); c.closePath(); c.fill(); break;
    case 'moon':
      c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(s * 0.45, -s * 0.15, s * 0.85, 0, Math.PI * 2); c.fill(); break;
    default: break;
  }
  c.restore();
}

/** 光环 / 头冠（三阶） */
export function halo(pen, y, s, color = '#f2c864', o = {}) {
  pen.ctx.save();
  pen.begin(); pen.ellipse(0, y, s, s * 0.28); pen.stroke(alpha(color, 0.9), s * 0.16);
  pen.shadowColor = color; pen.shadowBlur = pen.U(s * 0.5);
  pen.begin(); pen.ellipse(0, y, s, s * 0.28); pen.stroke('#fff6cc', s * 0.08);
  pen.ctx.restore();
}
export function crown(pen, y, s, color = '#f2c864', o = {}) {
  const ol = OL(o);
  const p = q => (q.begin(), q.moveTo(-s, y), q.lineTo(-s, y + s * 0.9), q.lineTo(-s * 0.5, y + s * 0.5), q.lineTo(0, y + s * 1.1), q.lineTo(s * 0.5, y + s * 0.5), q.lineTo(s, y + s * 0.9), q.lineTo(s, y), q.close());
  cel(pen, p, color, { ol, size: s, top: y + s, bottom: y, shade: 0.12 });
  pen.begin(); pen.circle(0, y + s * 0.3, s * 0.17); pen.fill(o.gem ?? '#ff6b81');
}

/** 三阶气场：背后光环 + 漂浮光点 */
export function aura(pen, s, color, o = {}) {
  const t = o.phase ?? 0;
  pen.ctx.save();
  pen.shadowColor = color; pen.shadowBlur = pen.U(s * 0.25);
  pen.begin(); pen.ellipse(0, s * 0.9, s * 1.15, s * 1.15); pen.fill(pen.rg(0, s * 0.9, s * 1.15, [[0, alpha(color, 0)], [0.55, alpha(color, 0.06)], [0.8, alpha(color, 0.28)], [1, alpha(color, 0)]], s * 1.15));
  pen.begin(); pen.ellipse(0, s * 0.9, s * 1.02, s * 1.02); pen.stroke(alpha(lighten(color, 0.4), 0.55), s * 0.05);
  pen.shadowBlur = pen.U(s * 0.12);
  for (let i = 0; i < 6; i++) {
    const a = t + i * Math.PI / 3, r = s * 1.25;
    pen.begin(); pen.circle(Math.cos(a) * r, s * 0.9 + Math.sin(a) * r, s * (0.06 + 0.03 * Math.sin(t * 3 + i))); pen.fill(lighten(color, 0.6));
  }
  pen.ctx.restore();
}

/** 背部纹样：条纹 / 斑点 / 鳞片（在身体裁剪内调用） */
export function pattern(pen, kind, w, h, color, seed = 1) {
  const c = pen.ctx;
  switch (kind) {
    case 'stripes':
      for (let i = -1; i <= 1; i++) { pen.begin(); pen.moveTo(i * w * 0.28 - w * 0.05, h * 0.5); pen.quad(i * w * 0.28 + w * 0.08, h * 0.1, i * w * 0.28, -h * 0.3); pen.stroke(color, w * 0.07); }
      break;
    case 'spots':
      for (const [dx, dy, r] of [[-0.22, 0.2, 0.1], [0.15, 0.32, 0.07], [0.3, -0.05, 0.09], [-0.1, -0.15, 0.06]]) { pen.begin(); pen.ellipse(dx * w, dy * h, r * w, r * w * 0.8); pen.fill(color); }
      break;
    case 'scales':
      c.strokeStyle = color; c.lineWidth = pen.U(w * 0.025);
      for (let r = -1; r <= 1; r++) for (let i = -2; i <= 2; i++) {
        pen.begin(); pen.arc(i * w * 0.22 + (r % 2 ? w * 0.11 : 0), r * h * 0.25, w * 0.12, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
      }
      break;
    default: break;
  }
}

export { groundShadow };
