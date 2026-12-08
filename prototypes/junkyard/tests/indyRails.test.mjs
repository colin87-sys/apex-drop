// 540 INDY C7: every capsule of every rail chain is in the built rail; lengths match the spec.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.JJ_MAP = 'indy540';
const L = await import('../src/park/layout.js');
const SPEC = JSON.parse(fs.readFileSync(new URL('../src/park/layout/indy540/data/feature_spec.json', import.meta.url), 'utf8'));
const rl = SPEC.features.filter((r) => r.cls === 'RL');
const hyp = Math.hypot;

test('29 chains, 108 capsules: every a/b end is within 0.003 m of a control point, radius kept, order kept', () => {
  assert.equal(rl.length, 29); assert.equal(L.RAILS.length, 29);
  let nseg = 0;
  for (const r of rl) {
    const ch = r.chains[0], rail = L.RAILS.find((x) => x.id === r.id);
    assert.ok(rail, r.id);
    let k = 0;
    for (const sg of ch.segments) {
      nseg++;
      for (const e of [sg.a_map, sg.b_map]) {
        let found = -1;
        for (let i = k; i < rail.pts.length; i++) if (hyp(rail.pts[i][0] - e[0], rail.pts[i][1] - e[1], rail.pts[i][2] - e[2]) < 0.003) { found = i; break; }
        assert.ok(found >= 0, `${r.id}: end not found in order`);
        k = found;
      }
      assert.ok(Math.abs(rail.rs[0] - sg.radius_m) < 1e-6);
    }
    assert.ok(Math.abs(rail.r - ch.segments[0].radius_m) < 1e-6);
  }
  assert.equal(nseg, 108);
});

test('built length (including the bridged gaps) equals length_with_gaps_m within 0.001', () => {
  for (const r of rl) {
    const rail = L.RAILS.find((x) => x.id === r.id), want = r.chains[0].length_with_gaps_m;
    const len = rail.pts.slice(1).reduce((s, p, i) => s + hyp(p[0] - rail.pts[i][0], p[1] - rail.pts[i][1], p[2] - rail.pts[i][2]), 0);
    assert.ok(Math.abs(len - want) < 0.001 + 1e-3 * 0, `${r.id}: built ${len.toFixed(4)} spec ${want}`);
  }
});
