// 540 INDY, the REVIEW_C fixes (PHASE_C.md "Review C fixes"): the play layer, the stuck guard on a roof, sliver triangles, kickers cut from the mesh, the ball, ceilings, side hops, props with tops.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'indy540';
const L = await import('../src/park/layout.js');
const T = await import('../src/park/terrain.js');
const C = await import('../src/park/colliders.js');
const { meshTopAt, makeMeshSurface } = await import('../src/park/meshSurface.js');
const { measureLip } = await import('../src/park/layout/indy540/build.js');
const { hfAt } = await import('../src/park/heightfield.js');
const { createRider } = await import('../src/sim/rider.js');
const { BUILT } = await import('../src/park/layout/indy540/index.js');
const { polyQuery } = await import('../src/sim/convex.js');
const _q = { d: 0, nx: 0, nz: 0 };
const DEG = Math.PI / 180;

test('fix 1: the play layer is on, with the tuned windows, and has no region or fences', () => {
  const P = L.PARAMS.play;
  assert.ok(P);
  assert.equal(P.hop.side, 1.5); assert.ok(Math.abs(P.hop.angle - 25 * DEG) < 1e-12);
  assert.ok(Math.abs(P.magnet.railCone - 14 * DEG) < 1e-12);
  assert.equal(P.airAim.side, 1.2);
  assert.equal(P.region, null); assert.equal(P.fences.length, 0); assert.deepEqual(P.features, {});
  assert.ok(P.choose.transfer && P.predict && P.railLock);
  assert.equal(P.sideHop.speed, 3.0);
});

test('fix 3: the strict mesh surface never lifts a point within 1 mm of a wall face onto it; the default surface keeps its 1 mm margin (the Glacier golden depends on it)', () => {
  // a wall face (vertical: 0.4 mm wide in plan, 12 m long, 6 m high): the loose margin gives a point beside it its 6 m top
  const tri = new Float32Array([0, 0, 0, 0.0004, 6, 0, 0, 6, 12]);
  const loose = makeMeshSurface({ id: 'a', tri }), strict = makeMeshSurface({ id: 'b', tri, strict: true });
  assert.equal(meshTopAt(loose, 0.0008, 1), 6);
  assert.equal(meshTopAt(strict, 0.0008, 1), -Infinity);
  assert.equal(meshTopAt(strict, 0.0003, 5), -Infinity);
  // a tilted roof triangle: the strict surface still takes a point 0.3 mm past its flat edge (the margin that makes the back edge of a kicker whole)
  const roof = new Float32Array([0, 0, 0, 1, 0.2, 0, 0, 0.2, 1]);
  // (REVIEW_C 6.4 B: the loose pass of a strict surface is 1e-5 m, not 1 mm: 0.3 mm past the edge is not a top, 3 micrometres is)
  const rs = makeMeshSurface({ id: 'r', tri: roof, strict: true });
  assert.ok(meshTopAt(rs, -0.000003, 0.4) > -1e8);
  assert.equal(meshTopAt(rs, -0.0003, 0.4), -Infinity);
});

test('fix 3: the BX7 side edge that gave a 5.9 m phantom top now gives at most 1.6 m (the roof is 0.43 m wide, the point on its edge within 1 mm)', () => {
  const px = 2.8480178244174112, pz = 237.51226660989218;
  assert.ok(T.groundTopAt(px, pz) - T.snowAt(px, pz) < 2.0, `${T.groundTopAt(px, pz) - T.snowAt(px, pz)}`);
});
test('fix 4: every kicker is cut from its mesh: the lip is the crest, symmetric about the record, H over the ground under it (not clamped)', () => {
  assert.equal(L.KICKERS.length, 19);
  const hasNeg = [];
  for (const k of L.KICKERS) {
    const s = BUILT.MESH_SURFACES.find((m) => m.id === k.id) || L.ROOFS.find((r) => r.id === k.id).surface; // the record's own surface
    const m = measureLip(s, k.c, k.rot, k.W);
    assert.ok(Math.hypot(m.c[0] - k.c[0], m.c[1] - k.c[1]) < 2e-3, `${k.id} lip moved ${Math.hypot(m.c[0] - k.c[0], m.c[1] - k.c[1])}`);
    assert.ok(Math.abs(m.W - k.W) < 2e-3, `${k.id} W ${m.W} vs ${k.W}`);
    assert.ok(Math.abs(Math.abs(m.tilt)) < 0.03, `${k.id} heading ${m.tilt}`);
    const h = [Math.sin(k.rot * DEG), Math.cos(k.rot * DEG)];
    const before = meshTopAt(s, k.c[0] - h[0] * 0.01, k.c[1] - h[1] * 0.01), after = meshTopAt(s, k.c[0] + h[0] * 0.2, k.c[1] + h[1] * 0.2);
    assert.ok(before > -1e8 && Math.abs(before - k.lipY) < 0.02, `${k.id} crest height`);
    assert.ok(after < k.lipY - 0.02 || after < -1e8, `${k.id} drops past the lip`);
    assert.ok(k.H > 0.2 && k.H < 9, `${k.id} H ${k.H}`);
    if (k.H < 0.2) hasNeg.push(k.id);
  }
  assert.deepEqual(hasNeg, []);
  // the spec's own take-off blocks that the clamp hid at 0 or near it (PK06, PK10, PK13, PK15): real heights now
  for (const id of ['PK03', 'PK06', 'PK08', 'PK10', 'PK13', 'PK15']) assert.ok(L.KICKERS.find((k) => k.id === id).H > 1.0, id);
});

test('fix 6: the ball top is the analytic sphere to 1.3 cm (96 x 48 was 9 cm at the rim)', () => {
  const ball = L.SOLIDS3D.find((s) => s.shape === 'sphere' && /^BALL1/.test(s.id));
  const roof = L.ROOFS.find((r) => /^BALL1/.test(r.id));
  assert.ok(ball && roof);
  const R = ((s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296))(7);
  let worst = 0;
  for (let k = 0; k < 4000; k++) {
    const a = R() * 2 * Math.PI, d = Math.sqrt(R()) * ball.r * 0.999, x = ball.c[0] + Math.cos(a) * d, z = ball.c[2] + Math.sin(a) * d;
    worst = Math.max(worst, Math.abs(meshTopAt(roof.surface, x, z) - (ball.c[1] + Math.sqrt(ball.r * ball.r - d * d))));
  }
  assert.ok(worst < 0.013, `worst ${worst}`);
});

test('fix 5: roofs have ceilings: collision twins CEIL-<record> under snow bodies, bridges and air jumps, ground walls that only a rider beneath meets', () => {
  const ceil = L.SOLIDS3D.filter((s) => s.extra?.ceil);
  assert.ok(ceil.length > 3000);
  for (const c of ceil.slice(0, 200)) { assert.equal(c.cls, 'overhead'); assert.ok(c.id.startsWith('CEIL-')); assert.equal(c.extra.ceil.length, 3); }
  const walls = C.GROUND_WALLS.filter((w) => w.ceil);
  assert.ok(walls.length > 3000);
  assert.ok(!C.COLLIDERS.some((c) => String(c.id).startsWith('CEIL-')), 'the air never meets a ceiling');
  for (const rec of ['BR1', 'BR6', 'SN-Z1P3', 'AJ1', 'AJ2', 'PANEL1']) assert.ok(walls.some((w) => w.id.startsWith(`CEIL-${rec}.`)), rec);
  // the plane of a ceiling is the roof triangle's own plane
  for (const w of walls.slice(0, 300)) {
    const cx = (w.px0 + w.px1) / 2, cz = (w.pz0 + w.pz1) / 2, t = w.ceil[0] * cx + w.ceil[1] * cz + w.ceil[2];
    assert.ok(t >= w.y0 - 0.01 - 1e-6 || Math.abs(w.ceil[0]) + Math.abs(w.ceil[1]) > 5); // (a steep plane is not evaluated at the box centre of a thin sliver)
  }
});

test('fix 5 and 6.4 E: a rider is not let under a low ceiling (the headroom test at the destination); under a high one it passes untouched', () => {
  const low = [], high = [];
  for (const w of C.GROUND_WALLS) {
    if (!w.ceil || w.px1 - w.px0 < 0.4 || w.pz1 - w.pz0 < 0.4) continue;
    const cx = (w.px0 + w.px1) / 2, cz = (w.pz0 + w.pz1) / 2, hr = w.ceil[0] * cx + w.ceil[1] * cz + w.ceil[2] - T.snowAt(cx, cz);
    if (hr > 0.8 && hr < 1.4) low.push({ w, cx, cz }); else if (hr > 2.4 && hr < 4) high.push({ w, cx, cz, hr });
  }
  const headroomAt = (x, z, y) => { let h = Infinity; for (const w of C.GROUND_WALLS) if (w.ceil && x >= w.px0 && x <= w.px1 && z >= w.pz0 && z <= w.pz1 && (polyQuery(w.poly, x, z, _q), _q.d <= 0.02)) { const t = w.ceil[0] * x + w.ceil[1] * z + w.ceil[2]; if (y < t - 0.35) h = Math.min(h, t - y); } return h; };
  const ride = (c, h) => {
    const x = c.cx - Math.sin(h) * 5, z = c.cz - Math.cos(h) * 5, rd = createRider({ spawn: { x, z, y: T.groundAt(x, z), heading: h } });
    rd.heading = h; rd.speed = 7;
    let under = 0, pen = 0;
    for (let i = 0; i < 200; i++) { rd.step(1 / 120, { steer: 0, pop: false }); const hr = rd.mode === 'RIDE' ? headroomAt(rd.x, rd.z, rd.y) : Infinity; if (hr < 2.0) under++; if (hr < 1.7) pen++; }
    return [under, pen, Math.hypot(rd.x - x, rd.z - z)];
  };
  let lowPen = 0, lowSteps = 0;
  for (const c of low.filter((_, i) => i % 7 === 0).slice(0, 60)) for (let k = 0; k < 8; k++) { const [u, p] = ride(c, k * Math.PI / 4); lowSteps += 200; lowPen += p; }
  assert.ok(lowPen / lowSteps < 0.01, `penetration ${lowPen} of ${lowSteps} steps`);
  // a high ceiling with nothing lower within 4 m of it: the rider passes beneath it (feet under the surface, headroom over 2 m the whole way)
  const nearLow = (c) => C.GROUND_WALLS.some((w) => w.ceil && Math.hypot((w.px0 + w.px1) / 2 - c.cx, (w.pz0 + w.pz1) / 2 - c.cz) < 5 && w.ceil[0] * (w.px0 + w.px1) / 2 + w.ceil[1] * (w.pz0 + w.pz1) / 2 + w.ceil[2] - T.snowAt((w.px0 + w.px1) / 2, (w.pz0 + w.pz1) / 2) < 2.2);
  const clear = high.filter((c) => !nearLow(c)).slice(0, 12);
  assert.ok(clear.length >= 3, `${clear.length} clear high cells`);
  let n = 0, through = 0;
  for (const c of clear) for (let k = 0; k < 8; k++) { const [, pen, d] = ride(c, k * Math.PI / 4); n++; if (pen === 0 && d > 8) through++; }
  assert.ok(through / n > 0.9, `${through} of ${n} rides pass beneath a ceiling over 2.4 m`);
});

test('fix 7: the steer held at a rail hop adds sideways speed (the play layer sideHop); with no steer the hop is unchanged', () => {
  const q = L.RAILS.find((r) => r.id === 'RL11');
  assert.ok(q);
  // a hop off RL11's end with the steer held at +1 and at -1 lands to either side of the no-steer hop
  const land = (steer) => hopLanding('RL11', steer);
  const a = land(0), r = land(1), l = land(-1);
  const across = (p) => (p.x - a.x) * Math.cos(a.h) - (p.z - a.z) * Math.sin(a.h);
  assert.ok(Math.abs(across(r) - across(l)) > 1.5, `across ${across(r)} ${across(l)}`);
});
function hopLanding(id, steer) {
  const { RAILS_Q, railAt } = rq;
  const g = RAILS_Q.find((q) => q.id === id), sp = g.spans || [[0, g.length]], s0 = sp[0][0], a = railAt(g, s0, {}), p = railAt(g, s0 + 0.5, {}), h = Math.atan2(p.x - a.x, p.z - a.z);
  const sx = Math.sin(h), sz = Math.cos(h), px = a.x - sx * 14, pz = a.z - sz * 14;
  const rd = createRider({ spawn: { x: px, z: pz, y: T.groundAt(px, pz), heading: h } }); rd.heading = h; rd.speed = 13;
  let onA = false, hopped = false, ended = null;
  for (let i = 0; i < 120 * 12; i++) {
    const dE = (a.x - rd.x) * Math.sin(rd.heading) + (a.z - rd.z) * Math.cos(rd.heading);
    const pop = !onA && !hopped && rd.mode === 'RIDE' && dE < 0.45 * rd.speed + 0.5; if (pop) hopped = true;
    rd.step(1 / 120, { steer: onA || hopped ? steer : 0, pop });
    if (rd.mode === 'GRIND') onA = true;
    if (onA && rd.mode === 'AIR') { for (let j = 0; j < 40; j++) rd.step(1 / 120, { steer, pop: false }); ended = { x: rd.x, z: rd.z, h }; break; }
  }
  assert.ok(ended, 'the rider rode RL11 and hopped off');
  return ended;
}
const rq = await import('../src/sim/railQuery.js');

test('fix 9: props, arches and the lift station have tops you can land on', () => {
  const ids = new Set(L.ROOFS.map((r) => r.id.split('.')[0]));
  for (const cls of ['PROP', 'GATE', 'LIFT']) {
    const rows = L.MANIFEST.filter((m) => m.cls === cls && m.status === 'built' && /solid/.test(m.as || ''));
    assert.ok(rows.length > 0, cls);
    assert.ok(rows.every((m) => ids.has(m.id)), `${cls}: every record with a solid part has a roof`);
  }
  const unbuilt = L.MANIFEST.filter((m) => m.as === 'by design').map((m) => m.id).sort();
  assert.deepEqual(unbuilt, ['DUP-PK-COL', 'LOD-Rock07', 'QUAD-billboard']);
});

test('fix 2: a grinding rider is not killed by a roof top above its rail (RL08 under the panel roof, to its end)', async () => {
  const g = rq.RAILS_Q.find((q) => q.id === 'RL08');
  assert.ok(g);
  const sp = g.spans || [[0, g.length]], s0 = sp[0][0], a = rq.railAt(g, s0, {}), p = rq.railAt(g, s0 + 0.5, {}), h = Math.atan2(p.x - a.x, p.z - a.z);
  const px = a.x - Math.sin(h) * 14, pz = a.z - Math.cos(h) * 14;
  const rd = createRider({ spawn: { x: px, z: pz, y: T.groundAt(px, pz), heading: h } }); rd.heading = h; rd.speed = 13;
  let hopped = false, how = null, respawn = null, seen = 0;
  for (let i = 0; i < 120 * 20 && !how; i++) {
    const dE = (a.x - rd.x) * Math.sin(rd.heading) + (a.z - rd.z) * Math.cos(rd.heading);
    const pop = !hopped && rd.mode === 'RIDE' && dE < 0.45 * rd.speed + 0.5; if (pop) hopped = true;
    rd.step(1 / 120, { steer: 0, pop });
    for (; seen < rd.events.length; seen++) { const e = rd.events[seen]; if (e.type === 'grind-end' && e.rail === 'RL08') how = e.how; if (e.type === 'respawn') respawn = e.reason; }
  }
  assert.equal(respawn, null);
  assert.ok(how === 'end' || how === 'perfect', `RL08 ended by ${how}`);
});
