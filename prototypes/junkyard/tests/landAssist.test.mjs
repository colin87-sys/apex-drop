// Landing pass (src/sim/landAssist.js, AIR.ASSIST): an air off a kicker never flies past its landing slope. Checked on
// the Yard with tools/land-check.mjs, every kicker flown with the crouch and a PERFECT POP (the air that overshot most):
//  1. Fewer overshoots with the assist than without, and at most 8% of the flights.
//  2. A flight that lands on its slope without the assist is not touched: same touchdown within 0.05 m.
//  3. An assisted air comes down where its prediction said at the take-off (the landing circle and the timing bar).
//  4. The air time is untouched (upward speed is never trimmed) and no assist trims more than MAX_CUT.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'junkyard';
const { AIR } = await import('../src/config.js');
const L = await import('../src/park/layout.js');
const { flyOne } = await import('../tools/land-check.mjs');
const { createRider, popZoneAt, kickerAt } = await import('../src/sim/rider.js');
const T = await import('../src/park/terrain.js');

const DEG = Math.PI / 180;
const ks = L.KICKERS.filter((k) => k.zone !== 'garden');
function flyAll(on) {
  AIR.ASSIST.ON = on;
  try { return Object.fromEntries(ks.map((k) => [k.id, flyOne(k, 'crouch')]).filter(([, f]) => f && f.take && f.verdict)); } finally { AIR.ASSIST.ON = true; }
}
const off = flyAll(false), on = flyAll(true);
const overs = (rows) => Object.values(rows).filter((f) => f.verdict.where === 'OVER').length;

test('landing pass 1: crouch + PERFECT POP off every Yard kicker overshoots less with the assist, 8% at most', () => {
  const n = Object.keys(on).length, a = overs(off), b = overs(on);
  console.log(`# Yard crouch + PERFECT POP: OVER ${a} of ${Object.keys(off).length} without the assist, ${b} of ${n} with it`);
  assert.ok(b < a, `${b} >= ${a}`);
  assert.ok(b <= 0.08 * n, `${b} of ${n}`);
});

test('landing pass 2: a flight that lands on its slope without the assist is not changed by it', () => {
  const moved = [];
  for (const [id, f] of Object.entries(off)) {
    if (f.verdict.where !== 'IN' || !on[id]) continue;
    const g = on[id];
    if (Math.hypot(g.land.x - f.land.x, g.land.z - f.land.z) > 0.05) moved.push(`${id}: ${Math.hypot(g.land.x - f.land.x, g.land.z - f.land.z).toFixed(2)} m`);
  }
  assert.deepEqual(moved, []);
});

test('landing pass 3 and 4: an assisted air lands where the take-off predicted, with its air time, trimmed MAX_CUT at most', () => {
  let n = 0;
  const bad = [];
  for (const k of ks) {
    const r0 = (k.rot || 0) * DEG, x = k.c[0] - Math.sin(r0) * (k.L + 30), z = k.c[1] - Math.cos(r0) * (k.L + 30);
    const rd = createRider({ spawn: { x, z, y: T.groundAt(x, z), heading: r0 } });
    let pred = null, hs0 = 0, v = 0, popped = false, t = 0;
    while (t < 20) {
      const inp = { steer: 0 };
      if (rd.mode === 'RIDE' && !popped) {
        if (rd.crouchZone) { inp.press = true; inp.pressDir = 'down'; }
        if (kickerAt(rd.x, rd.z) === k.id && popZoneAt(rd.x, rd.z)?.id === k.id) { inp.pop = true; inp.press = false; inp.pressDir = null; popped = true; }
      }
      rd.step(1 / 120, inp); t += 1 / 120;
      let done = false;
      for (const e of rd.events) {
        if (e.type === 'takeoff' && e.from === k.id && !pred && rd.assistV > 0) { pred = { ...rd.landing }; hs0 = Math.hypot(rd.vx, rd.vz); v = rd.assistV; }
        if (e.type === 'land' && pred) {
          n++;
          const miss = Math.hypot(e.x - pred.x, e.z - pred.z);
          if (miss > 0.6) bad.push(`${k.id}: lands ${miss.toFixed(2)} m from the prediction`);
          if (Math.abs(e.airTime - pred.time) > 0.03) bad.push(`${k.id}: air ${e.airTime.toFixed(3)} s against ${pred.time.toFixed(3)} predicted`);
          if (v < hs0 * (1 - AIR.ASSIST.MAX_CUT) - 1e-6) bad.push(`${k.id}: trimmed to ${(v / hs0).toFixed(3)}`);
        }
        if (e.type === 'land' || e.type === 'respawn') done = done || !!pred || popped && e.type === 'land';
      }
      rd.events.length = 0;
      if (done) break;
    }
  }
  console.log(`# ${n} assisted airs checked`);
  assert.ok(n >= 5, `${n} assisted airs`);
  assert.deepEqual(bad, []);
});
