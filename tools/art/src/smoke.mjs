import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
const W = 640, H = 360;
const c = createCanvas(W, H), g = c.getContext('2d');
// 1) gradients
const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#BFE9FF'); sky.addColorStop(1, '#FBF3E4');
g.fillStyle = sky; g.fillRect(0, 0, W, H);
// 2) blur filter + shadow
let blurOK = true;
try { g.filter = 'blur(10px)'; } catch (e) { blurOK = false; }
g.fillStyle = 'rgba(255,170,80,0.9)'; g.beginPath(); g.arc(160, 150, 60, 0, Math.PI * 2); g.fill();
g.filter = 'none';
// 3) blob path + outline + cel shade
g.beginPath();
g.moveTo(300, 220); g.bezierCurveTo(260, 140, 340, 80, 420, 110); g.bezierCurveTo(520, 140, 500, 250, 400, 250); g.closePath();
g.fillStyle = '#FF9A56'; g.fill(); g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#4A2F23'; g.stroke();
// 4) fonts
const fonts = ['Arial Rounded MT Bold', 'Arial Rounded Bold', 'Arial Black', 'Chalkboard SE', 'Arial Unicode MS', 'PingFang SC', 'Hiragino Sans GB', 'SF Pro Rounded', 'Helvetica'];
const found = fonts.map(f => `${f}=${GlobalFonts.has(f) ? 'Y' : 'n'}`).join(' ');
g.font = '48px "Arial Rounded MT Bold", "Arial Rounded Bold", "Arial Black"'; g.textBaseline = 'middle';
g.lineWidth = 8; g.strokeStyle = '#4A2F23'; g.strokeText('1234 KM×', 290, 300); g.fillStyle = '#FFD23F'; g.fillText('1234 KM×', 290, 300);
g.font = '22px "Arial Unicode MS", "PingFang SC", "Hiragino Sans GB"'; g.fillStyle = '#4A2F23'; g.fillText('清透治愈系 火星獭', 290, 340);
// 5) save
const buf = await c.encode('png');
writeFileSync(new URL('../.smoke.png', import.meta.url), buf);
console.log('blur filter:', blurOK, '|', found);
