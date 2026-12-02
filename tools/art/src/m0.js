// M0 画风样品：训练家 + 火系进化链三阶
import { createCanvas } from '@napi-rs/canvas';
import { renderRecipe, saveCanvas } from './creatures/static.js';

const FIRE_T1 = {
  plan: 'quadruped', bodyW: 50, bodyH: 44, bodyY: 28, headR: 32, neckX: 0.2, neckY: 0.4, legW: 10,
  palette: { main: '#ff9f5a', accent: '#ff6a3d', belly: '#fff0d6', inner: '#ffc9a8', iris: '#ffb347' },
  ear: { type: 'round', s: 13 }, tail: { type: 'flame', s: 20 }, mark: { kind: 'flame', color: '#ffd23f' },
};
const FIRE_T2 = {
  plan: 'quadruped', bodyW: 64, bodyH: 48, bodyY: 34, headR: 30, neckX: 0.24, legW: 10,
  palette: { main: '#f07a3a', accent: '#ff4d2e', belly: '#ffe6c8', inner: '#ffb59a', iris: '#ff9a3d' },
  ear: { type: 'pointy', s: 17 }, tail: { type: 'flame', s: 28 }, ruff: '#ffe4c4', mark: { kind: 'flame', color: '#ffd23f' },
  bodyPattern: 'stripes', patternColor: 'rgba(170,55,20,0.4)',
};
const FIRE_T3 = {
  plan: 'quadruped', bodyW: 80, bodyH: 60, bodyY: 42, headR: 34, neckX: 0.2, legW: 13,
  palette: { main: '#e8552a', accent: '#ffcf3f', belly: '#ffe9b8', inner: '#ffb59a', iris: '#ffd23f', wing: '#ffb347' },
  ear: { type: 'horn', s: 18, color: '#f6e3b0' }, tail: { type: 'flame', s: 36 }, ruff: '#ffd98a', mark: { kind: 'flame', color: '#ffd23f' },
  bodyPattern: 'scales', patternColor: 'rgba(255,225,130,0.5)', extras: ['wings', 'aura'], wingS: 44, wingColor: '#ffb347', auraColor: '#ff7a3d',
};
const TRAINER = {
  plan: 'biped', headR: 25, hipY: 36, torsoW: 36, torsoH: 36,
  palette: { top: '#8fbf9a', inner: '#f5ead0', bottom: '#5b4a3f', boots: '#8a5a3a', skin: '#ffd9b8', hair: '#4f3324', cape: '#7fae8a', trim: '#8a5a3a', buckle: '#d9a96b', iris: '#6b8f5a' },
  hair: { style: 'short', bun: true, tie: '#f2c864' }, hat: { type: 'none' }, collar: '#f1e6cf',
  item: { type: 'staff', color: '#8a5a3a', topper: 'sprout', len: 100 }, blush: true,
};

const list = [['fire_t1', FIRE_T1], ['fire_t2', FIRE_T2], ['fire_t3', FIRE_T3], ['trainer', TRAINER]];
const W = 320, H = 320;
const sheet = createCanvas(W * list.length, H);
const g = sheet.getContext('2d');
g.fillStyle = '#fbf3e4'; g.fillRect(0, 0, sheet.width, H);
for (let i = 0; i < list.length; i++) {
  const c = renderRecipe(list[i][1], W, H, { pad: 0.06 });
  g.drawImage(c, i * W, 0);
}
await saveCanvas(sheet, new URL('../.out/m0_sheet.png', import.meta.url).pathname);
// 72px 图标实尺寸（2× = 144）
const small = createCanvas(144 * 3, 144);
const gs = small.getContext('2d'); gs.fillStyle = '#fbf3e4'; gs.fillRect(0, 0, small.width, 144);
gs.fillStyle = '#d9a96b'; for (let i = 0; i < 3; i++) gs.fillRect(i * 144 + 1, 1, 142, 142);
for (let i = 0; i < 3; i++) gs.drawImage(renderRecipe(list[i][1], 144, 144), i * 144, 0);
await saveCanvas(small, new URL('../.out/m0_icons.png', import.meta.url).pathname);
console.log('ok');
