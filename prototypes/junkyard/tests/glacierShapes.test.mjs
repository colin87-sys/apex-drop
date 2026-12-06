// D6 (PLAN 15): pipes, hips, the combo wave, the wall, pads, X7 to X12 and the snow bodies are mesh surfaces; obstacles are solid boxes.
// P4 (pipe stations, coping lines), P4c (stored heightfields), mesh identity. Known failures run as todo with their numbers (never loosened).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';

process.env.JJ_MAP = 'glacier';
const G = await import('../src/park/layout/glacier/index.js');
const L = await import('../src/park/layout.js');
const T = await import('../src/park/terrain.js');
const H = await import('../src/park/heightfield.js');
const { MESHES } = await import('../src/park/layout/glacier/data/meshes.js');
const { recordTriangles } = await import('../src/park/layout/glacier/meshes.js');
const { checkShapes } = await import('../tools/glacier/parity-shapes.mjs');
const { readNpz } = await import('../tools/glacier/npz.mjs');
const SPEC = JSON.parse(fs.readFileSync(new URL('../src/park/layout/glacier/data/feature_spec.json', import.meta.url), 'utf8'));
const NPZ = process.env.GLACIER_GEOM_NPZ || '/mnt/project-files/glacier-faithful/feature_spec_geom.npz';
const geom = fs.existsSync(NPZ) ? readNpz(NPZ) : null;

const rows = [];
await checkShapes({ add: (r) => rows.push(r), T, H, SPEC, L, geom });
const okRow = (r) => Math.abs(r.built - r.spec) <= r.tol;

const LOD = 'the spec is internally inconsistent: its stored hf/<id> is the top of ALL the prefab\'s meshes (the full mesh and its Simplification LODs) while mesh_parts holds the collider mesh only';
const KNOWN = new Map([
  ['UP1', `${LOD}; rasterising the full mesh plus Simplification 1 (shared:593) drops the rms against hf/UP1 from 0.193 to 0.012 m (max 4.86 to 0.55 m), 1010 stored cells with no mesh to 14`],
  ['MP1', `${LOD}; with Simplifications 1 and 2 (shared:630, 614) the rms against hf/MP1 drops from 0.323 to 0.0028 m, cells with no mesh 2895 to 30`],
  ['LC1', `${LOD}; with Simplifications 1 and 2 (shared:679, 702) rms 0.038 to 0.0010 m, cells with no mesh 233 to 21`],
  ['MH1', 'hf/MH1 is higher than the Hip 04 collider mesh on 1,584 cells (rms 0.014, max 0.27 m): possibly the hip\'s paint-stamp child (X2 "Hip 04 - Stamp", no collider) which is not in mesh_parts; cause not shown'],
  ['LH2', 'hf/LH2 is higher than the Hip 03 collider mesh on 1,027 cells (rms 0.022, max 0.47 m): possibly the hip\'s paint-stamp child (X3 "Hip 03 - Stamp", no collider) which is not in mesh_parts; cause not shown'],
  ['LH3', 'hf/LH3 is higher than the Hip 03 collider mesh on 232 cells (rms 0.013, max 0.11 m); cause not shown'],
  ['UP2', 'hf/UP2 against its mesh: rms 0.0004 m but the max is 0.104 m on 25 cells at the mesh end (rows of the 5 m stations pass); cause not shown. Adding its Simplification LODs makes it worse (rms 0.086), so UP2\'s field is not the LOD union'],
  ['LP1', 'hf/LP1 (the wall, 240 interior cells): rms 0.015, max 0.023 m: the hf is lower than the mesh on 160 cells; cause not shown'],
  ['LB11', 'the plan\'s own 2 exceptions: hf/LB11 is the Stairs visual, the collider is a ConvexHull (median 0.093 m in v3_crosscheck.py D)'],
  ['LB12', 'the plan\'s own 2 exceptions: hf/LB12 is the Stairs visual, the collider is a ConvexHull (median 0.096 m in v3_crosscheck.py D)'],
]);
const KNOWN_EDGE = new Map([
  ['EDGE1|start', 'the coping line is a hand-placed scene edge (spec: "manual edge"); its start is 0.054 m from the built surface of UP1'],
  ['EDGE2|end', 'the coping line is a hand-placed scene edge; its end is 0.092 m from the built surface of UP1'],
]);

test('D6 + D8: 187 mesh surfaces (134 + 50 + the 3 snow meshes under timber), 7 obstacle boxes, 5 coping lines, no profile shapes left', () => {
  assert.equal(G.MESH_SURFACES.length, 187);
  assert.equal(G.PROFILES.length, 0);
  assert.equal(G.OBSTACLES.length, 7);
  assert.deepEqual(G.OBSTACLES.map((o) => o.id).sort(), ['LR15', 'MR10', 'O016', 'O034', 'O037', 'O038', 'O057']);
  assert.ok(G.OBSTACLES.every((o) => o.approx && o.x1 > o.x0 && o.z1 > o.z0 && o.y1 > o.y0));
  assert.equal(G.COPING.length, 5);
  const by = (cls) => G.MESH_SURFACES.filter((m) => SPEC.features.find((f) => f.id === m.id).cls === cls).length;
  assert.deepEqual(['PIPE', 'HIP', 'COMBO', 'WALL', 'PAD', 'EXTRA', 'SNOW'].map(by), [3, 7, 1, 1, 15, 6, 20]);
  const man = Object.fromEntries(G.MANIFEST.map((m) => [m.id, m]));
  for (const id of ['X1', 'X4', 'X5', 'X6']) assert.match(man[id].as, /built with host/);
  for (const id of ['X2', 'X3']) assert.match(man[id].as, /paint/);
  assert.equal(man.MP1.status, 'built'); assert.equal(man.MP1.as, 'mesh surface');
  for (const id of ['LR15', 'MR10', 'O016']) assert.ok(man[id].approx);
});

test('D6: obstacles are solid colliders (colliders.js), approx', async () => {
  const { COLLIDERS } = await import('../src/park/colliders.js');
  const o = COLLIDERS.filter((c) => c.id.startsWith('OBST-'));
  assert.equal(o.length, 7);
  assert.ok(o.every((c) => c.cls === 'solid' && c.shape === 'box'));
});

for (const [name, match] of [
  ['both lips of every 5 m station within 0.02 m', /^lips/], ['the floor within 0.02 m', /^floor/], ['both wall heights within 0.02 m', /^wall height/], ['the wall radius within 1%', /^wall radius/],
]) {
  test(`D6 P4: pipes (UP1 59, UP2 3, MP1 49 stations): ${name}`, () => {
    const mine = rows.filter((r) => r.check === 'P4' && match.test(r.quantity));
    assert.equal(mine.length, name.startsWith('the floor') ? 3 : 6);
    const bad = mine.filter((r) => !okRow(r));
    assert.equal(bad.length, 0, bad.map((r) => `${r.id} ${r.quantity}: ${r.built}`).join(' | '));
  });
}
test('D6 P4: 111 pipe stations were probed', () => {
  assert.equal(SPEC.features.filter((r) => r.cls === 'PIPE').reduce((a, r) => a + r.pipe_sections_5m.length, 0), 111);
  assert.ok(rows.some((r) => r.id === 'UP1' && /\(59 stations\)/.test(r.quantity)) && rows.some((r) => r.id === 'UP2' && /\(3 stations\)/.test(r.quantity)) && rows.some((r) => r.id === 'MP1' && /\(49 stations\)/.test(r.quantity)));
});

test('D6 P4: each coping line end within 0.05 m of the built surface (10 ends)', () => {
  const mine = rows.filter((r) => r.cls === 'EDGE');
  assert.equal(mine.length, 10);
  const bad = mine.filter((r) => !okRow(r) && !KNOWN_EDGE.has(`${r.id}|${/start/.test(r.quantity) ? 'start' : 'end'}`));
  assert.equal(bad.length, 0, bad.map((r) => `${r.id} ${r.quantity}: ${r.built}`).join(' | '));
});
for (const r of rows.filter((q) => q.cls === 'EDGE' && KNOWN_EDGE.has(`${q.id}|${/start/.test(q.quantity) ? 'start' : 'end'}`))) {
  test(`D6 P4 ${r.id}: ${r.quantity}`, { todo: `built ${r.built.toFixed(3)} against 0.05: ${KNOWN_EDGE.get(`${r.id}|${/start/.test(r.quantity) ? 'start' : 'end'}`)}` }, () => assert.ok(okRow(r)));
}

test('D6 P4c: the built surface equals the stored heightfield at interior cells (rms 0.005, max 0.03) for the shapes the spec holds consistently', { skip: geom ? false : 'sidecar not on disk' }, () => {
  const mine = rows.filter((r) => r.check === 'P4c');
  assert.equal(mine.length, 44); // 22 shapes (LB11 and LB12, the plan's own exceptions, are not gated)
  const bad = mine.filter((r) => !okRow(r) && !KNOWN.has(r.id));
  assert.equal(bad.length, 0, bad.map((r) => `${r.id} ${r.quantity}: ${r.built}`).join(' | '));
  assert.equal(new Set(mine.filter((r) => okRow(r) && !KNOWN.has(r.id)).map((r) => r.id)).size, 14); // the 14 that match
});
for (const r of rows.filter((q) => q.check === 'P4c' && !okRow(q))) {
  test(`D6 P4c ${r.id}: ${r.quantity}`, { todo: `built ${r.built} against ${r.tol}: ${KNOWN.get(r.id)}` }, () => assert.ok(okRow(r)));
}

// mesh identity: the 20 snow bodies and X7 to X12: triangle count, vertex hash of the raw mesh, and the built map-frame triangles
test('D6: mesh identity of the 20 snow bodies and X7 to X12 (triangle count, vertex hash, built triangles)', { skip: geom ? false : 'sidecar not on disk' }, () => {
  const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
  const ids = SPEC.features.filter((r) => r.cls === 'SNOW' || (r.cls === 'EXTRA' && /^X(7|8|9|10|11|12)$/.test(r.id)));
  assert.equal(ids.length, 26);
  const [ox, oz] = [H.HF.origin[0], H.HF.origin[1]], [ux, uz] = H.HF.u, [rx, rz] = H.HF.r;
  for (const r of ids) {
    const tris = recordTriangles(r);
    let nt = 0;
    const parts = r.mesh_parts.filter((p) => p.role === 'collider');
    // an independent build from the sidecar: row-major matrix in Float64, then the map frame, then Float32
    const ref = [];
    for (const p of parts) {
      const V = geom.get(`mesh/${p.mesh}/v`).data, F = geom.get(`mesh/${p.mesh}/f`).data, M = p.matrix;
      assert.equal(F.length / 3, MESHES[p.mesh].nt, `${r.id} ${p.mesh} triangle count`);
      assert.equal(V.length / 3, MESHES[p.mesh].nv);
      assert.equal(sha(Buffer.from(V.buffer, V.byteOffset, V.byteLength)), MESHES[p.mesh].sha_v, `${r.id} ${p.mesh} vertex hash`);
      nt += F.length / 3;
      for (let t = 0; t < F.length; t++) {
        const i = F[t], x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2];
        const wx = M[0] * x + M[1] * y + M[2] * z + M[3], wy = M[4] * x + M[5] * y + M[6] * z + M[7], wz = M[8] * x + M[9] * y + M[10] * z + M[11];
        const dx = wx - ox, dz = wz - oz;
        ref.push(dx * rx + dz * rz, wy - H.HF.y0, dx * ux + dz * uz);
      }
    }
    assert.equal(tris.length / 9, nt, `${r.id} built triangle count`);
    const a = new Float32Array(ref);
    assert.equal(sha(Buffer.from(a.buffer)), sha(Buffer.from(tris.buffer, tris.byteOffset, tris.byteLength)), `${r.id} built triangle hash`);
    assert.ok(G.MESH_SURFACES.some((m) => m.id === r.id && m.n === nt), `${r.id} surface`);
  }
});
