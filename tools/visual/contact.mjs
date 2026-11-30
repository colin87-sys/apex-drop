// npm run contact -- --id T-alpine [--gfx next] [--tier high] [--out dir]
// Temporal contact sheet: stages the temporal shot at 9 evenly spaced track positions between
// `from` and `to` (game time advancing 0.5 s per frame, chase camera), and tiles them 3 x 3 so
// a critic can spot popping, shimmer, shadow crawl and LOD swaps between neighbouring frames.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { arg, captureShot, launch, openGame, PLAN_DIR, startServer } from './lib/harness.mjs';

const shots = JSON.parse(readFileSync(path.join(PLAN_DIR, 'shots.json'), 'utf8'));
const id = arg('id', 'T-alpine');
const spec = shots.temporal.find((t) => t.id === id);
if (!spec) throw new Error(`unknown temporal shot ${id}`);
const gfx = arg('gfx', 'next');
const tier = arg('tier', 'high');
const out = path.resolve(arg('out', `/tmp/apex-contact/${id}`));
mkdirSync(out, { recursive: true });

const { server, url } = await startServer();
const browser = await launch();
const files = [];
try {
  const g = await openGame(browser, { url, gfx, tier });
  for (let k = 0; k < spec.frames; k++) {
    const s = spec.from + ((spec.to - spec.from) * k) / (spec.frames - 1);
    const f = path.join(out, `f${k}.png`);
    await captureShot(g.page, id, f, { s, rider: { s, u: 0, h: spec.vehicle === 'wing' ? 8 : 0 }, camera: 'chase-default', riders: spec.riders });
    files.push(f);
  }
} finally {
  await browser.close();
  await server.close();
}
execFileSync('python3', ['-c', `
import sys
from PIL import Image
fs = sys.argv[2:]
ims = [Image.open(f).convert('RGB').resize((557, 314)) for f in fs]
sheet = Image.new('RGB', (557*3+8, 314*3+8), (20,20,20))
for i, im in enumerate(ims):
    sheet.paste(im, ((i%3)*(557+4), (i//3)*(314+4)))
sheet.save(sys.argv[1])
`, path.join(out, 'contact.png'), ...files]);
writeFileSync(path.join(out, 'contact.json'), JSON.stringify({ id, files }, null, 2));
console.log(`contact sheet: ${path.join(out, 'contact.png')}`);
