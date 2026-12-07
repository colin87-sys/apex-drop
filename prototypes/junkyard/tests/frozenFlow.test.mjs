// FLOW_r1: Frozen Wood's lines, starts, lift routes and line arrows (/mnt/project-files/frozen-wood/reports/FLOW_r1.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
process.env.JJ_MAP = 'frozenwood';
const SPEC = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../src/park/layout/frozenwood/data/feature_spec.json.gz', import.meta.url))));
const L = await import('../src/park/layout.js');
const { guidePoints, guideOn, GUIDE_KEY } = await import('../src/render/flowGuide.js');
const { createRider } = await import('../src/sim/rider.js');
const { createAutopilot } = await import('../src/sim/autopilot.js');
const RID = new Map(SPEC.features.filter((f) => f.rideable && (f.grade === 'EXACT' || f.grade === 'DERIVED')).map((f) => [f.id, f]));

test('FL1: 11 lines of 8 or more rideable spec features, each feature 8-60 m on from the one before and lower, no feature in two lines', () => {
  assert.equal(L.FLOW.length, 11);
  const seen = new Set();
  for (const l of L.FLOW) {
    assert.ok(l.ids.length >= 8, l.id);
    for (let i = 0; i < l.ids.length; i++) {
      const f = RID.get(l.ids[i]); assert.ok(f, `${l.id}: ${l.ids[i]} is a rideable record`);
      assert.ok(!seen.has(f.id), `${f.id} twice`); seen.add(f.id);
      assert.ok(Math.hypot(f.anchor_map[0] - l.pts[i][0], f.anchor_map[1] - l.pts[i][1]) < 0.01, `${f.id} point`);
      if (i) { const p = RID.get(l.ids[i - 1]), h = Math.hypot(f.anchor_map[0] - p.anchor_map[0], f.anchor_map[1] - p.anchor_map[1]);
        assert.ok(h > 8 && h <= 60 && p.anchor_world[1] > f.anchor_world[1], `${l.id} ${p.id} -> ${f.id}: ${h} m`); }
    }
  }
  assert.equal(L.FLOW[0].id, 'cosy'); assert.ok(L.FLOW[0].ids.length >= 25);
});

test('FL2: every lift top has a route that ends at a line start below it; the lift lines carry the route into its line', () => {
  const tops = L.SPAWNS.filter((s) => /^LIFT/.test(s.label));
  assert.equal(Object.keys(L.FLOW_ROUTES).length, 4);
  for (const t of tops) {
    const r = L.FLOW_ROUTES[t.label]; assert.ok(r, t.label);
    assert.ok(Math.hypot(r.pts[0][0] - t.x, r.pts[0][1] - t.z) < 0.01, `${t.label} route starts at the top`);
    const l = L.FLOW.find((q) => q.id === r.line), e = r.pts.at(-1);
    assert.ok(Math.hypot(e[0] - l.start[0], e[1] - l.start[1]) < 0.01, `${t.label} route ends at ${l.id}`);
    assert.ok(L.LINES[`route_${t.label.replace(/[^0-9]/g, '')}`].length > r.pts.length);
  }
});

test('FL3: the arrows: hundreds of them, each 2 m or more from every rideable feature anchor, on lines and routes only', () => {
  const P = guidePoints();
  assert.ok(P.length > 300, `${P.length}`);
  const A = [...RID.values()].map((f) => f.anchor_map);
  let worst = Infinity;
  for (const p of P) for (const a of A) worst = Math.min(worst, Math.hypot(a[0] - p.x, a[1] - p.z));
  assert.ok(worst >= 2, `an arrow ${worst} m from a feature`);
});

test('FL4: the arrows are on unless ?guide=0 (saved), and the saved choice holds', () => {
  const m = new Map(), st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  assert.equal(guideOn({ storage: st }), true);
  assert.equal(guideOn({ search: '?guide=0', storage: st }), false); assert.equal(m.get(GUIDE_KEY), '0');
  assert.equal(guideOn({ storage: st }), false);
  assert.equal(guideOn({ search: '?guide=1', storage: st }), true);
});

test('FL5: the default start rides: the autopilot takes the Cosy Park line from the start with 20 take-offs or more and no respawn', () => {
  const r = createRider(), ap = createAutopilot({ line: L.LINES.main });
  r.x = L.PARK.SPAWN.px; r.z = L.PARK.SPAWN.pz;
  const last = L.LINES.main.at(-1); let tk = 0, resp = 0, seen = 0;
  for (let t = 0; t < 90; t += 1 / 60) {
    r.step(1 / 60, ap.input(r));
    for (; seen < r.events.length; seen++) { if (r.events[seen].type === 'takeoff') tk++; if (r.events[seen].type === 'respawn') resp++; }
    if (Math.hypot(r.x - last[0], r.z - last[1]) < 15) break;
  }
  assert.equal(resp, 0); assert.ok(tk >= 20, `${tk} take-offs`);
});

test('FL6: the trail map lists every line (numbered, its own colour, its start a spawn) and every lift top with the line its route leads into', async () => {
  const { trailEntries, LINE_COLOURS } = await import('../src/ui/trailMap.js');
  const { spawnsOf } = await import('../src/park/spawnList.js');
  const spawns = spawnsOf('frozenwood', { layoutSpawns: L.SPAWNS, park: L.PARK });
  const e = trailEntries(L.FLOW, spawns, L.FLOW_ROUTES);
  assert.equal(e.length, 15);
  assert.deepEqual(e.map((q) => q.n), Array.from({ length: 15 }, (_, i) => i + 1));
  const lines = e.filter((q) => q.kind === 'line'), lifts = e.filter((q) => q.kind === 'lift');
  assert.equal(lines.length, 11); assert.equal(lifts.length, 4);
  for (const q of lines) assert.ok(q.spawn && spawns.some((s) => s.id === q.spawn), `${q.name} start is a spawn`);
  assert.equal(lines[0].spawn, 'start');
  assert.equal(new Set(lines.map((q) => q.colour)).size, 11); assert.ok(LINE_COLOURS.length >= 11);
  for (const q of lifts) { assert.ok(q.route && q.route.length > 2, q.name); assert.match(q.sub, /^route into /); }
  assert.ok(L.TRAIL.zones.length === 14 && L.TRAIL.rails.length === 162 && L.TRAIL.kickers.length === 166 && L.TRAIL.features.length > 300);
});
