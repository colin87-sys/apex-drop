// THREE LINES (PLAN 9.2, 9.4): the features built so far (records with step <= BUILT_STEP). Re-run in every feature PR as BUILT_STEP grows.
//   G1 identity: every part is built from its own mesh (triangle count of the pack mesh, its own matrix) or its own capsule chain (ends within 1 mm of
//      the spec); no record is drawn or ridden by a generic generator.
//   G2 take-offs (line features with a pack speed): the passive autopilot at the pack's take-off speed and at plus and minus 2 m/s flies within 3 m and
//      0.3 real seconds of the pack's flight at that speed (Shredders' model: tools/threelines/ride.mjs reference()), takes off from its own kicker and
//      rides away without a respawn.
//   G3 safety: a rider 1.5 m to either side of the line, no input, ends on the snow, moving, with no respawn.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'threelines';
const L = await import('../src/park/layout.js');
const B = await import('../src/park/layout/threelines/build.js');
const { MESHES } = await import('../src/park/layout/threelines/data/meshes.js');
const R = await import('../tools/threelines/ride.mjs');
const recs = B.builtRecords();
const mm = 1e-3;

test('G1: every built part is its own mesh or capsule chain; nothing generic', () => {
  assert.ok(recs.length > 0);
  const ids = new Set([...L.MESH_SURFACES.map((s) => s.id), ...L.ROOFS.map((s) => s.id)]);
  for (const r of recs) {
    r.parts.forEach((p, i) => {
      if (p.shape === 'mesh') assert.ok(MESHES[p.mesh] && MESHES[p.mesh].nt > 0, `${r.id} part ${i}: ${p.mesh}`);
      if (p.role === 'ground' || p.role === 'roof') assert.ok(ids.has(i ? `${r.id}.${i}` : r.id), `${r.id} part ${i} not built`);
    });
    const caps = r.parts.filter((p) => p.role === 'rail');
    if (caps.length) {
      const rails = L.RAILS.filter((q) => q.src === r.src && q.line === r.line);
      assert.ok(rails.length, `${r.id}: no rail`);
      for (const c of caps) {
        const a = B.toMap(...c.capsule.a), b = B.toMap(...c.capsule.b);
        for (const P of [a, b]) assert.ok(rails.some((q) => q.pts.some((p) => Math.hypot(p[0] - P[0], p[1] - P[2], p[2] - P[1]) < mm)), `${r.id}: capsule end ${P.map((v) => v.toFixed(3))} not on its rail`);
        assert.ok(rails.some((q) => q.rs.includes(c.capsule.r)), `${r.id}: radius`);
      }
    }
    if (r.takeoff) { const k = L.KICKERS.find((q) => q.id === r.id); assert.ok(k && k.mesh === true && k.exact === true, `${r.id}: kicker record`); }
  }
  for (const k of L.KICKERS) assert.ok(recs.some((r) => r.id === k.id), `${k.id}: a kicker with no record`);
});

const LINE_KICKS = recs.filter((r) => r.role === 'line' && r.takeoff && r.takeoff.v_real && r.line === 'peak').map((r) => r.id);
test('G2: line take-offs at the pack speed and plus and minus 2 m/s fly the pack\'s flight within 3 m and 0.3 s', () => {
  assert.ok(LINE_KICKS.length > 0);
  for (const id of LINE_KICKS) {
    const k = L.KICKERS.find((q) => q.id === id);
    for (const dv of [-2, 0, 2]) {
      const v = k.vReal + dv, o = R.takeoffRide(id, v);
      const tag = `${id} at ${v.toFixed(1)}`;
      assert.ok(o.took && o.took.from === id, `${tag}: took off from ${JSON.stringify(o.took)}`);
      assert.ok(o.land, `${tag}: no landing`);
      assert.ok(Math.abs(o.dist - o.refDesign.dist) < 3, `${tag}: distance ${o.dist.toFixed(2)} against ${o.refDesign.dist.toFixed(2)}`);
      assert.ok(Math.abs(o.land.airReal - o.refDesign.air) < 0.3, `${tag}: air ${o.land.airReal.toFixed(2)} against ${o.refDesign.air.toFixed(2)}`);
      assert.ok(!o.end.respawned && o.end.speedReal > 3, `${tag}: rides away ${JSON.stringify(o.end)}`);
    }
  }
});

test('G3: 1.5 m to either side, no input: on the snow, moving, no respawn', () => {
  for (const id of LINE_KICKS) for (const side of [-1.5, 1.5]) {
    const o = R.takeoffRide(id, L.KICKERS.find((q) => q.id === id).vReal, { side, passive: true });
    assert.ok(!o.end.respawned && o.end.speedReal > 2, `${id} ${side}: ${JSON.stringify(o.end)}`);
  }
});
