// Frozen Wood's own medal thresholds (config MEDALS' rule: the main line's autopilot showcase at about 1.44 x GOLD) and its finish:
// a free-ride map, a run ends at a lift's bottom station (FINISH.atLift), each flow line runs on through its exit into one.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const L = await import('../src/park/layout.js');
const { createRider } = await import('../src/sim/rider.js');
const { createAutopilot } = await import('../src/sim/autopilot.js');

test('FM1: Frozen Wood has its own thresholds, and the score reads them', async () => {
  const { createScore } = await import('../src/sim/score.js');
  assert.deepEqual(L.PARAMS.medals, [['GOLD', 645000], ['SILVER', 322000], ['BRONZE', 129000]]);
  const s = createScore();
  s.run.banked = 350000; // past SILVER here, short of map 1's BRONZE
  assert.equal(s.pace().medal, 'GOLD');
});

test('FM2: every flow line has an exit into a lift bottom station', () => {
  const gates = new Map(L.LIFT_GATES.map((g) => [g.id, g]));
  for (const l of L.FLOW) {
    assert.ok(l.exit && gates.has(l.exit.gate), `${l.id} has an exit`);
    const e = l.exit.pts.at(-1), g = gates.get(l.exit.gate);
    assert.ok(Math.hypot(e[0] - g.at[0], e[1] - g.at[1]) < 0.01, `${l.id} exit ends at ${g.id}`);
    assert.deepEqual(L.LINES[`flow_${l.id}`].slice(-l.exit.pts.length), l.exit.pts);
  }
});

test('FM3: the autopilot on main (Cosy Park) rides into LIFT (2): a finish (the card), then the tow, no respawn', () => {
  const r = createRider(), ap = createAutopilot({ line: 'main', tricks: true, railPops: true });
  const DT = 1 / 120; let seen = 0, resp = 0; const order = [];
  for (let t = 0; t < 200 && order.length < 2; t += DT) {
    r.step(DT, ap.input(r));
    for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'respawn') resp++; if (e.type === 'finish' || e.type === 'lift') order.push(`${e.type} ${e.gate}`); }
  }
  assert.equal(resp, 0);
  assert.deepEqual(order, [`finish ${L.FLOW[0].exit.gate}`, `lift ${L.FLOW[0].exit.gate}`]);
});
