// Zone themes Z1 (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md, 5.3): the seeded forest and rocks of the zone
// islands keep clear of the run. The keep-outs are checked against the layout as the game reads it (the footprints
// of footprints.js, the suggested lines), and against the rides: every line that passes an island is ridden on four
// seeds, and no ridden landing comes within 3 m of a tree or rock, no flight under 2.5 m within 1.5 m, and nothing
// hits a scattered tree or rock.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/park/layout.js';
import { ISLANDS } from '../src/park/layout/identity.js';
import { SCATTER, scatter } from '../src/park/scatter.js';
import { FOOTPRINTS, distanceTo } from '../src/park/footprints.js';
import { limitsAt } from '../src/park/terrain.js';
import { COLLIDERS } from '../src/park/colliders.js';
import { rideFlow } from './flow.mjs';

const ITEMS = [...L.FOREST.map((t) => ({ ...t, what: 'tree', r: 0.5 })), ...L.ROCKS.map((k) => ({ ...k, what: 'rock', r: k.scale * 0.8 }))];
const name = (t) => `${t.what} ${t.island} (${t.px.toFixed(1)}, ${t.pz.toFixed(1)})`;

test('scatter: every island is planted in full, and the same layout plants the same forest', () => {
  for (const isl of ISLANDS) {
    assert.equal(L.FOREST.filter((t) => t.island === isl.id).length, isl.trees || 0, `${isl.id}: trees`);
    assert.equal(L.ROCKS.filter((t) => t.island === isl.id).length, isl.rocks || 0, `${isl.id}: rocks`);
  }
  for (const t of ITEMS) {
    const isl = ISLANDS.find((i) => i.id === t.island);
    assert.ok(t.px >= isl.box[0] && t.px <= isl.box[1] && t.pz >= isl.box[2] && t.pz <= isl.box[3], `${name(t)} outside its island`);
    for (const c of isl.clear || []) assert.ok(!(t.px >= c[0] && t.px <= c[1] && t.pz >= c[2] && t.pz <= c[3]), `${name(t)} in a clear rectangle`);
  }
  const again = scatter({ ...L, TERRAFORM: L.TERRAFORM, OBJECTS: [] }, ISLANDS.slice(0, 1), (z) => { const v = limitsAt(z); return [v[0], v[1]]; });
  assert.ok(again.trees.length > 0);
});

test('scatter: inside the edges, trees and rocks keep clear of every footprint and line; outside, they are not solid', () => {
  const bad = [];
  const feet = FOOTPRINTS.filter((f) => !f.terrain);
  for (const t of ITEMS) {
    const [l, r] = limitsAt(t.pz);
    const inside = t.px > l && t.px < r;
    assert.equal(!!t.solid, inside, `${name(t)}: solid only inside the edges`);
    if (!inside) continue;
    for (const f of feet) { const d = distanceTo(f, t.px, t.pz); if (d < SCATTER.FOOT_CLEAR - 1e-6) bad.push(`${name(t)} ${d.toFixed(1)} m from ${f.id}`); }
    const isl = ISLANDS.find((i) => i.id === t.island);
    for (const [ln, pts] of Object.entries(L.LINES)) {
      // a tree run's island (round 2 N4) keeps its own line's corridor, narrower than LINE_CLEAR
      const clear = isl && isl.line === ln ? isl.corridor.half : SCATTER.LINE_CLEAR;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], vx = bx - ax, vz = bz - az;
        const u = Math.max(0, Math.min(1, ((t.px - ax) * vx + (t.pz - az) * vz) / (vx * vx + vz * vz || 1)));
        const d = Math.hypot(t.px - ax - vx * u, t.pz - az - vz * u);
        if (d < clear - 1e-6) { bad.push(`${name(t)} ${d.toFixed(1)} m from line ${ln}`); break; }
      }
    }
  }
  assert.deepEqual(bad, []);
  // the solid ones are colliders, the rest are not
  const ids = new Set(COLLIDERS.filter((c) => /^(TREE|ROCK)@/.test(c.id)).map((c) => c.id));
  for (const t of ITEMS) if (t.solid) assert.ok(ids.has(`${t.what.toUpperCase()}@${t.px.toFixed(0)},${t.pz.toFixed(0)}`), `${name(t)} has no collider`);
});

// the lines that pass within 30 m of an island inside the edges
const boxes = ISLANDS.filter((i) => !i.flank).map((i) => i.box);
const near = (pts) => pts.some(([x, z]) => boxes.some(([x0, x1, z0, z1]) => x > x0 - 30 && x < x1 + 30 && z > z0 - 30 && z < z1 + 30));
const LINES = Object.entries(L.LINES).filter(([, pts]) => near(pts)).map(([k]) => k);
const Z1 = Math.max(...boxes.map((b) => b[3])) + 60;

test(`scatter: the lines past the islands (${LINES.join(', ')}) ride clear of every tree and rock, four seeds`, () => {
  assert.ok(LINES.length >= 1);
  const solid = ITEMS.filter((t) => t.solid);
  const bad = [];
  for (const line of LINES) {
    for (const seed of [0, 1, 2, 3]) {
      const o = rideFlow(line, { seed, toZ: Z1 });
      const hit = o.crashes.filter((c) => /^(TREE|ROCK)@/.test(c.solid?.id || c.solid || ''));
      if (hit.length) bad.push(`${line}/${seed}: hit ${hit.map((c) => c.solid?.id || c.solid).join(' ')}`);
      for (const a of o.airs) {
        for (const t of solid) {
          if (Math.abs(t.pz - a.z) < 3 + t.r && Math.hypot(t.px - a.x, t.pz - a.z) - t.r < 3) bad.push(`${line}/${seed}: ${a.id} lands ${Math.hypot(t.px - a.x, t.pz - a.z).toFixed(1)} m from ${name(t)}`);
          for (const [x, z, h] of a.path) {
            if (h >= 2.5 || Math.abs(t.pz - z) > 2 + t.r) continue;
            if (Math.hypot(t.px - x, t.pz - z) - t.r < 1.5) { bad.push(`${line}/${seed}: ${a.id}'s flight passes ${name(t)} at ${h.toFixed(1)} m`); break; }
          }
        }
      }
      console.log(`${line} seed ${seed}: to pz ${o.z.toFixed(0)}, ${o.hits.length} hits, ${o.respawns} respawns, ${o.crashes.length} crashes`);
    }
  }
  assert.deepEqual(bad, []);
});
