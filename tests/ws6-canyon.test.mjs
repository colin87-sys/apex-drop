// WS6: the canyon scenery kit is deterministic, stays off the playable corridor (props only on
// the flanks; the arch passes overhead), builds valid geometry and stays inside its triangle
// budget per tier.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MountainTerrain } from '../src/sim/terrain.js';
import { HeightModel } from '../src/render/next/terrain/heights.js';
import { makeEnv, buildChunk, chunkJob, CHUNK, ARCH, ARCH_LOCAL, archS, canyonLocal } from '../src/render/next/biomes/canyon/scatter.js';
import { TRACK } from '../src/sim/constants.js';

const T = new MountainTerrain(229);
const hm = new HeightModel(T);
const CANYON_CHUNKS = [];
const BL = TRACK.biomeLength; // (was 840: plans/course-pacing Phase B)
for (let ci = Math.floor(BL / CHUNK); ci <= Math.floor((2 * BL) / CHUNK); ci++) CANYON_CHUNKS.push(ci);

test('canyon kit: chunks are deterministic and only in the canyon', () => {
  const env = makeEnv(T, hm, 'high', T.seed);
  const a = buildChunk(env, 30).main.build();
  const b = buildChunk(makeEnv(T, hm, 'high', T.seed), 30).main.build();
  assert.equal(a.ni, b.ni);
  assert.deepEqual(Array.from(a.pos.slice(0, 300)), Array.from(b.pos.slice(0, 300)));
  assert.equal(buildChunk(env, 5), null, 'alpine chunk has no canyon props');
  assert.equal(canyonLocal(BL + 372), 372);
  assert.equal(archS(BL + 260), BL + ARCH_LOCAL);
});

test('canyon kit: geometry is valid and inside the triangle budget', () => {
  for (const tier of ['high', 'medium', 'low']) {
    const env = makeEnv(T, hm, tier, T.seed);
    let worst = 0;
    for (const ci of CANYON_CHUNKS) {
      const c = buildChunk(env, ci);
      if (!c) continue;
      const d = c.main.build();
      worst = Math.max(worst, d.ni / 3);
      for (const v of d.pos) assert.ok(Number.isFinite(v));
      for (let i = 0; i < d.nrm.length; i += 3) {
        const l = Math.hypot(d.nrm[i], d.nrm[i + 1], d.nrm[i + 2]);
        assert.ok(Math.abs(l - 1) < 1e-3, `unit normal (${l})`);
      }
      for (const ix of d.idx) assert.ok(ix < d.nv);
      assert.ok(c.shadow.tris < 2500, `shadow casters per chunk ${c.shadow.tris}`);
    }
    // a visible ring is ~15 chunks on high, ~12 on medium, ~9 on low
    const cap = { high: 8000, medium: 6500, low: 5000 }[tier];
    assert.ok(worst < cap, `${tier}: worst chunk ${worst} tris >= ${cap}`);
  }
});

test('canyon kit: nothing on the playable corridor (arch overhead only)', () => {
  const env = makeEnv(T, hm, 'high', T.seed);
  let n = 0;
  for (const ci of CANYON_CHUNKS) {
    const c = buildChunk(env, ci);
    if (!c) continue;
    const p = c.main.p;
    for (let i = 0; i < p.length; i += 3) {
      const s = -p[i + 2];
      const u = p[i] - T.centerX(s);
      const above = p[i + 1] - T.groundY(s, Math.max(-18.3, Math.min(18.3, u)));
      const au = Math.abs(u);
      if (au < 18.4) {
        assert.ok(above > 14, `vertex inside the corridor at s=${s.toFixed(1)} u=${u.toFixed(2)} h=${above.toFixed(2)}`);
        n++;
      } else if (au < 20.0) {
        assert.ok(above < 2.0 || above > 14, `tall prop at the lip s=${s.toFixed(1)} u=${u.toFixed(2)} h=${above.toFixed(2)}`);
      }
    }
  }
  assert.ok(n > 0, 'the arch spans the trail');
});

test('canyon kit: sliced build steps are small', () => {
  const env = makeEnv(T, hm, 'high', T.seed);
  // (WS7 r4: wall-clock timing flaked in the gate when several builders share the machine, even
  // as best-of-3. Each step is now timed in process CPU time (not wall time, so being preempted
  // does not count), and a step's cost is its cheapest of five identical warm passes, so a GC or
  // scheduler hiccup must hit the same step in every pass to fail the gate.)
  const cpuMs = () => {
    const u = process.cpuUsage();
    return (u.user + u.system) / 1000;
  };
  let steps = null;
  for (let pass = 0; pass < 6; pass++) {
    const cost = [];
    for (const ci of CANYON_CHUNKS) {
      const g = chunkJob(env, ci);
      for (;;) {
        const t0 = performance.now();
        const c0 = cpuMs();
        const r = g.next();
        const dt = Math.min(performance.now() - t0, cpuMs() - c0);
        cost.push(dt);
        if (r.done) break;
      }
    }
    if (pass === 0) continue; // cold pass (JIT warm-up)
    steps = steps ? steps.map((v, i) => Math.min(v, cost[i] ?? Infinity)) : cost;
  }
  const worst = Math.max(...steps);
  assert.ok(worst < 12, `worst warm step ${worst.toFixed(2)} ms`);
});
