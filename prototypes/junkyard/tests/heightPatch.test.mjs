// D8 (PLAN 15, E2): the 10 timber pads as height patches. At every finite cell centre the built top equals the stored value (0.001 m).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.JJ_MAP = 'glacier';
const G = await import('../src/park/layout/glacier/index.js');
const T = await import('../src/park/terrain.js');
const H = await import('../src/park/heightfield.js');
const { patchTopAt, makePatch } = await import('../src/park/heightPatch.js');
const { readNpz } = await import('../tools/glacier/npz.mjs');
const SPEC = JSON.parse(fs.readFileSync(new URL('../src/park/layout/glacier/data/feature_spec.json', import.meta.url), 'utf8'));
const NPZ = process.env.GLACIER_GEOM_NPZ || '/mnt/project-files/glacier-faithful/feature_spec_geom.npz';
const geom = fs.existsSync(NPZ) ? readNpz(NPZ) : null;
const PADS = ['LB1', 'LB2', 'LB3', 'LB4', 'LB6', 'LB7', 'LB8', 'LB9', 'LB14', 'MB7'];
const out = [];
const world = H.mapToWorld ? H.mapToWorld : null;

test('E2: 10 patches, 26,460 cells, built for the 10 derived timber pads, all approx', () => {
  assert.equal(G.PATCH_SURFACES.length, 10);
  assert.deepEqual(G.PATCH_SURFACES.map((p) => p.id).sort(), [...PADS].sort());
  assert.equal(G.PATCH_SURFACES.reduce((s, p) => s + p.ns * p.nt, 0), 26460);
  for (const id of PADS) { const m = G.MANIFEST.find((r) => r.id === id); assert.ok(m.approx && m.status === 'built', id); }
  assert.equal(G.BUILT.MESH_SURFACES.length, 187); // 184 + the 3 snow meshes under timber
});

test('E2: NaN cells contribute nothing; outside is -Infinity', () => {
  const p = makePatch({ id: 't', ox: 0, oz: 0, fx: 1, fz: 0, lx: 0, lz: 1, s0: 0, t0: 0, ds: 1, dt: 1, ns: 2, nt: 2, y: new Float32Array([1, NaN, 1, 1]) });
  assert.equal(patchTopAt(p, 0.5, 0.5), 1);
  assert.equal(patchTopAt(p, 0.5, 1.5), -Infinity); // nearest centre is NaN
  assert.equal(patchTopAt(p, 1.0, 1.0), 1); // between centres: the NaN corner is left out
  assert.equal(patchTopAt(p, -3, 0), -Infinity);
});

for (const id of PADS) {
  test(`E2 ${id}: built top at every finite cell centre equals the stored value to 0.001 m; groundAt >= it`, { skip: !geom }, () => {
    const rec = SPEC.features.find((r) => r.id === id), hf = rec.geometry.heightfield;
    const y = geom.get(hf.key), [ns, nt] = hf.shape;
    const [fx, fz] = hf.forward_xz, [cx, cz] = hf.centre_xz;
    let n = 0, worst = 0, under = 0;
    for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
      const v = y.data[i * nt + j];
      if (!Number.isFinite(v)) continue;
      const s = hf.origin_s + (i + 0.5) * hf.ds, t = hf.origin_t + (j + 0.5) * hf.dt;
      const wx = cx + s * fx - t * fz, wz = cz + s * fz + t * fx; // world, t to the LEFT
      const mp = H.worldToMap(wx, wz, [0, 0]);
      const top = T.patchTopOf(id, mp[0], mp[1]) + H.HF.y0;
      worst = Math.max(worst, Math.abs(top - v)); n++;
      if (T.groundAt(mp[0], mp[1]) + H.HF.y0 < v - 0.001) under++;
    }
    out.push({ id, n, worst });
    assert.ok(n > 0);
    assert.ok(worst <= 0.001, `${id}: worst ${worst}`);
    assert.equal(under, 0, `${id}: ${under} cells where groundAt is under the patch`);
  });
}
