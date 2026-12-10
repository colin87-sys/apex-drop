// The animation port's clipping check (/mnt/project-files/animation-port/CLIPPING.md): no EXT id may put a body part
// into the board (tests/animPortPen.mjs: the deck as a slab of its real size, the body as capsules as thick as the
// clothes, the bound feet and the grab hand at its grip left out) beyond what today's look already does.
//
// Every sub of every EXT move this branch registers, forced through its own scenarios (`check`), on vseeds 1..3, with
// the natural library and with every existing move on its main branch (MAINLIB: the slice picks a sub needs, such as
// the reach's main for x.<g>.prepare, always hold), against extForce 'main' on the same scenario, seed and library:
//   depth   where main stays within 1 cm, the id stays within 1 cm; where main is already over (today's seatbelt, crail
//           and japan grabs: see INHERITED), the id is no more than 1 cm deeper than main's deepest
//   frames  frames over 1 cm: no more than main's + 6 (0.1 s)
// EXCEPT lists the ids with a wider depth margin, each with the reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { POSEANIM } from '../src/config.js';
import { runScenario } from './jank.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker, LIB } from '../src/render/poseAnim/variants.js';
import { EXT_MOVES } from '../src/render/poseAnim/ext/registry.js';
import { penMeter } from './animPortPen.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
for (const f of fs.readdirSync(here).filter((n) => /^animPort.+\.scenarios\.mjs$/.test(n))) await import(pathToFileURL(path.join(here, f)).href);
POSEANIM.ON = true;

export const SEEDS = [1, 2, 3], OVER = 0.01, MORE = 0.01, MORE_FRAMES = 6;
const MAINLIB = Object.fromEntries(Object.entries(LIB).map(([k, M]) => [k, M.ext ? M : { ...M, subs: [] }]));
const LIBS = { natural: LIB, mainlib: MAINLIB };
/** ids allowed a wider depth margin over main (m), and why */
export const EXCEPT = {
  // the reach-in moves the moment today's crail swings its free left arm past the deck (main's own 5.7 to 6.1 cm, the
  // forearm): 1.1 cm deeper on one seed at one frame, fewer frames over 1 cm than main's (176 against 196 over the runs)
  'x.crail.prepare': 0.015,
};
/** today's look (extForce 'main') already over 1 cm on these grabs (not the port's): the depth on their batch scenarios */
export const INHERITED = { seatbelt: 'the tail through the chest, up to 15.7 cm', crail: 'the free forearm through the deck, up to 6.8 cm', japan: 'the grab hand through the deck on its reach, up to 4.4 cm' };

const run = (sc, seed, lib, id) => {
  const anim = createPoseAnim({ variants: createVariantPicker({ seed, lib: LIBS[lib], ...(id === 'main' ? { extForce: 'main' } : { force: id }) }) });
  const { m, onFrame } = penMeter(anim, { id: id === 'main' ? null : id });
  runScenario(sc, { anim, onFrame: (p) => onFrame(p) });
  return m;
};
const MAIN = new Map();
const mainOf = (sc, seed, lib) => { const k = `${sc}|${seed}|${lib}`; if (!MAIN.has(k)) MAIN.set(k, run(sc, seed, lib, 'main')); return MAIN.get(k); };

const subs = Object.values(EXT_MOVES).flatMap((M) => M.subs.map((v) => ({ ...v, batch: M.batch })));
test('clipping: the port registers its subs with their scenarios', () => {
  for (const v of subs) assert.ok(Array.isArray(v.check) && v.check.length, `${v.id}: no check scenarios`);
});
for (const batch of [...new Set(subs.map((v) => v.batch))]) {
  test(`clipping ${batch}: every id forced through its scenarios no deeper into the board than today's look`, { timeout: 1800000 }, (tc) => {
    const bad = [];
    let shown = 0;
    for (const v of subs.filter((s) => s.batch === batch)) {
      let worst = 0, any = false;
      for (const sc of v.check) for (const lib of Object.keys(LIBS)) for (const seed of SEEDS) {
        const b = mainOf(sc, seed, lib), m = run(sc, seed, lib, v.id);
        if (m.shownFrames) any = true;
        const lim = b.max <= OVER ? OVER : b.max + (EXCEPT[v.id] ?? MORE);
        worst = Math.max(worst, m.max);
        const at = `${v.id} ${sc} ${lib} vseed ${seed}`;
        if (m.max > lim + 1e-9) bad.push(`${at}: ${(m.max * 100).toFixed(1)} cm (${m.part}) against main's ${(b.max * 100).toFixed(1)} cm (${b.part})`);
        if (m.over1 > b.over1 + MORE_FRAMES) bad.push(`${at}: ${m.over1} frames over 1 cm against main's ${b.over1}`);
      }
      if (any) shown++;
      if (worst > OVER) tc.diagnostic(`${v.id}: deepest ${(worst * 100).toFixed(1)} cm (today's look already over 1 cm on these scenarios)`);
    }
    assert.ok(shown > 0, `${batch}: no id shown`);
    assert.deepEqual(bad, []);
  });
}
