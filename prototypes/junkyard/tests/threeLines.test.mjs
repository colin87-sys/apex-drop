// THREE LINES (PLAN 8 row 1, 9.1): the bare map. T1 terrain parity: sampled core cells of each block read back through the shipped heightfield are the
// source integer plus the block's shift, exactly, and carry their block's diagonal. T2 the hub pad is flat at 0. T3 spawns and lift gates. T4 from the hub
// the autopilot reaches each line's start; with no input the rider from the hub facing Maple Acres reaches Maple Acres' first rail.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
process.env.JJ_MAP = 'threelines';
const H = await import('../src/park/heightfield.js');
const L = await import('../src/park/layout.js');
const TL = await import('../src/park/layout/threelines/index.js');
const { createRider } = await import('../src/sim/rider.js');
const { createAutopilot } = await import('../src/sim/autopilot.js');
const FX = JSON.parse(fs.readFileSync(new URL('./fixtures/threelines_parity.json', import.meta.url)));
const DT = 1 / 120;

test('T1: core cells are the source samples plus the block shift, bit for bit, with the block diagonal', () => {
  const S = H.samples(), HF = H.HF, I0 = Math.round(HF.x0 / HF.spacing), J0 = Math.round(HF.z0 / HF.spacing);
  for (const [line, rows] of Object.entries(FX.samples)) {
    assert.ok(rows.length >= 300, line);
    // HF.shift: every sample raised when the map was widened to the whole of Peak Park (tools/threelines/peak_whole_terrain.py), HF.y0 with it
    for (const [I, J, v] of rows) assert.equal(S[(J - J0) * HF.nx + (I - I0)], v + (HF.shift || 0), `${line} ${I},${J}`);
  }
  // the diagonal: Petrov (a quarter turn) reads b, Peak Park (a half turn) and Maple Acres a. Checked through hfAt off the diagonal of a cell.
  for (const [line, rows] of Object.entries(FX.samples)) for (const [I, J, , d] of rows.slice(0, 40)) {
    assert.equal(d, line === 'petrov' ? 1 : 0, line);
    const sp = HF.spacing, x = (I + 0.75) * sp, z = (J + 0.25) * sp, k = (J - J0) * HF.nx + (I - I0);
    const a = S[k], b = S[k + 1], c = S[k + HF.nx], e = S[k + HF.nx + 1], u = 0.75, w = 0.25;
    const want = (d ? (u + w <= 1 ? a + (b - a) * u + (c - a) * w : e + (c - e) * (1 - u) + (b - e) * (1 - w)) : (u >= w ? a + (b - a) * u + (e - b) * w : a + (e - c) * u + (c - a) * w)) * HF.scale - HF.y0;
    assert.ok(Math.abs(H.hfAt(x, z) - want) < 1e-9, `${line} ${I},${J}`);
  }
});

test('T2: the hub pad is flat at height 0 out to its rim', () => {
  for (let a = 0; a < 360; a += 15) for (const r of [0, 4, 8, 11]) assert.ok(Math.abs(H.hfAt(Math.sin(a) * r, Math.cos(a) * r)) < 1e-9, `${a} ${r}`);
});

test('T3: the hub and three line starts; one lift gate per line, each back to the hub', () => {
  assert.deepEqual(L.SPAWNS.map((s) => s.label), ['Hub', 'Peak Park', 'Maple Acres', 'Petrov']);
  for (const s of L.SPAWNS.slice(1)) assert.ok(Math.abs(Math.hypot(s.x, s.z) - 12) < 1, s.label);
  assert.equal(L.LIFT_GATES.length, 3);
  // the hub start (guide.js): on the pad, its west side, facing east with the three exits fanned out ahead; every lift arrives there
  const hub = L.SPAWNS[0];
  assert.ok(Math.hypot(hub.x, hub.z) < 11 && Math.abs(hub.y) < 1e-9, JSON.stringify(hub));
  for (const g of L.LIFT_GATES) assert.deepEqual([g.to.x, g.to.z, g.to.heading], [hub.x, hub.z, hub.heading]);
  assert.equal(TL.BUILT_STEP >= 1, true);
});

const arcOf = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return s; };
// the line starts (PLAN 3.4): Peak Park's TP0 (159 m of pre-roll), Maple Acres' first rail (52 m of run-in), Petrov's first kicker (11 m)
const START_S = { peak: 12 + 159, maple: 12 + 52, petrov: 12 + 11 };
function reach(line, input) {
  const pts = L.LINES[line], S = arcOf(pts);
  const r = createRider({ spawn: { x: 0, z: 0, y: 0, heading: Math.atan2(pts[4][0], pts[4][1]) } });
  const ap = createAutopilot({ line });
  for (let t = 0; t < 40; t += DT) {
    r.step(DT, input === 'auto' ? ap.input(r) : { steer: 0 });
    let bi = 0, bd = 1e9; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - r.x, pts[i][1] - r.z); if (d < bd) { bd = d; bi = i; } }
    if (S[bi] >= START_S[line]) return { t, off: bd, vReal: r.speedNow / TL.ADAPT.SPEED_FACTOR };
  }
  return null;
}
test('T4: from the hub every line start is reached (autopilot); with no input the hub start rides into Maple Acres', () => {
  const got = {};
  for (const line of ['peak', 'maple', 'petrov']) { const a = reach(line, 'auto'); assert.ok(a && a.off < 4, `${line} ${JSON.stringify(a)}`); got[line] = +a.vReal.toFixed(1); }
  // with no input: the closest the rider comes to the entry of Maple Acres' first line rail (the guide itself bends onto the rail's axis before it)
  const q = L.RAILS.find((o) => o.line === 'maple' && o.order === 1), e = q ? q.pts[0] : [L.LINES.maple[0][0], L.LINES.maple[0][1]];
  const rn = createRider({ spawn: { x: 0, z: 0, y: 0, heading: Math.atan2(L.LINES.maple[4][0], L.LINES.maple[4][1]) } });
  let m = { off: Infinity };
  for (let t = 0; t < 12; t += DT) { rn.step(DT, { steer: 0 }); const d = Math.hypot(rn.x - e[0], rn.z - e[1]); if (d < m.off) m = { t, off: d, vReal: rn.speedNow / TL.ADAPT.SPEED_FACTOR }; }
  assert.ok(m.off < 5, `maple no input ${JSON.stringify(m)}`);
  console.log('speed at the line starts (real m/s):', JSON.stringify(got), 'Maple no input', m.vReal.toFixed(1));
});

// the route guidance (guide.js, the owner's ask: a clear left, centre and right at the hub, as Junkyard's top split): the sign's panels run left to right in
// the order the exits lie, each arrow within 90 degrees of straight ahead; from the hub start every line's start is reached by the autopilot; no marker,
// tree or rock stands on a guide or a feature
test('T5: hub guidance: the sign reads left to right as the exits lie; every line start is reached from the hub start; nothing stands on the lines', async () => {
  const T = await import('../src/park/layout/threelines/index.js');
  const G = T.GUIDANCE;
  assert.deepEqual(G.HUB_SIGN.panels.map((p) => p.line), ['maple', 'petrov', 'peak']);
  for (const p of G.HUB_SIGN.panels) assert.ok(Math.abs(p.arrow) < 90 * Math.PI / 180, p.line);
  const hub = L.SPAWNS[0];
  for (const line of ['peak', 'maple', 'petrov']) {
    const pts = L.LINES[line], S = arcOf(pts);
    const r = createRider({ spawn: { x: hub.x, z: hub.z, y: hub.y, heading: hub.heading } }), ap = createAutopilot({ line });
    let ok = null;
    for (let t = 0; t < 40 && !ok; t += DT) {
      r.step(DT, ap.input(r));
      let bi = 0, bd = 1e9; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - r.x, pts[i][1] - r.z); if (d < bd) { bd = d; bi = i; } }
      if (S[bi] >= START_S[line]) ok = { t, off: bd };
    }
    assert.ok(ok && ok.off < 4, `${line} from the hub start ${JSON.stringify(ok)}`);
  }
  const near = (px, pz, m) => ['peak', 'maple', 'petrov'].some((k) => L.LINES[k].some((p) => Math.hypot(p[0] - px, p[1] - pz) < m));
  for (const t of G.FOREST) assert.ok(!near(t.px, t.pz, 16), `tree at ${t.px},${t.pz}`);
  for (const t of G.ROCKS) assert.ok(!near(t.px, t.pz, 10), `rock at ${t.px},${t.pz}`);
  for (const f of G.ROUTE_FLAGS) assert.ok(!near(f.px, f.pz, 5), `flag at ${f.px},${f.pz}`);
  assert.ok(G.FOREST.length < 2500 && G.ROUTE_FLAGS.length > 40);
});

// the detail pass (tools/threelines/scene_dress.py, dress_pack.py): the real scene dressing decodes, every line has some, and none of it is a collider
test('T6: the scene dressing: decoded, on all three lines, render only', async () => {
  const D = await import('../src/park/layout/threelines/data/dress.js');
  const d = D.dressData();
  assert.equal(d.inst.length, D.DRESS_META.instances);
  for (const k of ['peak', 'maple', 'petrov']) assert.ok(D.DRESS_META.lines[k].kept > 100, k);
  for (const k of ['maple_red', 'maple_orange', 'maple_yellow']) assert.ok(D.DRESS_META.templates[k], k);
  const C = await import('../src/park/colliders.js');
  const all = C.COLLIDERS || C.default || [];
  assert.ok(!JSON.stringify(all.map?.((c) => c.id) || []).includes('DRESS'));
});
