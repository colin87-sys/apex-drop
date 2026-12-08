// THREE LINES (PLAN 9.4, PRs 13 to 17): Petrov Village. The reference is the pack's own simulation of the line from rest at the rim (line.json `sim`,
// carried on each record as `pack_sim`): Shredders' ground and rail law, g 10. It is an upper bound on time, so slower is acceptable, a stall is not.
//   P1 from the Petrov start (at rest), the autopilot with no input meets every built line feature in order, with no respawn
//   P2 kicker take-off speeds within 2 m/s of the pack's simulation (PLAN 9.4); rail entry speeds are reported (the pack's simulation loses 2 to 3 m/s
//      on each landing, our landing keeps the speed along the ground as Shredders does, PARAMS.landTangent)
//   N1 each neighbour kicker (no pack take-off: its lip is read from its own COL), ridden straight up its axis at 8, 11 and 14 m/s with no input, lands
//      clean with no respawn; at 8 and 11 m/s a landing on the snow is within 2 m of Shredders' flight from that lip (at 14 m/s, or on another feature, reported)
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'threelines';
const R = await import('../tools/threelines/ride.mjs');
const B = await import('../src/park/layout/threelines/build.js');
const L = await import('../src/park/layout.js');

const LINE = B.builtRecords().filter((r) => r.line === 'petrov' && r.role === 'line').sort((a, b) => a.order - b.order);
const last = LINE[LINE.length - 1];
const run = R.lineRide('petrov', { maxT: 120, until: last.id });
const first = (id) => run.events.find((e) => e.id === id);
const rows = LINE.map((r) => {
  const e = first(r.id), s = r.pack_sim || {};
  const ref = r.kind === 'kicker' ? s.takeoff_speed_m_s : s.speed_entry_m_s;
  return { id: r.id, name: r.name, t: e?.t, tPack: s.t_entry_s, v: e?.vReal, vPack: ref };
});
console.log('Petrov from rest (real s, m/s):', JSON.stringify(rows.map((q) => [q.id, +(q.t ?? NaN).toFixed(2), q.tPack, +(q.v ?? NaN).toFixed(2), q.vPack])));

test('P1: from the Petrov start, every built line feature in order, no respawn', () => {
  assert.ok(!run.events.some((e) => e.type === 'respawn'), JSON.stringify(run.events.filter((e) => e.type === 'respawn')));
  rows.forEach((q) => assert.ok(q.t !== undefined, `${q.id} not met`));
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].t > rows[i - 1].t, `${rows[i].id} before ${rows[i - 1].id}`);
});

test('P2: kicker take-off speeds within 2 m/s of the pack simulation', () => {
  for (const q of rows) if (q.vPack != null && /Kick/.test(q.name)) assert.ok(Math.abs(q.v - q.vPack) <= 2, JSON.stringify(q));
});

const NEIGHBOURS = B.builtRecords().filter((r) => r.line === 'petrov' && r.role !== 'line' && r.takeoff && /COL/.test(r.takeoff.source));
test('N1: neighbour kickers land clean; on the snow at 8 and 11 m/s within 2 m of Shredders\' flight', () => {
  assert.ok(NEIGHBOURS.length >= 3);
  for (const r of NEIGHBOURS) {
    const k = L.KICKERS.find((q) => q.id === r.id);
    for (const v of [8, 11, 14]) {
      const o = R.takeoffRide(r.id, v, { onAxis: true, before: Math.min(28, k.L + 8) });
      assert.ok(o.took && !o.took.wrong && o.land, `${r.id} at ${v}: ${JSON.stringify(o.took)}`);
      const snow = !o.land.surface || o.land.surface === 'snow';
      console.log(`N1 ${r.id} at ${v}: ${o.dist.toFixed(1)} m against ${o.ref.dist.toFixed(1)}, on ${o.land.surface}, ${o.land.grade}`);
      if (v < 14 && snow) assert.ok(Math.abs(o.dist - o.ref.dist) <= 2, `${r.id} at ${v}: ${o.dist.toFixed(2)} against ${o.ref.dist.toFixed(2)}`);
      assert.ok(!o.rideAway.respawn && o.land.grade !== 'BAIL', `${r.id} at ${v}: ${JSON.stringify(o.land)} ${JSON.stringify(o.rideAway)}`);
    }
  }
});
