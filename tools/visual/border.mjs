// node tools/visual/border.mjs [--borders 1,2,3,4] [--from -66] [--to 14] [--step 2.5]
//                             [--gfx next] [--tier high] [--out dir]
// Biome hand-off stepper (WS11). For each biome border (one biome length apart; 4 = the sunset -> alpine
// wrap) stages the transition shot, then walks the local rider from border+from to
// border+to in `step` metre increments, re-snapping the chase camera and rendering one frame per
// step. Writes every frame, a filmstrip sheet per border and border.json with the per-step image
// change (mean absolute RGB difference of a 96 x 54 downsample, whole frame and the upper "far"
// half). Camera motion gives a steady baseline; a pop shows as a spike over its neighbours.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { arg, launch, openGame, PLAN_DIR, startServer } from './lib/harness.mjs';
import { TRACK } from '../../src/sim/constants.js';

function median(a) {
  const b = a.slice().sort((x, y) => x - y);
  return b.length ? b[Math.floor(b.length / 2)] : 0;
}

const DIFF_PY = `
import sys, json
import numpy as np
from PIL import Image
out = sys.argv[1]
fs = sys.argv[2:]
ims = [Image.open(f).convert('RGB') for f in fs]
small = [np.asarray(im.resize((96, 54), Image.BILINEAR), dtype=np.float32) for im in ims]
allv = [0.0]
far = [0.0]
for i in range(1, len(small)):
    d = np.abs(small[i] - small[i - 1])
    allv.append(float(d.mean()))
    far.append(float(d[:27].mean()))
cols = 6
tw, th = 418, 235
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (tw + 4), rows * (th + 4)), (20, 20, 20))
for i, im in enumerate(ims):
    sheet.paste(im.resize((tw, th)), ((i % cols) * (tw + 4), (i // cols) * (th + 4)))
sheet.save(out)
print(json.dumps({'all': allv, 'far': far}))
`;

const BIOME_LEN = TRACK.biomeLength;
const shots = JSON.parse(readFileSync(path.join(PLAN_DIR, 'shots.json'), 'utf8'));
const borders = String(arg('borders', '1,2,3,4')).split(',').map(Number);
const from = Number(arg('from', -66));
const to = Number(arg('to', 14));
const step = Number(arg('step', 2.5));
const gfx = arg('gfx', 'next');
const tier = arg('tier', 'high');
const out = path.resolve(arg('out', `/tmp/apex-border/${gfx}-${tier}`));
mkdirSync(out, { recursive: true });

const { server, url } = await startServer();
const browser = await launch();
const report = { gfx, tier, from, to, step, borders: {} };
try {
  const g = await openGame(browser, { url, gfx, tier });
  for (const k of borders) {
    const spec = shots.transitions[(k - 1) % shots.transitions.length];
    const border = k * BIOME_LEN;
    const dir = path.join(out, spec.id);
    mkdirSync(dir, { recursive: true });
    const s0 = border + from;
    await g.page.evaluate(([id, s]) => window.__apexDrop.shot(id, { s }), [spec.id, s0]);
    const files = [];
    const meta = [];
    let i = 0;
    for (let s = s0; s <= border + to + 1e-6; s += step, i++) {
      const m = await g.page.evaluate(async (s) => {
        const d = window.__apexDrop;
        const game = d.game;
        game.s = s;
        game.time += 1 / 30;
        game.course.update(s);
        d.snapCamera();
        const gfx = d.gfx;
        const info = game.getBiomeInfo();
        gfx.updateLighting(gfx.camera.position, info, d.rider.root.position);
        if (gfx.whenReady) await gfx.whenReady();
        gfx.updateLighting(gfx.camera.position, info, d.rider.root.position);
        gfx.render();
        const tr = gfx.transition || null;
        return { s, biome: info.biome.id, next: info.nextBiome.id, blend: info.blend, tr: tr ? { front: tr.front, swap: tr.swap, farId: tr.farId, farVis: tr.farVis } : null };
      }, s);
      const f = path.join(dir, `f${String(i).padStart(2, '0')}.png`);
      await g.page.screenshot({ path: f });
      files.push(f);
      meta.push(m);
    }
    const diffs = JSON.parse(
      execFileSync('python3', ['-c', DIFF_PY, path.join(dir, 'strip.png'), ...files], { encoding: 'utf8' })
    );
    report.borders[spec.id] = { border, frames: meta.map((m, j) => ({ ...m, file: files[j], diff: diffs.all[j], diffFar: diffs.far[j] })) };
    const spikes = diffs.far.map((d, j) => d / Math.max(0.5, median(diffs.far.slice(Math.max(1, j - 3), j + 4))));
    report.borders[spec.id].maxDiff = Math.max(...diffs.all);
    report.borders[spec.id].maxDiffFar = Math.max(...diffs.far);
    report.borders[spec.id].maxSpikeFar = Math.max(...spikes.slice(1));
    console.log(`${spec.id}: ${files.length} frames, max step change ${report.borders[spec.id].maxDiff.toFixed(2)} (far ${report.borders[spec.id].maxDiffFar.toFixed(2)}, spike x${report.borders[spec.id].maxSpikeFar.toFixed(2)}) -> ${path.join(dir, 'strip.png')}`);
  }
  if (g.errors.length) {
    report.errors = g.errors;
    console.error(`${g.errors.length} console errors:\n${g.errors.slice(0, 5).join('\n')}`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(path.join(out, 'border.json'), JSON.stringify(report, null, 2));
console.log(`report: ${path.join(out, 'border.json')}`);

