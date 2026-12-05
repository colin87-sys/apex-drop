// Park v2, step 1 (docs-plan/PLAN-v2.md section 2): the mountain's height function. The knots of the three
// profile lanes, a continuous slope everywhere outside the listed edges, the Scrap Garden as today's park moved
// by the offset, and the cost of groundAt.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/park/terrain.js';
import { MAIN_KNOTS, RIDGE_KNOTS, TROUGH_KNOTS, TERRAFORM, GARDEN, PARK } from '../src/park/layout.js';
import { FOOTPRINTS, footprintBounds, distanceTo } from '../src/park/footprints.js';
import * as L from '../src/park/layout.js';
import * as OLD from './fixtures/park-v1/terrain.js';
import { FOOTPRINTS as OLD_FOOTPRINTS } from './fixtures/park-v1/footprints.js';

const VALLEY_K_TODAY = 0.0016;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a.toFixed(3)} vs ${b.toFixed(3)}`);

test('the height passes through every knot of the three lanes within 5 cm', () => {
  for (const [pz, y] of MAIN_KNOTS) {
    // above pz 150 the ridge lane takes over the centre, so the main lane is read where it alone applies
    if (pz < 150) near(T.profileAt(60, pz), y, 0.05, `main ${pz} (px 60)`);
    else near(T.baseAt(0, pz), y, 0.05, `main ${pz}`);
  }
  for (const [pz, y] of RIDGE_KNOTS) near(T.baseAt(0, pz), y, 0.05, `ridge ${pz}`);
  // the trough lane, on its own floor (px -60; the valley term adds k px^2 on top of the lane)
  for (const [pz, y] of TROUGH_KNOTS) near(T.profileAt(-60, pz), y, 0.05, `trough ${pz}`);
  // the summit pad is y = 0, the finish plaza -623.8
  near(T.groundAt(0, -15), 0, 0.05, 'summit pad');
  near(T.baseAt(0, 2310), -623.8, 0.05, 'finish plaza');
});

test('the slope is continuous everywhere outside the listed edges (pad downhill edges)', () => {
  const h = 0.01, LIMIT = 0.08;
  const pads = TERRAFORM.filter((t) => t.kind === 'pad');
  const onEdge = (px, pz) => pads.some((p) => Math.abs(pz - p.pz1) < 0.05 && px >= p.px0 - 2 && px <= p.px1 + 2);
  const bad = [];
  for (let px = -170; px <= 170; px += 2.3) {
    for (let pz = PARK.PZ_MIN - 29.7; pz < 2368; pz += 0.9) {
      if (onEdge(px, pz)) continue;
      const y = T.baseAt(px, pz);
      const jz = Math.abs((T.baseAt(px, pz + h) - y) - (y - T.baseAt(px, pz - h))) / h;
      const jx = Math.abs((T.baseAt(px + h, pz) - y) - (y - T.baseAt(px - h, pz))) / h;
      if (Math.max(jx, jz) > LIMIT) bad.push(`(${px.toFixed(1)}, ${pz.toFixed(1)}) ${Math.max(jx, jz).toFixed(3)}`);
    }
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

const MOVED = new Set(['B1', 'B2', 'B4', 'B6']);
test('every Scrap Garden feature sits at its old place plus the offset, with the same local ground within 2 cm', () => {
  const key = (f, i) => `${f.id}:${f.type}:${i}`;
  const index = (list) => {
    const m = new Map(), seen = {};
    for (const f of list) { const i = (seen[f.id] = (seen[f.id] ?? -1) + 1); m.set(key(f, i), f); }
    return m;
  };
  const now = index(FOOTPRINTS.filter((f) => !f.terrain)), then = index(OLD_FOOTPRINTS);
  let checked = 0;
  const movedFrom = OLD_FOOTPRINTS.filter((f) => MOVED.has(f.id)).map((f) => [f.cx ?? f.ax, (f.cz ?? f.az) + GARDEN.DZ]);
  for (const [k, o] of then) {
    // today's start pad S0 is the Garden deck GD; S0 is now the summit pad
    const n = now.get(k.startsWith('S0:') ? k.replace('S0:', 'GD:') : k);
    assert.ok(n, `${k} missing`);
    // FABLE-WORLD-OBJECTS-PLAN 5.5 moved the drums B1, B2, the sign B4 and the propane tank B6 onto the paths
    if (MOVED.has(o.id)) continue;
    if (o.type === 'capsule') {
      near(n.ax, o.ax, 1e-9, `${k} ax`); near(n.az, o.az + GARDEN.DZ, 1e-9, `${k} az`);
      near(n.bx, o.bx, 1e-9, `${k} bx`); near(n.bz, o.bz + GARDEN.DZ, 1e-9, `${k} bz`);
    } else {
      near(n.cx, o.cx, 1e-9, `${k} cx`); near(n.cz, o.cz + GARDEN.DZ, 1e-9, `${k} cz`);
    }
    // the ground over the footprint and 2 m around it, relative to its centre, against today's
    const [x0, x1, z0, z1] = footprintBounds(n, 2);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const refNew = T.groundAt(cx, cz), refOld = OLD.groundAt(cx, cz - GARDEN.DZ);
    let worst = 0, at = null;
    for (let px = x0 + 0.0137; px <= x1; px += 0.25) { // off the exact edges, where a box top steps
      for (let pz = z0 + 0.0113; pz <= z1; pz += 0.25) {
        // above the Garden is the mountain now (today's rear wall)
        if (pz < GARDEN.pz0) continue;
        // the small noise comes back where a moved bonk used to clear it
        if (movedFrom.some(([mx, mz]) => Math.hypot(px - mx, pz - mz) < 3.5)) continue;
        // beside the deck (pz 1620 to 1634) PLAN-v2 blends the valley k up from 0.0004 at pz 1600 to today's
        // 0.0016 at 1634; that planned difference is taken out (zero from pz 1634 on), see V2-CHANGES.md
        const planned = (T.valleyK(pz) - VALLEY_K_TODAY) * px * px - (T.valleyK(cz) - VALLEY_K_TODAY) * cx * cx;
        const d = Math.abs((T.groundAt(px, pz) - refNew) - (OLD.groundAt(px, pz - GARDEN.DZ) - refOld) - planned);
        if (d > worst) { worst = d; at = [px, pz]; }
      }
    }
    assert.ok(worst <= 0.02, `${k}: ${worst.toFixed(3)} m at ${at}`);
    checked++;
  }
  assert.ok(checked >= 46, `${checked} footprints`); // 50 less the four moved (MOVED)
  // and the absolute height is today's minus 419.58 m over the whole Garden run
  // (dense park: except within 3.5 m of the rails and bonk targets it adds at the Garden's margins, where the
  // small noise layers fade out under a feature as everywhere: V2-CHANGES, "Dense park")
  const dense = FOOTPRINTS.filter((f) => L.RAILS.concat(L.BONKS).some((r) => r.alt && r.zone === 'garden-dense' && r.id === f.id));
  for (let pz = 0; pz <= 185; pz += 5) for (let px = -60; px <= 60; px += 5) {
    if (dense.some((f) => distanceTo(f, px, pz + GARDEN.DZ) < 3.5)) continue;
    // and the old and new places of the bonks the world-objects plan moved
    if (movedFrom.some(([mx, mz]) => Math.hypot(px - mx, pz + GARDEN.DZ - mz) < 3.5)) continue;
    if (L.BONKS.some((b) => MOVED.has(b.id) && b.zone === 'garden' && Math.hypot(px - b.at[0], pz + GARDEN.DZ - b.at[1]) < 3.5)) continue;
    near(T.snowAt(px, pz + GARDEN.DZ), OLD.snowAt(px, pz) + GARDEN.DY, 0.02, `snow (${px}, ${pz})`);
  }
});

test('groundAt costs under 1.5 microseconds on average', () => {
  let s = 0, seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const pts = new Float64Array(400000);
  for (let i = 0; i < pts.length; i += 2) { pts[i] = rnd() * 300 - 150; pts[i + 1] = rnd() * 2400 - 40; }
  for (let i = 0; i < 40000; i += 2) s += T.groundAt(pts[i], pts[i + 1]);
  let best = Infinity;
  for (let r = 0; r < 3; r++) {
    const t = performance.now();
    for (let i = 0; i < pts.length; i += 2) s += T.groundAt(pts[i], pts[i + 1]);
    best = Math.min(best, ((performance.now() - t) * 1000) / (pts.length / 2));
  }
  assert.ok(Number.isFinite(s));
  assert.ok(best < 1.5, `${best.toFixed(3)} us`);
});

test('the main lane is 2,350 to 2,500 m of path from the summit to the finish arch (corrections C04)', () => {
  // arc length of the main lane's centre profile, pz 0 to 2,289 (the base snow: the lane, without the features on it)
  let len = 0, y0 = T.baseAt(0, 0);
  for (let z = 0.5; z <= 2289; z += 0.5) { const y = T.baseAt(0, z); len += Math.hypot(0.5, y - y0); y0 = y; }
  assert.ok(len >= 2350 && len <= 2500, `${len.toFixed(0)} m`);
  console.log(`# main lane path to the arch: ${len.toFixed(0)} m`);
});
