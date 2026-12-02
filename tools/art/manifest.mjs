import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const MANIFEST = join(ROOT, 'docs', 'art_manifest.csv');

/** CSV 的 variants 列包含带引号的逗号，不能直接按行 split(',')。 */
export function loadManifest(file = MANIFEST) {
  const rows = [];
  let record = [], field = '', quoted = false;
  const text = readFileSync(file, 'utf8');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { record.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      record.push(field);
      if (record.some(value => value !== '')) rows.push(record);
      record = []; field = '';
    } else field += char;
  }
  if (quoted) throw new Error(`CSV 引号未闭合: ${file}`);
  if (field || record.length) { record.push(field); rows.push(record); }
  const columns = rows.shift();
  if (!columns?.includes('key') || !columns.includes('export_w')) throw new Error(`无效美术清单: ${file}`);
  return rows.map(row => Object.fromEntries(columns.map((column, i) => [column, row[i] ?? ''])));
}
