// Writes tests/fixtures/pose-variants-off-slice5.json (U2, tests/slice5Variants.test.mjs): each rail and press window's frame count and pose hash with
// variants off and the head look off, from the code as it is now. Rewrite it only when a change to the body is meant (say so in the PR).
//   node tools/slice5-baseline.mjs
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { POSEANIM } from '../src/config.js';
import { runScenario } from '../tests/jank.mjs';
import { runS5 } from '../tests/slice5Scenarios.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
POSEANIM.ON = true; POSEANIM.HEAD_LOOK = false;
const file = new URL('../tests/fixtures/pose-variants-off-slice5.json', import.meta.url);
const old = JSON.parse(fs.readFileSync(file));
const poseHash = (run) => { const h = createHash('sha256'); for (const f of run.frames) h.update(f.q.map((x) => x.toFixed(9)).join(',') + '|'); return h.digest('hex'); };
const out = {};
for (const name of Object.keys(old)) { const run = runS5(runScenario, name, { anim: createPoseAnim() }); out[name] = { frames: run.frames.length, sha: poseHash(run) }; }
fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
console.log(Object.keys(out).length, 'windows ->', file.pathname);
