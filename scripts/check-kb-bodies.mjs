import fs from 'fs';
import path from 'path';

const dir = process.argv[2] || 'F:/metrika/src/renderer/kb/en';
const files = ['startRoles.ts', 'procedures.ts', 'warehouseOps.ts', 'adminFaq.ts'];
for (const f of files) {
  const t = fs.readFileSync(path.join(dir, f), 'utf8');
  const re = /body: `([\s\S]*?)`,/g;
  let m;
  let c = 0;
  let fail = 0;
  while ((m = re.exec(t))) {
    c++;
    const b = m[1];
    const h = (b.match(/^## /gm) || []).length;
    if (h < 4 || b.length < 1200) {
      fail++;
      console.log(f, c, 'h', h, 'len', b.length);
    }
  }
  console.log(f, 'articles', c, 'fails', fail);
}