// 色彩工具：全部以 '#rrggbb' 字符串为主，返回 rgb()/rgba() 字符串供 Canvas 使用。
const WARM_DARK = '#3a1d15'; // 暖黑，替代纯黑做阴影/描边基色
const OUTLINE_BASE = '#4a2f23'; // 需求书 §3.2 描边基准色

export function hex2rgb(h) {
  if (typeof h !== 'string') return [154, 167, 181]; // 未定义颜色回退灰，避免整批生成崩溃
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgb2hex(r, g, b) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function css(r, g, b, a = 1) {
  return a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${+a.toFixed(3)})`;
}
export function mix(c1, c2, t) {
  const a = hex2rgb(c1), b = hex2rgb(c2);
  return rgb2hex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}
export const lighten = (c, t) => mix(c, '#ffffff', t);
export const darken = (c, t) => mix(c, WARM_DARK, t);
/** 赛璐璐暗面：向暖色偏移，避免"脏灰" */
export const shade = (c, t = 0.22) => mix(mix(c, '#c0502a', 0.12), WARM_DARK, t);
export function alpha(c, a) {
  const [r, g, b] = hex2rgb(c);
  return css(r, g, b, a);
}
/** 饱和度/明度微调（HSL） */
export function adjust(c, { s = 0, l = 0 } = {}) {
  let [r, g, b] = hex2rgb(c).map(v => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s0, l0 = (max + min) / 2;
  if (max === min) { h = s0 = 0; }
  else {
    const d = max - min;
    s0 = l0 > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4;
    }
    h /= 6;
  }
  s0 = Math.max(0, Math.min(1, s0 + s));
  l0 = Math.max(0, Math.min(1, l0 + l));
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  if (s0 === 0) { r = g = b = l0; }
  else {
    const q = l0 < 0.5 ? l0 * (1 + s0) : l0 + s0 - l0 * s0, p = 2 * l0 - q;
    r = hue2rgb(p, q, h + 1 / 3); g = hue2rgb(p, q, h); b = hue2rgb(p, q, h - 1 / 3);
  }
  return rgb2hex(r * 255, g * 255, b * 255);
}
/** 描边色：以暖深棕为基准，略向固有色偏色（§3.2） */
export const outlineFor = (fill, t = 0.22) => mix(OUTLINE_BASE, darken(fill, 0.6), t);

// ───────── 项目色板（ART_BRIEF §3.3） ─────────
export const UI = {
  cream: '#fbf3e4', woodD: '#6b4226', woodM: '#a9713f', woodL: '#d9a96b', woodXL: '#efd3a4',
  jade: '#7fd1b9', jadeD: '#3fa88c', jadeL: '#c5f0e3', gold: '#f2c864', goldD: '#c9962e', goldL: '#fff0b8',
  ink: '#4a2f23', red: '#e5533d', white: '#ffffff', paper: '#fffaf0',
};
export const ELEMENT = {
  fire: '#ff7a3d', water: '#4fb8ff', grass: '#5cc96b', electric: '#ffd23f', poison: '#b564d6', ice: '#a8e8ff',
  steel: '#9aa7b5', flying: '#b9c7ff', rock: '#c9a66b', ground: '#d9a066', dragon: '#8a6bff', dark: '#6b5b7b',
  fairy: '#ffa8d8', bug: '#a8d24a', fighting: '#e85d5d', psychic: '#ff6bb5', ghost: '#7e6bb8', normal: '#c8c8b8',
};
export const ELEMENT_LABEL = {
  fire: '火', water: '水', grass: '草', electric: '电', poison: '毒', ice: '冰', steel: '钢', flying: '飞行',
  rock: '岩石', ground: '地面', dragon: '龙', dark: '恶', fairy: '妖精', bug: '虫', fighting: '格斗',
  psychic: '超能', ghost: '幽灵', normal: '一般',
};
