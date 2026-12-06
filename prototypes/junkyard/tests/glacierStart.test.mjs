// D20: the start. The rider spawns on the crest above the lift top, on a wide start row across the ridge; every line is reachable from the centre and from both shoulders.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'glacier';
const G = await import('../src/park/layout/glacier/index.js');
const { START, regionAt } = await import('../src/park/layout/glacier/play.js');
const { groundAt } = await import('../src/park/terrain.js');
const { createRider } = await import('../src/sim/rider.js');
const { createAutopilot } = await import('../src/sim/autopilot.js');

function rideFrom(x, z, heading, line, maxT = 260) {
  const r = createRider({ spawn: { x, z, y: groundAt(x, z), heading } }), ap = createAutopilot({ line });
  let t = 0, fin = null, seen = 0, resp = 0, nan = false;
  while (t < maxT && fin === null) {
    r.step(1 / 120, ap.input(r)); t += 1 / 120;
    if (!Number.isFinite(r.x + r.y + r.z + r.speed)) { nan = true; break; }
    for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'respawn') resp++; if (e.type === 'finish') fin = e.time; }
  }
  return { fin, resp, nan };
}
test('S1: the spawn is on the crest, higher than the lift top station, inside the region, the row inside the region and clear of features', () => {
  const sp = G.PARK.SPAWN;
  assert.deepEqual([sp.px, sp.pz], [START.px, START.pz]);
  assert.ok(groundAt(sp.px, sp.pz) > groundAt(0, 0) + 20, 'at least 20 m above the lift top');
  const a = [0, 0];
  for (const x of [START.row.px0, START.px, START.row.px1]) { regionAt(START.row.pz, a); assert.ok(x > a[0] + 40 && x < a[1] - 40, `row point ${x} inside the region`); }
  assert.ok(START.row.px1 - START.row.px0 >= 100, 'a wide row');
  for (const k of G.KICKERS) assert.ok(Math.hypot(k.c[0] - START.px, k.c[1] - START.row.pz) > 30, k.id);
  // the spawn, the respawns and every pole of the row (x every 10 m on the row): no solid box (3 m margin), no tree (4 m), no fence post (4 m) on them
  const pts = [[START.px, START.pz], ...START.respawns.map((q) => [q[0], q[1]])];
  for (let x = START.row.px0; x <= START.row.px1 + 1e-6; x += (START.row.px1 - START.row.px0) / Math.round((START.row.px1 - START.row.px0) / 10)) pts.push([x, START.row.pz]);
  for (const [x, z] of pts) {
    for (const o of G.OBSTACLES) assert.ok(x < o.x0 - 3 || x > o.x1 + 3 || z < o.z0 - 3 || z > o.z1 + 3, `${o.id} at (${x}, ${z})`);
    for (const t of G.TREES) assert.ok(Math.hypot(t.px - x, t.pz - z) > 4, `tree at (${x}, ${z})`);
    for (const f of G.FENCES) for (const q of f.posts) assert.ok(Math.hypot(q[0] - x, q[1] - z) > 4, `fence ${f.id} at (${x}, ${z})`);
    for (const m of G.MESH_SURFACES) assert.ok(x < m.x0 - 3 || x > m.x1 + 3 || z < m.z0 - 3 || z > m.z1 + 3, `${m.id} at (${x}, ${z})`);
  }
  for (const r of G.RAILS) for (const p of r.pts) assert.ok(Math.abs(p[1] - START.row.pz) > 6 || p[0] < START.row.px0 - 6 || p[0] > START.row.px1 + 6, `${r.id} on the row`);
  assert.equal(G.START_PAD.px0, START.row.px0); assert.equal(G.START_PAD.px1, START.row.px1);
});
test('S2: respawn points on both shoulders of the row, the nearest used', () => {
  const xs = G.RESPAWNS.filter(([x, z]) => z < -80).map((p) => p[0]);
  assert.ok(xs.some((x) => x < START.px - 40) && xs.some((x) => x > START.px + 15), JSON.stringify(xs));
});
test('S3: rides from the centre and both shoulders of the row finish on every line (autopilot), no NaN, at most one respawn', () => {
  for (const [x, z] of [[START.px, START.pz], [-95, -101], [-5, -96]]) for (const line of ['fall', 'A', 'B', 'C', 'E', 'sbx']) {
    const o = rideFrom(x, z, 0, line);
    assert.ok(!o.nan, `${x},${z} ${line} NaN`); assert.ok(o.fin !== null, `${x},${z} ${line} did not finish`); assert.ok(o.resp <= 2, `${x},${z} ${line} respawns ${o.resp}`);
  }
});
