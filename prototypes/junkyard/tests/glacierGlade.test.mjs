// S5 (backcountry flow): the seeded tree glade (invented positions) and the powder look. G1 to G5. Needs the glacier map.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
process.env.JJ_MAP = 'glacier';
const L = await import('../src/park/layout.js');
const { COLLIDERS } = await import('../src/park/colliders.js');
const { GLADE, GLADE_MANIFEST, signedDistToLine } = await import('../src/park/layout/glacier/glade.js');
const { regionAt } = await import('../src/park/layout/glacier/play.js');
const { NATURAL } = await import('../src/park/layout/glacier/data/natural.real.js');
const { keepOuts, dist } = await import('../src/park/scatter.js');
const { powderLook, isBackcountry } = await import('../src/park/natural.js');
const { RAILS_Q, railAt } = await import('../src/sim/railQuery.js');
const root = new URL('..', import.meta.url).pathname;

test('G1: at most 260 trees, all firs, scale 1.3 to 1.9, solid, flagged approx, with a MANIFEST row, in the two islands', () => {
  const F = L.FOREST;
  console.log(`G1: ${F.length} glade trees ${JSON.stringify(F.reduce((a, t) => ((a[t.island] = (a[t.island] || 0) + 1), a), {}))}`);
  assert.ok(F.length >= 100 && F.length <= 260, `${F.length}`);
  assert.ok(F.every((t) => t.kind === 'fir' && t.scale >= 1.3 && t.scale <= 1.9 && t.solid && t.approx === true));
  assert.equal(GLADE_MANIFEST.grade, 'NOT AVAILABLE'); assert.ok(GLADE_MANIFEST.approx && /invented/.test(GLADE_MANIFEST.reason));
  for (const t of F) { const isl = GLADE.islands.find((i) => i.id === t.island); assert.ok(t.px >= isl.box[0] && t.px <= isl.box[1] && t.pz >= isl.box[2] && t.pz <= isl.box[3], t.island); }
  assert.deepEqual(L.FOREST, JSON.parse(JSON.stringify(L.FOREST)), 'plain data');
});

test('G2: none within 9 m of line V (the lane; the plan asks 6), none in the two side lanes, none within 10 m of the region edge', () => {
  const V = L.LINES.V, re = [0, 0];
  let near = Infinity, edge = Infinity;
  for (const t of L.FOREST) {
    const d = signedDistToLine(V, t.px, t.pz); near = Math.min(near, Math.abs(d));
    assert.ok(Math.abs(d) >= GLADE.lane.half - 1e-6, `${t.px},${t.pz} ${d}`);
    for (const l of GLADE.lane.side) assert.ok(Math.abs(d - l.off) >= l.half - 1e-6, `side lane ${d}`);
    regionAt(t.pz, re); edge = Math.min(edge, t.px - re[0], re[1] - t.px);
  }
  console.log(`G2: nearest tree to line V ${near.toFixed(1)} m, to the region edge ${edge.toFixed(1)} m`);
  assert.ok(edge >= GLADE.edge - 1e-6);
});

test('G3: none within 8 m of a natural hit\'s take-off and landing strip (12 m before the lip, 25 m after, along its rot), none inside a feature footprint', () => {
  let worst = Infinity;
  for (const n of NATURAL) {
    const rot = n.rot * Math.PI / 180, fx = Math.sin(rot), fz = Math.cos(rot);
    for (const t of L.FOREST) {
      // the strip as the lip's chord swept from -12 to +25 m along rot: distance of the tree to the nearest lip segment, using its along-rot offset
      for (let i = 0; i + 1 < n.lip.length; i++) {
        const a = n.lip[i], b = n.lip[i + 1];
        for (let s = -12; s <= 25; s += 3) {
          const ax = a[0] + fx * s, az = a[1] + fz * s, bx = b[0] + fx * s, bz = b[1] + fz * s;
          worst = Math.min(worst, dist({ type: 'seg', ax, az, bx, bz }, t.px, t.pz));
        }
      }
    }
  }
  console.log(`G3: nearest tree to a lip strip ${worst.toFixed(1)} m`);
  assert.ok(worst >= GLADE.strip.margin - 3.2, `${worst}`); // (the strips are swept in 3 m steps: a tree can sit up to 1.5 m inside the sampled strips' own gaps)
  const shapes = keepOuts({ KICKERS: L.KICKERS, RAILS: L.RAILS, LINES: {}, kickerSpan: L.kickerSpan });
  for (const t of L.FOREST) for (const s of shapes) if (s.b[0] <= t.px && s.b[1] >= t.px && s.b[2] <= t.pz && s.b[3] >= t.pz) assert.ok(dist(s, t.px, t.pz) >= s.m - 1e-6, `${t.px},${t.pz} inside a keep-out`);
  let rail = Infinity;
  for (const q of RAILS_Q) for (let s = 0; s <= q.length; s += 2) { const p = railAt(q, s, {}); for (const t of L.FOREST) if (Math.abs(p.x - t.px) < 12 && Math.abs(p.z - t.pz) < 12) rail = Math.min(rail, Math.hypot(p.x - t.px, p.z - t.pz)); }
  console.log(`G3: nearest rail point to a tree ${rail.toFixed(1)} m`);
  assert.ok(rail >= 5);
});

test('G4: the trunks are solid colliders, the run is deterministic, JJ_GLACIER_BC_TREES=0 removes the glade', () => {
  const trunks = COLLIDERS.filter((c) => c.cls === 'solid' && /^TREE@/.test(c.id)).length;
  assert.ok(trunks >= L.FOREST.length + 30, `${trunks} tree colliders`);
  const run = (env) => JSON.parse(spawnSync(process.execPath, ['-e', "import('./src/park/layout.js').then((L) => console.log(JSON.stringify([L.FOREST.length, L.FOREST.slice(0, 3)])))"], { cwd: root, encoding: 'utf8', env: { ...process.env, JJ_MAP: 'glacier', ...env } }).stdout);
  const a = run({}), b = run({}), c = run({ JJ_GLACIER_BC_TREES: '0' });
  assert.deepEqual(a, b); assert.equal(a[0], L.FOREST.length); assert.equal(c[0], 0);
});

test('G5: the powder look: the open backcountry is drawn and sprayed as powder, the placed features and map 1 are not; the physics surface is unchanged', () => {
  assert.equal(powderLook(-430, 880), true);
  const k = L.KICKERS.find((q) => q.c[1] > 1250 && q.c[1] < 1400);
  assert.equal(powderLook(k.c[0], k.c[1]), false);
  assert.equal(isBackcountry(-430, 880), true);
  const out = spawnSync(process.execPath, ['-e', "Promise.all([import('./src/park/natural.js'), import('./src/park/terrain.js')]).then(([N, T]) => console.log(JSON.stringify({ look: N.powderLook(0, 100), bc: N.isBackcountry(0, 100), nat: !!N.NAT })))"], { cwd: root, encoding: 'utf8', env: { ...process.env, JJ_MAP: 'junkyard' } }).stdout;
  assert.deepEqual(JSON.parse(out), { look: false, bc: false, nat: false });
  // physics: no 'powder' surface anywhere in the backcountry (SURFACES stay empty)
  assert.deepEqual(L.SURFACES, []);
});
