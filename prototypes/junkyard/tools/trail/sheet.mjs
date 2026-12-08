// TRAIL contact sheet: every <name>_before.png / <name>_after.png pair of a folder side by side (before left, after right), named, in one PNG per --per pairs.
//   node tools/trail/sheet.mjs <dir> [--per 8] [--w 560] [--prefix sheet]    ->  <dir>/sheet-1.png ...
import fs from 'node:fs';
import { createRequire } from 'node:module';
const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const dir = args[0], per = +arg('--per', 8), w = +arg('--w', 560), prefix = arg('--prefix', 'sheet');
const names = fs.readdirSync(dir).filter((f) => f.endsWith('_before.png')).map((f) => f.replace('_before.png', '')).filter((n) => fs.existsSync(`${dir}/${n}_after.png`)).sort();
const require = createRequire(new URL('../x.mjs', import.meta.url)); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--no-sandbox'] });
const b64 = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
for (let i = 0, n = 1; i < names.length; i += per, n++) {
  const chunk = names.slice(i, i + per);
  const html = `<body style="margin:0;background:#111;color:#fff;font:14px sans-serif"><div style="display:grid;grid-template-columns:repeat(2,${w}px);gap:6px;padding:6px">${chunk.map((q) => `<div><div style="padding:2px 4px">${q}: before (trail=0)</div><img width="${w}" src="${b64(`${dir}/${q}_before.png`)}"></div><div><div style="padding:2px 4px">${q}: after</div><img width="${w}" src="${b64(`${dir}/${q}_after.png`)}"></div>`).join('')}</div></body>`;
  const p = await b.newPage({ viewport: { width: w * 2 + 18, height: 400 } }); await p.setContent(html); await p.waitForTimeout(300);
  await p.screenshot({ path: `${dir}/${prefix}-${n}.png`, fullPage: true }); await p.close();
  console.log('wrote', `${dir}/${prefix}-${n}.png`, chunk.length, 'pairs');
}
await b.close();
