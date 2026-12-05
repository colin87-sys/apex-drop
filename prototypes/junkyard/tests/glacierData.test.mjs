// Glacier faithful rebuild, step 1: the data files and the map frame (PLAN 3.2, 3.3, 7.1). Pure data and pure maths.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';

const H = await import('../src/park/heightfield.js');
const D = await import('../src/park/layout/glacier/data/features.real.js');
const SPEC = JSON.parse(fs.readFileSync(new URL('../src/park/layout/glacier/data/feature_spec.json', import.meta.url), 'utf8'));

test('data: the decoded heightfield is the pack raster, sample for sample (P1d)', () => {
  const s = H.samples();
  assert.equal(s.length, 1434 * 870);
  assert.equal(crypto.createHash('sha256').update(Buffer.from(s.buffer, s.byteOffset, s.byteLength)).digest('hex'), SPEC.terrain.source_v1_full.sample_sha256);
  // the v2 corridor window equals the stored raster on its 915 x 375 samples (hash of that window)
  const c = SPEC.terrain.source_v2, i0 = Math.round((c.x_min - H.HF.x0) / H.HF.spacing), j0 = Math.round((c.z_min - H.HF.z0) / H.HF.spacing);
  const win = new Uint16Array(c.width * c.height);
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) win[j * c.width + i] = s[(j0 + j) * 1434 + i0 + i];
  assert.equal(crypto.createHash('sha256').update(Buffer.from(win.buffer)).digest('hex'), c.sample_sha256);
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
  assert.ok(Math.abs(H.hfAt(0, 1628.54) + 694.81) < 0.1 && Math.abs(H.hfAt(0, 0)) < 0.1, `${H.hfAt(0, 1628.54)}`);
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

test('data: the spec is whole: 436 records, 110 stamps, the counts of the plan', () => {
  assert.equal(D.FEATURES.length, 436);
  assert.equal(D.STAMPS.length, 110);
  assert.equal(SPEC.features.length, 436);
  assert.equal(D.COUNTS['PK/EXACT'], 75);
});
