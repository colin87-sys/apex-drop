// 540 INDY, step C3: the data files and the terrain read (PLAN C3). Pure data and pure maths.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';

process.env.JJ_MAP = 'indy540';
const H = await import('../src/park/heightfield.js');
const D = await import('../src/park/layout/indy540/data/features.real.js');
const { MESHES } = await import('../src/park/layout/indy540/data/meshes.js');
const SPEC = JSON.parse(fs.readFileSync(new URL('../src/park/layout/indy540/data/feature_spec.json', import.meta.url), 'utf8'));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

test('data: the decoded raster is the native crop, sample for sample: SHA, size and the 1200/32766 scale', () => {
  const s = H.samples(), M = SPEC.terrain.meta;
  assert.equal(H.HF.nx, 1886); assert.equal(H.HF.nz, 1210); assert.equal(s.length, M.samples); assert.equal(s.length, 2282060);
  assert.equal(H.HF.x0, -2200.1953125); assert.equal(H.HF.z0, 339.84375); assert.equal(H.HF.spacing, 0.9765625);
  assert.equal(sha(Buffer.from(s.buffer, s.byteOffset, s.byteLength)), M.sha256_le_u16);
  assert.equal(H.HF.sha256, M.sha256_le_u16);
  assert.equal(H.HF.scale, 1200 / 32766);
  assert.equal(H.HF_CFG.INTERP, 'tri'); assert.equal(H.HF_CFG.DIAG, 'a');
});

test('terrain: the engine read reproduces every 3rd stored sample to 0.002 m, and the triangle read is the collider\'s', () => {
  const s = H.samples();
  let worst = 0;
  for (let j = 0; j < H.HF.nz; j += 3) for (let i = 0; i < H.HF.nx; i += 3) {
    const x = H.HF.x0 + i * H.HF.spacing, z = H.HF.z0 + j * H.HF.spacing;
    worst = Math.max(worst, Math.abs(H.elevationAtWorld(x, z) - s[j * H.HF.nx + i] * H.HF.scale));
  }
  assert.ok(worst <= 0.002, `worst ${worst}`);
  // between samples: the two triangles of the diagonal (i, j)-(i + 1, j + 1): the centre of a cell on the diagonal is the mean of its two ends
  const i = 400, j = 300, k = j * H.HF.nx + i;
  const xc = H.HF.x0 + (i + 0.5) * H.HF.spacing, zc = H.HF.z0 + (j + 0.5) * H.HF.spacing;
  assert.ok(Math.abs(H.elevationAtWorld(xc, zc) - (s[k] + s[k + H.HF.nx + 1]) / 2 * H.HF.scale) < 1e-9);
});

test('terrain: the registration objects (12 flags and 112 fence poles) stand on the engine read within the extraction numbers', () => {
  const flags = D.FEATURES.filter((r) => r.cls === 'FLAG').map((r) => r.pos);
  const poles = D.FEATURES.filter((r) => r.cls === 'FENCE').flatMap((r) => r.misc.poles.map((p) => p.pos));
  assert.equal(flags.length, 12); assert.equal(poles.length, 112);
  const dy = (arr) => arr.map((p) => p[1] - H.elevationAtWorld(p[0], p[2]));
  const med = (a) => { const b = a.map(Math.abs).sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  assert.ok(med(dy(flags)) <= 0.02, `flags median ${med(dy(flags))}`);
  assert.ok(med(dy(poles)) <= 0.001, `poles median ${med(dy(poles))}`); // the 112 poles prove 32766: dy -5e-6 (std 2e-5)
});

test('features: record and class counts equal the spec', () => {
  assert.equal(D.FEATURES.length, SPEC.features.length); assert.equal(D.FEATURES.length, 256);
  const by = {};
  for (const r of D.FEATURES) by[r.cls] = (by[r.cls] || 0) + 1;
  assert.deepEqual(by, SPEC.counts_by_class); assert.deepEqual(D.COUNTS_BY_CLASS, SPEC.counts_by_class); assert.deepEqual(D.COUNTS, SPEC.counts);
  assert.equal(D.FEATURES.filter((r) => r.rideable).length, SPEC.rideable.N); // 118 rideable (live, duplicates excluded)
  const grade = {};
  for (const r of D.FEATURES) if (r.rideable) grade[r.grade] = (grade[r.grade] || 0) + 1;
  assert.deepEqual(grade, { EXACT: 118 }); // the 24 pillows and 10 rocks are EXACT since their hulls are PhysX 4.1.2's own cook (cook_request/COOKED_NOTE.md)
  assert.deepEqual(D.FRAME, SPEC.frame);
});

test('meshes: every mesh decodes to its hashed bytes and every collider part names a mesh that exists', () => {
  const raw = (b64) => zlib.inflateSync(Buffer.from(b64, 'base64'));
  for (const [k, m] of Object.entries(MESHES)) {
    assert.equal(sha(raw(m.v)), m.sha_v, k); assert.equal(sha(raw(m.f)), m.sha_f, k);
    assert.equal(raw(m.v).length, m.nv * 12, k); assert.equal(raw(m.f).length, m.nt * 3 * (m.wide ? 4 : 2), k);
  }
  let n = 0;
  for (const r of D.FEATURES) for (const p of r.parts) {
    if (p.shape === 'mesh' || p.shape === 'hull') { const k = p.shape === 'hull' ? p.hull : p.mesh; assert.ok(MESHES[k], `${r.id}: ${k}`); n++; }
  }
  assert.ok(n > 150);
});
