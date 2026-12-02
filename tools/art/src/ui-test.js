// UI 工具包样品页
import { createCanvas } from '@napi-rs/canvas';
import { panel, button, bar, bagCell, footprint, capsule, talentFrame, pill } from './kit/ui.js';
import { iconCanvas, typeBadge } from './kit/icons.js';
import { saveCanvas } from './creatures/static.js';
import { ELEMENT } from './kit/color.js';

const W = 1400, H = 1000;
const sheet = createCanvas(W, H); const g = sheet.getContext('2d');
g.fillStyle = '#efe3cf'; g.fillRect(0, 0, W, H);
const put = (c, x, y, s = 0.5) => { g.drawImage(c, x, y, c.width * s, c.height * s); };

put(panel(600, 800, { kind: 'wood', inset: 48, ornaments: true }), 20, 20, 0.42);
put(panel(600, 800, { kind: 'jade', inset: 48 }), 290, 20, 0.42);
put(panel(600, 800, { kind: 'dark', inset: 48 }), 560, 20, 0.42);
put(panel(750, 900, { inset: 40, cornerMode: 'bottom-square', r: 40, inner: false }), 830, 20, 0.42);
put(talentFrame(210, 300, 'common', false), 20, 380); put(talentFrame(210, 300, 'rare', true), 240, 380); put(talentFrame(210, 300, 'legend', false), 460, 380);
put(button(300, 96, { kind: 'primary' }), 20, 700); put(button(300, 96, { kind: 'primary', state: 'p' }), 330, 700); put(button(300, 96, { kind: 'primary', state: 'd' }), 640, 700);
put(button(300, 96, { kind: 'secondary' }), 20, 760); put(button(360, 96, { kind: 'ad' }), 330, 760); put(button(80, 80, { kind: 'icon' }), 700, 760); put(button(160, 72, { kind: 'buy' }), 800, 760);
put(bar(400, 24, false), 20, 870); put(bar(400, 24, true), 20, 900); put(bar(600, 36, false), 440, 870); put(bar(600, 36, true), 440, 880);
for (const [i, s] of ['normal', 'locked', 'highlight', 'selected'].entries()) put(bagCell(80, s), 1080 + i * 80, 20);
put(footprint(80, true), 1080, 110); put(footprint(80, false), 1160, 110);
put(capsule(180, 56, { iconSlot: 56 }), 1080, 200); put(capsule(120, 44, { state: 'ok' }), 1080, 260); put(capsule(120, 44, { state: 'deny' }), 1210, 260);
put(pill(160, 72, false), 1080, 320); put(pill(160, 72, true), 1080, 400);
const icons = ['icon_settings', 'icon_speed', 'icon_refresh', 'icon_close', 'icon_back', 'icon_ad_video', 'icon_pause', 'icon_bag', 'icon_home', 'icon_gold', 'icon_berries', 'icon_stone', 'icon_ball_normal', 'icon_ball_great', 'icon_ball_ultra', 'icon_capture', 'icon_evolve_arrow', 'icon_info', 'icon_speedup', 'icon_affinity', 'icon_assign', 'tag_lock'];
icons.forEach((n, i) => put(iconCanvas(n, 64), 20 + (i % 11) * 100, 840 + Math.floor(i / 11) * 70, 0.5));
g.fillStyle = '#fff'; g.fillRect(700, 910, 680, 80);
Object.keys(ELEMENT).forEach((t, i) => put(typeBadge(48, t), 710 + i * 54, 920, 0.5));
await saveCanvas(sheet, new URL('../.out/ui_sheet.png', import.meta.url).pathname);
console.log('ok');
