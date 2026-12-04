// Conflicts (junkyard-proto/park-v2/FLOW-RULES.md 3, junkyard-proto/v2-dense/FABLE-REVIEW.md 1.3 and 3.6): no
// feature's flight or landing runs into another feature. Every air of the eight named lines is flown by the line's
// own autopilot, with no wobble and with three seeded wobbles (so at the spread of speeds the line really has):
// - Footprints: no two groups' footprints within 2 m outside the Scrap Garden (its designed touches are its own
//   tests' business), counting only what stands on the run (kickers, rails, boxes, quarters, spines, stairs).
// - Flight: while the rider is under 2.5 m above the snow its path keeps 1.5 m from every box, building, slab and
//   rail of another group (it may land on a roof it was meant to: the landing's surface).
// - Landing: the landing point keeps 3 m from every rail and solid of another group, and 1.5 m from every other
//   kicker's ramp, unless it lands on that solid's roof.
// - Landing slope: an air of 1.2 s or more lands on 12 degrees or more along the travel (or on a roof or a deck).
// - Exits: no wall ride or quarter leaves the rider under 36 km/h.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideFlow } from './flow.mjs';
import { FOOTPRINTS, distanceTo } from '../src/park/footprints.js';
import { GARDEN } from '../src/park/layout.js';

const LINES = ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingRight'];
const SEEDS = [0, 3, 7, 11];
const inGarden = (z) => z >= GARDEN.pz0 && z < GARDEN.pz1;

const SOLID = new Set(['box', 'building', 'slab', 'container', 'funbox', 'block', 'stairs']);
const RUN = FOOTPRINTS.filter((f) => !f.terrain && f.kind !== 'pad' && f.kind !== 'mound');
const groupOfId = Object.fromEntries(FOOTPRINTS.map((f) => [f.id, f.group]));

// [line, take-off id, what] the flight or landing touches by design
const DESIGNED = [
  // stage N3 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 4.3, 4.4): transfers. Each rail lies on its kicker's flight on
  // purpose (rule T1) and starts a few metres past the no-pop landing so a short flight hops onto it (rule T3)
  ['courts', 'CTK0', 'CTR9'], ['courts', 'CTK6', 'CTR11'], ['yard', 'YDK4', 'YDR9'], ['yard', 'YDK5', 'YDR8'], ['blockRight', 'BTK4', 'BTR10'],
];

const RIDES = [];
for (const line of LINES) for (const seed of SEEDS) RIDES.push({ line, seed, o: rideFlow(line, { seed }) });

test('conflict: no two groups\' footprints within 2 m outside the Scrap Garden', () => {
  const bad = [];
  for (let i = 0; i < RUN.length; i++) {
    const a = RUN[i];
    if (a.type !== 'rect' || a.kind === 'bonk') continue;
    for (let j = 0; j < RUN.length; j++) {
      const b = RUN[j];
      if (i === j || a.group === b.group || b.kind === 'bonk') continue;
      if (b.type === 'rect' && j < i) continue;
      if (inGarden(a.cz)) continue;
      // nearest point of b to a's centre region: sample b's own points against a
      const pts = b.type === 'rect' ? [[b.cx, b.cz]] : b.type === 'circle' ? [[b.cx, b.cz]] : Array.from({ length: 11 }, (_, k) => [b.ax + (b.bx - b.ax) * k / 10, b.az + (b.bz - b.az) * k / 10]);
      let d = Infinity;
      if (b.type === 'rect') {
        // rect to rect: the smallest distance from either's corners and edge midpoints to the other
        const ring = (f) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]].map(([sx, sz]) => {
          const u = sx * f.hx, v = sz * f.hz;
          return [f.cx + u * f.cos + v * f.sin, f.cz - u * f.sin + v * f.cos];
        });
        for (const [x, z] of ring(b)) d = Math.min(d, distanceTo(a, x, z));
        for (const [x, z] of ring(a)) d = Math.min(d, distanceTo(b, x, z));
      } else for (const [x, z] of pts) d = Math.min(d, distanceTo(a, x, z) - (b.r || 0));
      if (d < 2) bad.push(`${a.id} x ${b.id}: ${Math.max(0, d).toFixed(1)} m`);
    }
  }
  console.log(`footprints within 2 m: ${bad.length}\n  ${bad.join('\n  ')}`);
  assert.deepEqual(bad.filter((s) => !REPORT_ONLY_PAIRS.some((p) => s.startsWith(p))), []);
});
// pairs measured and kept on purpose, with the reason
const REPORT_ONLY_PAIRS = [
  'YDD3a x', 'YDD3b x', 'YDD3c x', 'YDQ2 x YDD3d', 'YDW2 x', // the Shell: one building, its quarter, ledge and exit ramp (C28)
  'TRQL x TRB0', // the roll-in wall runs into the pipe's left wall (FABLE-REVIEW 2a, D-065)
  'PLD1 x PLP0', // the Anvil to the Smokestack, the main line's pair since step 4
];

function flightIssues(line, air) {
  const out = [];
  const own = groupOfId[air.id] || air.id;
  const onto = air.surface && air.surface !== 'snow' ? (groupOfId[air.surface] || air.surface) : null;
  const designed = (g) => g === own || g === onto || DESIGNED.some(([l, k, w]) => (l === '*' || l === line) && k === air.id && groupOfId[w] === g);
  // flight: low samples against solids and rails of other groups
  for (const [x, z, h, dt] of air.path) {
    if (h > 2.5 || dt < 0.15) continue;
    for (const f of RUN) {
      if (!(SOLID.has(f.kind) || f.kind === 'rail') || designed(f.group)) continue;
      if (distanceTo(f, x, z) < 1.5) { out.push(`flies over ${f.id} ${h.toFixed(1)} m up at (${x.toFixed(0)}, ${z.toFixed(0)})`); break; }
    }
  }
  // landing: rails and solids 3 m, other kickers' ramps 1.5 m
  if (air.x !== undefined && !inGarden(air.z)) {
    for (const f of RUN) {
      if (designed(f.group)) continue;
      const d = distanceTo(f, air.x, air.z);
      if ((SOLID.has(f.kind) || f.kind === 'rail') && d < 3) out.push(`lands ${d.toFixed(1)} m from ${f.id}`);
      else if (f.kind === 'kicker' && d < 1.5) out.push(`lands ${d.toFixed(1)} m from kicker ${f.id}'s ramp`);
    }
  }
  return [...new Set(out)];
}

test('conflict: flights and landings of every air on the eight lines keep clear of other features', () => {
  const bad = new Set();
  for (const { line, seed, o } of RIDES) {
    for (const a of o.airs) {
      if (a.kind === 'rail' || a.kind === 'tow') continue; // a rail's end hop is the rail's own exit
      for (const why of flightIssues(line, a)) bad.add(`${line}: ${a.id} ${why}${seed ? ` (seed ${seed})` : ''}`);
    }
  }
  assert.deepEqual([...bad], []);
});

test('conflict: an air of 1.2 s or more lands on 12 degrees or more (or on a roof or a deck)', () => {
  const bad = new Set();
  for (const { line, o } of RIDES) {
    for (const a of o.airs) {
      if (a.air < 1.2 || a.kind === 'rail' || (a.surface && a.surface !== 'snow') || inGarden(a.z)) continue;
      if (a.slope < 12 && !FLAT_OK.some(([l, id]) => (l === '*' || l === line) && id === a.id)) bad.add(`${line}: ${a.id} ${a.air.toFixed(1)} s onto ${a.slope.toFixed(0)} degrees at pz ${a.z.toFixed(0)}`);
    }
  }
  console.log([...bad].join('\n'));
  assert.deepEqual([...bad], []);
});
// [line, take-off]: flat landings kept on purpose, with the reason
const FLAT_OK = [
  ['*', 'WAK1'], // the Fork Table lands on the whale-back hip RO10 by design (step 4: the hip transfer)
  ['*', 'YDK3'], // the Sump kicker out of the bowl (C15), 1.2 s onto the bench before the Top Park
  // the pipe's walls and its roll-in land back on the wall or the floor: FABLE-REVIEW 2a (the sim side) rebuilds them
  ['*', 'TRQL'], ['*', 'TRQR'], ['*', 'TRB0'],
  // the Luge's banks: a bank's top is a terrain lip today, so the rider's speed across the gully airs it onto the
  // gully's far side; FABLE-REVIEW 2a's contour walls (the sim side) make them carves
  ['*', 'LUB1'], ['*', 'LUB2'], ['*', 'LUB3'], ['*', 'LUB4'],
];

test('conflict: no wall ride or quarter leaves the rider under 36 km/h', () => {
  const bad = new Set();
  for (const { line, o } of RIDES) {
    for (const h of o.hits) {
      if (h.kind !== 'wall' && !/WR\d/.test(h.id)) continue; // wall rides (BTWR1, YDWR1) and quarters, not WRB8
      const g = o.gaps.find((q) => q.from === h.id);
      if (g && g.kmh < 36) bad.add(`${line}: ${h.id} ${g.kmh.toFixed(0)} km/h after it`);
    }
  }
  console.log([...bad].join('\n'));
  assert.deepEqual([...bad], []);
});
