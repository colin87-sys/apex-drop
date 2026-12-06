// Glacier faithful rebuild, step 1: the data files and the map frame (PLAN 3.2, 3.3, 7.1). Pure data and pure maths.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';

process.env.JJ_MAP = 'glacier';
const H = await import('../src/park/heightfield.js');
const D = await import('../src/park/layout/glacier/data/features.real.js');
const SPEC = JSON.parse(fs.readFileSync(new URL('../src/park/layout/glacier/data/feature_spec.json', import.meta.url), 'utf8'));

test('data: the decoded heightfield is the native raster, sample for sample (P1d)', () => {
  const s = H.samples();
  const sha = (u) => crypto.createHash('sha256').update(Buffer.from(u.buffer, u.byteOffset, u.byteLength)).digest('hex');
  assert.equal(H.HF.nx, 2868); assert.equal(H.HF.nz, 1740);
  assert.equal(H.HF.x0, 2199.21875); assert.equal(H.HF.spacing, 0.9765625); assert.equal(H.HF.z0, -3500);
  assert.equal(s.length, 2868 * 1740);
  // terrain.source_native.sample_sha256 and terrain.source_2m.sample_sha256 of feature_spec.json v3
  assert.equal(sha(s), '66e026e670d956e725ce3c33edbcc5db304212046e4518e93c0aa7d9facaed02');
  const h2 = new Uint16Array(1434 * 870);
  for (let j = 0; j < 870; j++) for (let i = 0; i < 1434; i++) h2[j * 1434 + i] = s[2 * j * 2868 + 2 * i];
  assert.equal(sha(h2), 'c824d3c1dc0f509775e63e3297cb430418ce9254fe7e5748d396a6fc32645c76');
});

test('terrain: P1 every stored sample is reproduced (baseAt + 839.84), and P1e the 505 fence posts sit on it', async () => {
  const s = H.samples(), p = [0, 0]; // baseAt on the glacier is hfAt (terrain.js: HEIGHTFIELD.at), read here without building the layout
  let worst = 0;
  for (let j = 0; j < 1740; j += 3) for (let i = 0; i < 2868; i += 3) {
    const x = H.HF.x0 + i * H.HF.spacing, z = H.HF.z0 + j * H.HF.spacing;
    worst = Math.max(worst, Math.abs(H.elevationAtWorld(x, z) - H.HF.y0 + H.HF.y0 - s[j * 2868 + i] * H.HF.scale));
  }
  assert.ok(worst <= 0.002, `P1 worst ${worst}`);
  const d = [];
  for (const f of SPEC.features) if (f.cls === 'FENCE') for (const q of f.posts) {
    H.worldToMap(q[0], q[2], p);
    d.push(Math.abs(q[1] - (H.hfAt(p[0], p[1]) + H.HF.y0)));
  }
  assert.equal(d.length, 505);
  d.sort((a, b) => a - b);
  const med = d[252], p90 = d[Math.floor(0.9 * d.length)];
  assert.ok(med <= 0.02 && p90 <= 0.05, `P1e median ${med} p90 ${p90}`);
  H.worldToMap(0, 0, p); // ground at the map origin is py +0.14 to 0.01 (plan D1: +0.14, was 0.01)
  const g = H.hfAt(0, 0);
  assert.ok(g >= 0.13 && g <= 0.15, `ground at the map origin ${g}`);
});

test('data: the inflate decoder matches zlib on varied input', async () => {
  const zlib = await import('node:zlib');
  const { inflateZlib } = await import('../src/park/inflate.js');
  const a = new Uint8Array(100000);
  let x = 12345;
  for (let i = 0; i < a.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; a[i] = i % 7 === 0 ? x >> 16 & 255 : (i >> 3) & 15; }
  for (const level of [0, 1, 6, 9]) assert.deepEqual(Buffer.from(inflateZlib(zlib.deflateSync(a, { level }), a.length)), Buffer.from(a), `level ${level}`);
});

test('frame: map -> world -> map is the identity; every record\'s map position is reproduced from its world position', () => {
  const o = [0, 0], p = [0, 0];
  for (const [px, pz] of [[0, 0], [10, 20], [-700, 1600], [300, 1700]]) { H.mapToWorld(px, pz, o); H.worldToMap(o[0], o[1], p); assert.ok(Math.hypot(p[0] - px, p[1] - pz) < 1e-3); } // the plan's two formula sets are inverses to the rounding of u, r (2e-5 m at 1.7 km)
  let n = 0, worst = 0;
  for (const f of SPEC.features) {
    if (!f.map || !f.pos) continue;
    H.worldToMap(f.pos[0], f.pos[2], p);
    worst = Math.max(worst, Math.hypot(p[0] - f.map[0], p[1] - f.map[1]), Math.abs(f.pos[1] - H.HF.y0 - f.map[2]));
    n++;
  }
  assert.ok(n > 400);
  assert.ok(worst < 0.02, `worst ${worst}`);
});

test('frame: the lift top is the origin, the bottom station is at pz 1628.54 and py -694.81; no mirror', () => {
  const top = SPEC.features.find((f) => f.id === 'LS0' || f.kind === 'lift_station');
  assert.ok(top);
  const lifts = SPEC.features.filter((f) => f.cls === 'LIFT' && f.kind === 'lift_station');
  assert.equal(lifts.length, 2);
  const mp = lifts.map((f) => f.map).sort((a, b) => a[1] - b[1]);
  assert.ok(Math.abs(mp[0][0]) < 0.02 && Math.abs(mp[0][1]) < 0.02);
  assert.ok(Math.abs(mp[1][1] - 1628.54) < 0.02 && Math.abs(mp[1][2] + 696.76) < 0.02, JSON.stringify(mp));
  // the plan's 694.8 m drop is the terrain's: the heightmap under the two stations
  assert.ok(Math.abs(H.hfAt(0, 1628.54) + 694.81) < 0.1 && Math.abs(H.hfAt(0, 0) - 0.14) < 0.01, `${H.hfAt(0, 1628.54)}`); // D1: the corrected origin puts the terrain 0.14 m above the lift top (was 0.01));
  // the start marker is on +px, the rider's right
  assert.ok(SPEC.features.find((f) => f.id === 'SBX_START').map[0] > 100);
});

test('heightfield: exact at stored samples (to float rounding); Catmull-Rom between; bilinear switch', () => {
  const p = [0, 0];
  let worst = 0;
  for (let k = 0; k < 4000; k++) {
    const i = 3 + (k * 37) % 1420, j = 3 + (k * 101) % 860;
    const x = H.HF.x0 + i * H.HF.spacing, z = H.HF.z0 + j * H.HF.spacing;
    worst = Math.max(worst, Math.abs(H.elevationAtWorld(x, z) - H.sampleAt(i, j)));
  }
  assert.ok(worst < 1e-6, `worst ${worst}`);
  H.worldToMap(2900, -2900, p);
  const hc = H.hfAt(p[0], p[1]);
  H.HF_CFG.INTERP = 'bilinear';
  const hb = H.hfAt(p[0], p[1]);
  H.HF_CFG.INTERP = 'bicubic';
  assert.ok(Math.abs(hc - hb) < 1.2);
});

test('data: the spec is whole: 461 records, 110 stamps, the counts of the plan (D2)', () => {
  assert.equal(D.FEATURES.length, 461);
  assert.equal(D.STAMPS.length, 110);
  assert.equal(SPEC.features.length, 461);
  assert.match(SPEC.version, /v3/);
  const byClass = {}, byGrade = {};
  for (const f of D.FEATURES) { byClass[f.cls] = (byClass[f.cls] || 0) + 1; byGrade[f.grade] = (byGrade[f.grade] || 0) + 1; }
  assert.deepEqual(byClass, SPEC.counts_by_class);
  assert.deepEqual(byGrade, SPEC.grade_totals);
  assert.deepEqual(byGrade, { EXACT: 372, 'POSITION-ONLY': 72, DERIVED: 17 });
  const byBoth = {};
  for (const f of D.FEATURES) byBoth[`${f.cls}/${f.grade}`] = (byBoth[`${f.cls}/${f.grade}`] || 0) + 1;
  assert.deepEqual(byBoth, D.COUNTS);
  assert.equal(D.COUNTS['PK/EXACT'], 90);
  assert.equal(D.BOARDERCROSS.gates.length, 14);
  assert.ok(D.PHYSICS && typeof D.PHYSICS === 'object');
  // the bulky keys are gone, the rest of every record is the spec's
  for (const f of D.FEATURES) {
    assert.ok(!('v2_values' in f));
    if (f.geometry) for (const k of Object.keys(f.geometry)) assert.ok(!k.startsWith('centreline_') && !k.startsWith('lip_cross_'), `${f.id} ${k}`);
    for (const c of f.chains || []) { assert.ok(!('polyline' in c)); assert.ok(c.polyline_map, f.id); if (c.role === 'leg' && c.section) assert.ok(!('hull_uv' in c.section)); }
  }
  assert.equal(JSON.stringify(D.FEATURES.find((f) => f.id === 'LK2').takeoff), JSON.stringify(SPEC.features.find((f) => f.id === 'LK2').takeoff));
  assert.equal(D.PREFABS, undefined);
});

test('data: 61 meshes and 10 patches decode to the bytes the generator hashed (D2)', async () => {
  const { MESHES, PATCHES } = await import('../src/park/layout/glacier/data/meshes.js');
  const { inflateZlib } = await import('../src/park/inflate.js');
  const sha = (u) => crypto.createHash('sha256').update(u).digest('hex');
  const dec = (b64, n) => { const b = Buffer.from(b64, 'base64'); return inflateZlib(new Uint8Array(b.buffer, b.byteOffset, b.length), n); };
  const keys = Object.keys(MESHES);
  assert.equal(keys.length, 61);
  let nv = 0, nt = 0, wide = 0;
  for (const k of keys) {
    const m = MESHES[k];
    const v = dec(m.v, m.nv * 12), f = dec(m.f, m.nt * 3 * (m.wide ? 4 : 2));
    assert.equal(sha(v), m.sha_v, `${k} vertices`); assert.equal(sha(f), m.sha_f, `${k} indices`);
    // every index is a vertex
    const idx = m.wide ? new Uint32Array(f.buffer, f.byteOffset, m.nt * 3) : new Uint16Array(f.buffer, f.byteOffset, m.nt * 3);
    let mx = 0; for (const i of idx) if (i > mx) mx = i;
    assert.ok(mx < m.nv, k);
    nv += m.nv; nt += m.nt; wide += m.wide ? 1 : 0;
  }
  assert.equal(nv, 53581); assert.equal(nt, 81331);
  // every mesh a record names exists
  for (const r of SPEC.features) for (const p of r.mesh_parts || []) assert.ok(MESHES[p.mesh], `${r.id} ${p.mesh}`);
  const ids = Object.keys(PATCHES);
  assert.deepEqual(ids.sort(), ['LB1', 'LB14', 'LB2', 'LB3', 'LB4', 'LB6', 'LB7', 'LB8', 'LB9', 'MB7']);
  let cells = 0, finite = 0;
  for (const id of ids) {
    const p = PATCHES[id], y = dec(p.y, p.ns * p.nt * 4);
    assert.equal(sha(y), p.sha_y, id);
    const f = new Float32Array(y.buffer, y.byteOffset, p.ns * p.nt);
    for (const q of f) if (Number.isFinite(q)) finite++;
    cells += p.ns * p.nt;
    assert.equal(p.ds, 0.25); assert.equal(p.dt, 0.25);
  }
  assert.equal(cells, 26460);
  assert.ok(finite > 0 && finite < cells); // NaN kept
  assert.equal(finite, ids.reduce((t, id) => t + SPEC.features.find((r) => r.id === id).geometry.heightfield.cells_with_surface, 0));
});
