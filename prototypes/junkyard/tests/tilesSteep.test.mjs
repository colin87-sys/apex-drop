// D15: steep mesh faces (kicker sides 87 degrees, pipe walls 76 to 79, ice cliffs) are drawn on a quarter-metre grid inside split level-0 cells,
// so the drawn face stands within 0.3 m (plan) of the real one. Glacier only (PARAMS.steepQuarter); map 1's tiles are untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'glacier';
const TB = await import('../src/render/tilebuild.js');
const T = await import('../src/park/terrain.js');
const L = await import('../src/park/layout.js');

function lookup(t) {
  const P = t.position, I = t.index, tris = [], B = new Map(), key = (i, j) => i * 100000 + j;
  for (let k = 0; k < I.length; k += 3) {
    const a = I[k], b = I[k + 1], c = I[k + 2];
    const q = [P[a * 3], -P[a * 3 + 2], P[a * 3 + 1], P[b * 3], -P[b * 3 + 2], P[b * 3 + 1], P[c * 3], -P[c * 3 + 2], P[c * 3 + 1]];
    const n = tris.push(q) - 1;
    for (let i = Math.floor(Math.min(q[0], q[3], q[6]) / 2); i <= Math.floor(Math.max(q[0], q[3], q[6]) / 2); i++) for (let j = Math.floor(Math.min(q[1], q[4], q[7]) / 2); j <= Math.floor(Math.max(q[1], q[4], q[7]) / 2); j++) { const kk = key(i, j); (B.get(kk) || B.set(kk, []).get(kk)).push(n); }
  }
  return (x, z) => {
    let best = -Infinity;
    for (const n of B.get(key(Math.floor(x / 2), Math.floor(z / 2))) || []) {
      const q = tris[n], d = (q[4] - q[7]) * (q[0] - q[6]) + (q[6] - q[3]) * (q[1] - q[7]);
      const a = ((q[4] - q[7]) * (x - q[6]) + (q[6] - q[3]) * (z - q[7])) / d, b = ((q[7] - q[1]) * (x - q[6]) + (q[0] - q[6]) * (z - q[7])) / d, c = 1 - a - b;
      if (a >= -1e-9 && b >= -1e-9 && c >= -1e-9) best = Math.max(best, a * q[2] + b * q[5] + c * q[8]);
    }
    return best;
  };
}
const IDS = ['MK4', 'LK42', 'MK25', 'MJ8', 'LK2', 'LJ4', 'MK8', 'MK16', 'UP1', 'UP2', 'UB1', 'MB1'];
const cache = new Map();
function tileFor(id) {
  const m = L.MESH_SURFACES.find((s) => s.id === id), x0 = Math.floor((m.x0 + m.x1) / 128) * 64, z0 = Math.floor((m.z0 + m.z1) / 128) * 64, k = `${x0},${z0}`;
  if (!cache.has(k)) { const t = TB.runToEnd(TB.buildTile(x0, z0)); cache.set(k, { t, h: lookup(t), x0, z0 }); }
  return { m, ...cache.get(k) };
}
test('D15: drawn vertices inside mesh footprints against groundAt: rms <= 0.05 m (tile border ring excluded)', () => {
  let s = 0, n = 0;
  for (const id of IDS) {
    const { m, t, x0, z0 } = tileFor(id), P = t.position;
    for (let k = 0; k < t.vertices; k++) {
      const x = P[k * 3], z = -P[k * 3 + 2], y = P[k * 3 + 1];
      if (x < m.x0 || x > m.x1 || z < m.z0 || z > m.z1 || x < x0 + 1 || x > x0 + 63 || z < z0 + 1 || z > z0 + 63) continue;
      const g = T.groundAt(x, z); if (y < g - 1.4) continue; // the skirt
      s += (y - g) ** 2; n++;
    }
  }
  assert.ok(n > 5000);
  assert.ok(Math.sqrt(s / n) <= 0.05, `rms ${Math.sqrt(s / n)}`);
});
test('D15: steep faces (over 60 degrees) in footprints are drawn within 0.3 m in plan of the real face: at least 95 percent of the points (87 percent before D15)', () => {
  const err = [];
  for (const id of IDS) {
    const { m, h, x0, z0 } = tileFor(id);
    for (let x = Math.max(m.x0, x0 + 2); x < Math.min(m.x1, x0 + 62); x += 0.25) for (let z = Math.max(m.z0, z0 + 2); z < Math.min(m.z1, z0 + 62); z += 0.25) {
      const g = T.groundAt(x, z), gx = (T.groundAt(x + 0.05, z) - T.groundAt(x - 0.05, z)) / 0.1, gz = (T.groundAt(x, z + 0.05) - T.groundAt(x, z - 0.05)) / 0.1, sl = Math.hypot(gx, gz);
      if (sl <= 1.73 || T.featureDistance(x, z) > 0.5) continue;
      const d = h(x, z); if (d === -Infinity) continue;
      let best = 2; if (Math.abs(d - g) < 0.05) best = 0;
      else for (const sg of [1, -1]) { let prev = d - g; for (let dl = 0.01; dl <= 2 && dl < best; dl += 0.01) { const dd = h(x + sg * gx / sl * dl, z + sg * gz / sl * dl); if (dd === -Infinity) break; const f = dd - g; if (Math.abs(f) < 0.05 || f * prev < 0) { best = Math.min(best, dl); break; } prev = f; } }
      err.push(best);
    }
  }
  assert.ok(err.length > 1000, `${err.length} steep points`);
  const share = err.filter((e) => e <= 0.3).length / err.length;
  console.log(`# steep points ${err.length}, within 0.3 m ${(share * 100).toFixed(1)}%`);
  assert.ok(share >= 0.95, `share ${share}`);
});
test('D15: triangle budget: a level-0 tile over the pipes, pads and kickers stays under 20,000 triangles; the 12 tiles average under 9,000', () => {
  const ts = [...cache.values()].map((c) => c.t.triangles);
  assert.ok(Math.max(...ts) < 20000, `max ${Math.max(...ts)}`);
  assert.ok(ts.reduce((a, b) => a + b, 0) / ts.length < 9000);
});
