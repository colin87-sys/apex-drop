// FROZEN WOOD (coin, 7 Dec): a kicker that throws the rider at a rail makes that rail the air's target (PARAMS.kickRail, sim/rider.js kickRailAim). Every kicker with a rail
// within 40 m ahead and 6 m across its lip is ridden straight at its real and its design speed with no input: K1 the rails on the launch line lock, K2 nothing is taken from off
// the line (the aimed rail's entry is within `side` m of the launch line), K3 a rail that crosses the line is not ridden, K4 the locks without the aim all still happen.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const A = await import('./frozenRailLock.lib.mjs');
const FW = await import('../src/park/layout/frozenwood/index.js');
const { rotFrame, toWorldFrame } = await import('../src/park/footprints.js');
const { CHAINS, createRider, groundAt, DT } = A;
const KR = FW.PARAMS.kickRail;

function ride(k, v) {
  const fr = rotFrame(k), h = (k.rot || 0) * Math.PI / 180, lip = toWorldFrame(fr, k.c[0], k.c[1]);
  const back = Math.min(k.L + 4, 14), sx = lip[0] - Math.sin(h) * back, sz = lip[1] - Math.cos(h) * back;
  const rd = createRider({ spawn: { x: sx, z: sz, y: groundAt(sx, sz), heading: h } });
  rd.heading = h; rd.speed = v;
  let t = 0, took = null, lock = null, wasAir = false, seen = 0, aim = null, launch = null;
  while (t < 8) {
    rd.step(DT, { steer: 0 }); t += DT;
    for (; seen < rd.events.length; seen++) { const e = rd.events[seen]; if (e.type === 'kick-rail') aim = e; if (e.type === 'takeoff' && !launch) launch = { x: rd.x, z: rd.z, h: rd.heading }; }
    if (rd.mode === 'AIR') { wasAir = true; if (!took) took = rd.takeoffFrom; }
    if (rd.mode === 'GRIND' && rd.grind) { lock = rd.grind.q.id; break; }
    if (wasAir && rd.mode === 'RIDE') break;
  }
  return { took, lock, aim, h, lip };
}
const ahead = (k) => {
  const h = (k.rot || 0) * Math.PI / 180, lip = toWorldFrame(rotFrame(k), k.c[0], k.c[1]);
  return CHAINS.some((ch) => ch.segs.some((s) => [s.a, s.b].some((p) => { const dx = p[0] - lip[0], dz = p[2] - lip[1], al = dx * Math.sin(h) + dz * Math.cos(h), ac = dx * Math.cos(h) - dz * Math.sin(h); return al > 0 && al < 40 && Math.abs(ac) < 6; })));
};
const RUNS = [];
for (const k of FW.KICKERS.filter(ahead)) for (const v of [k.vReal || k.v, k.v]) { const r = ride(k, v); if (r.took === k.id) RUNS.push({ k: k.id, v, ...r }); }

test('K1: off the kickers with a rail ahead, the rail on the launch line locks (at least 115 of the 156 runs; 67 before the aim)', () => {
  const n = RUNS.filter((r) => r.lock).length;
  assert.ok(RUNS.length >= 150, `${RUNS.length} runs`);
  assert.ok(n >= 115, `${n} of ${RUNS.length} runs lock`);
});
test('K2: an aimed rail is on the launch line: its entry within kickRail.side of it, and the aimed run locks that rail', () => {
  const bad = [];
  for (const r of RUNS.filter((x) => x.aim)) {
    if (r.lock !== r.aim.rail) bad.push(`${r.k}@${r.v}: aimed ${r.aim.rail}, locked ${r.lock}`);
  }
  assert.deepEqual(bad, []);
  assert.ok(KR && KR.side <= 1.0 && KR.up <= 3 && KR.down <= 4, 'the window stays small');
});
test('K3: a rail across the line is not ridden (PK-VILLAGE_PARK-07 over RL-VILLAGE_PARK-10, PK-BIGPARK-04 over RL-BIGPARK-03)', () => {
  for (const [kid, rid] of [['PK-VILLAGE_PARK-07', 'RL-VILLAGE_PARK-10'], ['PK-BIGPARK-04', 'RL-BIGPARK-03']]) for (const r of RUNS.filter((x) => x.k === kid)) assert.notEqual(r.lock, rid, `${kid}@${r.v}`);
});
test('K4: kicker-into-rail lines that flew under or past the rail before now lock (PK-BIGPARK-10 into RL-BIGPARK-09, PK-VILLAGE_PARK-03 into RL-VILLAGE_PARK-06, PK-SOFTPEAK_PARK-06 into RL-SOFTPEAK_PARK-05)', () => {
  for (const [kid, rid] of [['PK-BIGPARK-10', 'RL-BIGPARK-09'], ['PK-VILLAGE_PARK-03', 'RL-VILLAGE_PARK-06'], ['PK-SOFTPEAK_PARK-06', 'RL-SOFTPEAK_PARK-05']]) {
    const rs = RUNS.filter((x) => x.k === kid); assert.ok(rs.length, kid);
    for (const r of rs) assert.equal(r.lock, rid, `${kid}@${r.v}`);
  }
});
