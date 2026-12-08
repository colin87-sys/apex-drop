// Pipe plan P5 (v2-pipe2/FABLE-PIPE-CONTROLS-PLAN.md 2.5, acceptance A13 to A15): the exit over the lip. A pipe wall
// entered at PIPE.EXIT_ANGLE or more with the finger steering, and popped, leaves over its lip and lands outside
// (OVER THE WALL); anything else stays in the pipe. The left outside has a line of its own (TRK5, TRR3, TRK6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE, WALL_GEOM, wallLocal } from '../src/sim/rider.js';
import { mulberry32 } from '../src/park/layout.js';

const DT = 1 / 120, DEG = Math.PI / 180;

/** A line held at `ang` degrees into one wall (side -1 left, 1 right), the finger steering (`steer`), popped in the
 *  band (`pop` 'perfect') or low on the wall ('plain'). Returns the exit, the landing and what came after it. */
function exitRide({ v, ang, side, z0, pop = 'perfect', steer = 0.2, after = 4 }) {
  const r = createRider({ spawn: { x: side < 0 ? -82 : -88, z: z0, heading: side * ang * DEG } });
  r.speed = v;
  let t = 0, seen = 0, popped = false, tk = null, land = null, exit = false, gap = false;
  const next = [];
  while (t < 10 && !(land && t - land.t > after)) {
    const w = r.wallRide;
    const input = { steer: 0 };
    if (!w && r.mode === MODE.RIDE && !tk) { r.heading = side * ang * DEG; input.steer = steer * side; }
    if (w && !tk && w.ws > 0 && !popped && ((pop === 'perfect' && r.wallZone) || (pop === 'plain' && w.d > 3))) { popped = true; input.pop = true; }
    r.step(DT, input); t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'wall' && e.kind === 'exit') exit = true;
      if (e.type === 'gap' && e.id === 'OVER_THE_WALL') gap = true;
      if (e.type === 'takeoff' && e.kind === 'quarter' && !tk) tk = { ...e, t };
      else if (e.type === 'land' && tk && !land) land = { ...e, t };
      else if (land && (e.type === 'takeoff' || e.type === 'grind')) next.push({ t: t - land.t, id: e.from || (e.rail && (e.rail.id || e.rail)) || null, type: e.type });
    }
  }
  const g = tk && WALL_GEOM[tk.from];
  return { exit, gap, land, out: land && g ? wallLocal(g, land.x, land.z)[0] - g.xr : null, next, respawns: r.stats.respawns };
}

test('pipe P5 (A13): 400 exits (both walls, 55 to 80 km/h, 68 to 88 degrees, pz 970 to 1120) land past the deck, no respawn', () => {
  const rnd = mulberry32(5), bad = [];
  let min = Infinity;
  for (let n = 0; n < 400; n++) {
    const side = rnd() < 0.5 ? -1 : 1, v = 15.3 + rnd() * 6.9, ang = 68 + rnd() * 20, z0 = 970 + rnd() * 150, pop = rnd() < 0.5 ? 'perfect' : 'plain';
    const o = exitRide({ v, ang, side, z0, pop, after: 0.5 });
    const tag = `${(v * 3.6).toFixed(0)} km/h ${ang.toFixed(0)} deg ${side < 0 ? 'left' : 'right'} pz ${z0.toFixed(0)} ${pop}`;
    if (!o.exit) { bad.push(`${tag}: no exit`); continue; }
    min = Math.min(min, o.out);
    // the deck is 4 m wide: past it, and OVER THE WALL scored
    if (!(o.out > 4.2) || !o.gap || o.respawns) bad.push(`${tag}: lands ${o.out?.toFixed(1)} m past the lip${o.gap ? '' : ', no gap'}${o.respawns ? ', respawn' : ''}`);
  }
  console.log(`nearest landing ${min.toFixed(1)} m past the lip`);
  assert.deepEqual(bad.slice(0, 10), []);
});

test('pipe P5 (A14): no exit without the line: 30 minutes hands-off with random taps, and steered lines under 60 degrees', () => {
  const rnd = mulberry32(9);
  let t = 0, exits = 0, pops = 0;
  while (t < 1800) {
    const r = createRider({ spawn: { x: -85 + (rnd() * 2 - 1) * 4, z: 962 + rnd() * 40, heading: (rnd() * 2 - 1) * 0.9 } });
    r.speed = 12 + rnd() * 8;
    let seen = 0;
    while (r.z < 1150 && t < 1800 && r.x > -108 && r.x < -62) {
      const tap = rnd() < 0.01;
      r.step(DT, { steer: 0, pop: tap });
      t += DT;
      for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'wall' && e.kind === 'exit') exits++; if (e.type === 'pop') pops++; }
    }
  }
  assert.equal(exits, 0, `${exits} exits hands-off (${pops} pops)`);
  // a finger steering a line under 60 degrees, popped in the band every wall: stays in the pipe
  for (const ang of [30, 45, 54, 58]) for (const side of [-1, 1]) for (const v of [15, 18, 21]) {
    const o = exitRide({ v, ang, side, z0: 1000, after: 0.2 });
    assert.ok(!o.exit && o.out !== null && o.out < 0, `${ang} deg ${side} ${v} m/s: ${o.exit ? 'exit' : `landed ${o.out?.toFixed(1)} m from the lip`}`);
  }
});

test('pipe P5 (A15): a left exit lands into the deck line: TRK5, TRR3 or TRK6 within 4.5 s of the landing', () => {
  const FEATS = new Set(['TRK5', 'TRR3', 'TRK6']);
  const rows = [];
  for (const z0 of [985, 1010, 1040, 1070, 1095]) for (const [v, ang] of [[16, 70], [16, 78], [18, 72], [18, 80], [20, 70]]) {
    const o = exitRide({ v, ang, side: -1, z0, after: 4.5 });
    const hit = o.next.find((e) => FEATS.has(e.id));
    rows.push({ tag: `${(v * 3.6).toFixed(0)} km/h ${ang} deg pz ${z0}`, exit: o.exit, hit: hit ? `${hit.id} at ${hit.t.toFixed(1)} s` : null });
  }
  const hits = rows.filter((r) => r.hit).length;
  console.log(rows.map((r) => `${r.tag}: ${r.hit || 'no feature'}`).join('\n'));
  assert.ok(rows.every((r) => r.exit), 'all exit');
  assert.ok(hits >= rows.length * 0.6, `${hits} of ${rows.length} reach a feature`);
});
