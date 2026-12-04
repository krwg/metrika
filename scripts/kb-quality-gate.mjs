import fs from 'fs';
import path from 'path';

const MIN_CHARS = 1400;
const MIN_HEADS = 4;
const files = [
  'src/renderer/kb/ru/startRoles.ts',
  'src/renderer/kb/ru/procedures.ts',
  'src/renderer/kb/ru/warehouseOps.ts',
  'src/renderer/kb/ru/adminFaq.ts',
];

let total = 0;
const short = [];
for (const rel of files) {
  const full = path.join('F:/metrika', rel);
  if (!fs.existsSync(full)) {
    console.log('MISSING', rel);
    continue;
  }
  const s = fs.readFileSync(full, 'utf8');
  const re = /id: '([^']+)'[\s\S]*?body: `([\s\S]*?)`/g;
  let m;
  while ((m = re.exec(s))) {
    total++;
    const body = m[2];
    const heads = (body.match(/^## /gm) || []).length;
    if (body.length < MIN_CHARS || heads < MIN_HEADS) {
      short.push({ id: m[1], chars: body.length, heads, file: rel });
    }
  }
}
console.log(JSON.stringify({ total, shortCount: short.length, short }, null, 2));
process.exit(short.length ? 1 : 0);
