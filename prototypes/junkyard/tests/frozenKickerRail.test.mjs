// FROZEN WOOD: the next feature after a kicker is the lock-on (owner, 2026-12-07: "when the kicker launches up, the next feature, a rail, should be the targeted lock-on").
// Every kicker whose line runs onto a rail (a free span starting 2 to 14 m past the lip, no more than 1.2 m or half the kicker's width off its line, within 35 degrees of it) is ridden
// hands-off and with a pop at the lip, at 85%, 100% and 115% of its design speed. The rider must lock a rail of that line: the rail itself, or a rail it rides first on the way
// (a rail that runs over the lip and continues onto it). PARAMS.kickerRail in layout/frozenwood/index.js, kickerRail() in sim/rider.js.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const FW = await import('../src/park/layout/frozenwood/index.js');
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');
const { RAILS_Q, railAt } = await import('../src/sim/railQuery.js');
const DEG = Math.PI / 180, hyp = Math.hypot, DT = 1 / 120;

/** The kickers that feed a rail: { k, q } (the nearest such rail entry ahead). */
function pairs() {
  const out = [];
  for (const k of FW.KICKERS) {
    const h = k.rot * DEG, ux = Math.sin(h), uz = Math.cos(h);
    let best = null;
    for (const q of RAILS_Q) for (const [a0, b0] of q.spans || [[0, q.length]]) for (const sgn of [1, -1]) {
      if (b0 - a0 < 1.5) continue;
      const a = railAt(q, sgn > 0 ? a0 : b0), ox = a.x - k.c[0], oz = a.z - k.c[1], ahead = ox * ux + oz * uz, side = Math.abs(ox * uz - oz * ux);
      if (ahead < 2 || ahead > 14 || side > Math.max(1.2, k.W / 2) || (a.tx * ux + a.tz * uz) * sgn / (hyp(a.tx, a.tz) || 1) < Math.cos(35 * DEG)) continue;
      if (!best || ahead < best.ahead) best = { k, q: q.id, ahead };
    }
    if (best) out.push(best);
  }
  return out;
}
/** Ride kicker k from 14 m back at speed v; `pop` pops 1.2 m before the lip; `steer` is held from the take-off on. Returns the first rail locked after the kicker's take-off, or null. */
function ride(k, v, { pop = false, steer = 0 } = {}) {
  const h = k.rot * DEG, x = k.c[0] - Math.sin(h) * 14, z = k.c[1] - Math.cos(h) * 14;
  const rd = createRider({ spawn: { x, z, y: groundAt(x, z), heading: h } });
  rd.heading = h; rd.speed = v;
  let t = 0, seen = 0, off = false, popped = false, first = null;
  while (t < 8) {
    const lipD = (k.c[0] - rd.x) * Math.sin(h) + (k.c[1] - rd.z) * Math.cos(h);
    const inp = { steer: off ? steer : 0 };
    if (pop && !popped && rd.mode === 'RIDE' && lipD < 1.2) { inp.pop = true; popped = true; }
    rd.step(DT, inp); t += DT;
    for (; seen < rd.events.length; seen++) { const e = rd.events[seen]; if (e.type === 'takeoff' && lipD < 3) off = true; if (e.type === 'grind' && !first) first = e.rail; }
    if (first) return first;
    if (off && rd.mode === 'RIDE') return null;
  }
  return null;
}
const PAIRS = pairs();

test('kicker to rail: the kickers that feed a rail are found', () => {
  assert.ok(PAIRS.length >= 60, `${PAIRS.length} kicker-rail pairs`);
});

test('kicker to rail: hands-off and popped, at 85 / 100 / 115% of the design speed, the rider locks the rail line (>= 97% of runs: 392 of 396; 272 of 396 before kickerRail)', () => {
  let runs = 0, locks = 0; const miss = [];
  for (const p of PAIRS) for (const m of [0.85, 1, 1.15]) for (const pop of [false, true]) {
    runs++;
    const got = ride(p.k, p.k.v * m, { pop });
    if (got) locks++; else miss.push(`${p.k.id}>${p.q} x${m}${pop ? ' pop' : ''}`);
  }
  assert.ok(locks / runs >= 0.97, `${locks}/${runs} lock; misses: ${miss.join(', ')}`);
});

test('kicker to rail: the take-off targets the rail; a steer held across it in the air lets the target go, a steer toward a rail to the side keeps it', () => {
  let held = 0, let_go = 0, n = 0;
  for (const p of PAIRS) {
    const k = p.k, h = k.rot * DEG, x = k.c[0] - Math.sin(h) * 14, z = k.c[1] - Math.cos(h) * 14;
    for (const steer of [0, 1, -1]) {
      const rd = createRider({ spawn: { x, z, y: groundAt(x, z), heading: h } }); rd.heading = h; rd.speed = k.v;
      let t = 0, seen = 0, tOff = -1, tgt = undefined;
      while (t < 6) {
        rd.step(DT, { steer: tOff >= 0 ? steer : 0 }); t += DT;
        for (; seen < rd.events.length; seen++) { const e = rd.events[seen]; const lipD = (k.c[0] - rd.x) * Math.sin(h) + (k.c[1] - rd.z) * Math.cos(h); if (e.type === 'takeoff' && lipD < 3 && tOff < 0) { tOff = t; if (!steer) tgt = rd.air.target; } }
        if (tOff >= 0 && (t - tOff >= 0.25 || rd.mode !== 'AIR')) break;
      }
      if (tOff < 0) continue;
      if (!steer) { n++; if (tgt) held++; continue; }
      // across the rail: the side the rail is not on (a rail dead ahead: either side)
      if (rd.mode === 'AIR' && !rd.air.target) let_go++;
      else if (rd.mode === 'AIR' && rd.air.target) { const q = RAILS_Q.find((r) => r.id === rd.air.target), a = railAt(q, q.length / 2); const lat = (a.x - rd.x) * Math.cos(h) - (a.z - rd.z) * Math.sin(h); if (Math.abs(lat) > 0.15 && lat * steer > 0) let_go++; /* toward it: kept, as it should be */ }
      else let_go++; // (already on the rail or landed: nothing to let go)
    }
  }
  assert.ok(held / n >= 0.9, `hands-off: ${held}/${n} take-offs target a rail`);
  assert.equal(let_go, 2 * n, 'every steered take-off lets the target go unless the steer is toward the rail');
});
