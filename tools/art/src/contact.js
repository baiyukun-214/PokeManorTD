// 把一组已生成 PNG 拼成样图：node src/contact.js out.png cols cellPx key1 key2 ...
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [out, colsS, cellS, ...keys] = process.argv.slice(2);
const cols = +colsS, cell = +cellS, rows = Math.ceil(keys.length / cols);
const c = createCanvas(cols * cell, rows * cell + 24), g = c.getContext('2d');
g.fillStyle = '#efe3cf'; g.fillRect(0, 0, c.width, c.height);
for (let i = 0; i < keys.length; i++) {
  const img = await loadImage(join('../../assets/resources', keys[i] + '.png'));
  const s = Math.min((cell - 8) / img.width, (cell - 8) / img.height);
  const w = img.width * s, h = img.height * s, x = (i % cols) * cell + (cell - w) / 2, y = Math.floor(i / cols) * cell + 24 + (cell - h) / 2;
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect((i % cols) * cell + 3, Math.floor(i / cols) * cell + 24 + 3, cell - 6, cell - 6);
  g.drawImage(img, x, y, w, h);
  g.fillStyle = '#4a2f23'; g.font = '11px Helvetica'; g.textAlign = 'center'; g.fillText(keys[i].split('/').pop(), (i % cols) * cell + cell / 2, Math.floor(i / cols) * cell + 24 + cell - 4);
}
writeFileSync(out, c.encodeSync('png')); console.log('ok', out, c.width + 'x' + c.height);
