// Ground hug (RIDE.HUG, the "small bumps launch me" pass): on plain Glacier snow the board stays down over a roll-over
// whose flight would rise less than HUG.GAP m above the snow, as Shredders' legs soak up about 1 m. Checked:
//  1. Riding the Glacier's fall and main lines with the autopilot (no pops), plain-snow take-offs fall by a third or more
//     and their air falls, against the hug off (all ten lines with a steering wobble: tools/bump-air.mjs).
//  2. Every Glacier kicker flown straight from 30 m (no input) that took off with the hug off still takes off, with
//     the same take-off speed and air (the hug never touches a kicker, feature or natural hit).
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'glacier';
const { RIDE } = await import('../src/config.js');
const L = await import('../src/park/layout.js');
const { createRider } = await import('../src/sim/rider.js');
const { createAutopilot } = await import('../src/sim/autopilot.js');
const { NAT_IDS } = await import('../src/park/natural.js');
const { flyOne } = await import('../tools/land-check.mjs');

const DT = 1 / 120;
function plainAirs(line, on) {
  RIDE.HUG.ON = on;
  try {
    const r = createRider(), ap = createAutopilot({ line });
    let t = 0, seen = 0, n = 0, air = 0, open = false;
    while (t < 300) {
      const inp = ap.input(r);
      r.step(DT, { ...inp, tap: false, flick: null });
      t += DT;
      let done = false;
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        if (e.type === 'takeoff') { open = !e.from || NAT_IDS.has(e.from) ? !e.from : false; if (open) n++; }
        if (e.type === 'land' && open) { air += e.airTime; open = false; }
        if (e.type === 'finish') done = true;
      }
      if (done) break;
    }
    return { n, air };
  } finally { RIDE.HUG.ON = true; }
}

test('ground hug 1: plain-snow airs on the Glacier lines fall by a third or more', () => {
  for (const line of ['fall', 'main']) {
    const off = plainAirs(line, false), on = plainAirs(line, true);
    console.log(`# ${line}: plain take-offs ${off.n} -> ${on.n}, plain air ${off.air.toFixed(1)} -> ${on.air.toFixed(1)} sim s`);
    assert.ok(on.n <= 0.67 * off.n, `${line}: ${on.n} vs ${off.n}`);
    assert.ok(on.air < off.air, `${line}: ${on.air} vs ${off.air}`);
  }
});

test('ground hug 2: every Glacier kicker that launched without the hug launches the same with it', () => {
  const ks = L.KICKERS;
  let same = 0;
  for (const k of ks) {
    RIDE.HUG.ON = false;
    let a;
    try { a = flyOne(k, 'roll'); } finally { RIDE.HUG.ON = true; }
    if (!a || !a.take) continue;
    const b = flyOne(k, 'roll');
    assert.ok(b && b.take, `${k.id} no longer takes off`);
    assert.ok(Math.abs(b.take.vIn - a.take.vIn) < 1e-6, `${k.id} take-off speed ${a.take.vIn} -> ${b.take.vIn}`);
    assert.ok(Math.abs((b.land?.air ?? 0) - (a.land?.air ?? 0)) < 1e-6, `${k.id} air ${a.land?.air} -> ${b.land?.air}`);
    same++;
  }
  console.log(`# ${same} Glacier kickers launch unchanged`);
  assert.ok(same >= 100, `${same}`);
});
