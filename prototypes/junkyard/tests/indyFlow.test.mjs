// 540 INDY flow: the course's take-offs and landings line up. On the main line (start, Zone 1's deck, RL05 to RL06, JUMP1, AJ1, AJ2) every take-off is met at its design speed (the run-in
// governor reads it at the lip: play.gov.lipTarget), flies clear of what stands on its table (the ball beside JUMP1's lane, over the big X's crossing off AJ2) and lands on its own landing slope,
// past the knuckle, and the rider carries on into the next feature. Before: lips met at 13 to 15 m/s against 17 to 20, tables cased, the ball and the big X met square, ST1's rail box smacked.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'indy540';
const L = await import('../src/park/layout.js');
const { createRider } = await import('../src/sim/rider.js');
const { createAutopilot } = await import('../src/sim/autopilot.js');

const DT = 1 / 120;
const K = Object.fromEntries(L.KICKERS.map((k) => [k.id, k]));

function rideMain() {
  const r = createRider(), ap = createAutopilot({ line: L.LINES.main });
  const airs = [], hits = [], grinds = [], ends = [];
  let t = 0, cur = null, finish = null, resp = 0;
  while (t < 200 && finish === null) {
    r.step(DT, ap.input(r)); t += DT;
    if (r.mode === 'AIR' && !cur) cur = { x: r.x, z: r.z, v3: Math.hypot(r.vx, r.vy, r.vz) };
    for (const e of r.events) {
      if (e.type === 'finish') finish = e.time;
      if (e.type === 'respawn') resp++;
      if (e.type === 'smack' || e.type === 'air-hit') hits.push(e.id);
      if (e.type === 'grind') grinds.push(e.rail);
      if (e.type === 'grind-end') ends.push(`${e.rail}:${e.how}`);
      if (e.type === 'land' && cur) { airs.push({ ...cur, x1: r.x, z1: r.z, grade: e.grade, speed: r.speedNow, rail: !!e.rail || r.mode === 'GRIND' }); cur = null; }
    }
    r.events.length = 0;
    if (r.mode !== 'AIR' && cur && r.mode === 'GRIND') cur = null;
  }
  return { airs, hits, grinds, ends, finish, resp };
}
const M = rideMain();

test('flow: the main line finishes with no respawn and no smack or air hit on anything', () => {
  assert.ok(M.finish !== null, 'finishes');
  assert.equal(M.resp, 0);
  assert.deepEqual(M.hits, []);
});

test('flow: Zone 1 deck to RL05 to RL06: the rail box is ridden, not smacked', () => {
  assert.ok(M.grinds.includes('RL05') && M.grinds.includes('RL06'), JSON.stringify(M.grinds));
  // the bend from RL05 (flat) into RL06 (25 degrees down) is one line: the grind carries on across the joint, no hop off and no air
  assert.ok(M.ends.includes('RL05:chain'), JSON.stringify(M.ends));
});

for (const id of ['JUMP1', 'AJ1', 'AJ2']) {
  test(`flow: ${id} is met at its design speed and lands on its landing, past the knuckle, then the line carries on`, () => {
    const k = K[id];
    const a = M.airs.find((q) => Math.abs(q.z - k.c[1]) < 4 && Math.abs(q.x - k.c[0]) < k.W / 2 + 1);
    assert.ok(a, `${id}: an air off its lip`);
    assert.ok(a.v3 >= 0.93 * k.v, `${id}: met at ${a.v3.toFixed(1)} m/s against design ${k.v.toFixed(1)}`);
    assert.ok(a.z1 - k.c[1] >= 20, `${id}: lands ${(a.z1 - k.c[1]).toFixed(1)} m past the lip (the table and knuckle end about 20 m on)`);
    assert.ok(['CLEAN', 'PERFECT'].includes(a.grade), `${id}: ${a.grade}`);
    assert.ok(a.speed >= 12, `${id}: leaves the landing at ${a.speed.toFixed(1)} m/s`);
  });
}

test('medals: 540 INDY has its own thresholds (map 1\'s scaled to the run\'s length, x 0.33), and the score reads them', async () => {
  const { createScore } = await import('../src/sim/score.js');
  assert.deepEqual(L.PARAMS.medals, [['GOLD', 670000], ['SILVER', 335000], ['BRONZE', 135000]]);
  const s = createScore();
  s.run.banked = 400000; // a run that was BRONZE against map 1's numbers
  assert.equal(s.pace().medal, 'GOLD'); // past SILVER here: the next medal is GOLD
});

test('flow: AJ2 clears the big X with room: its design speed is raised to fly 2 m over the crossing, and a lane 6 m wide around it rides over with no smack', () => {
  const k = K.AJ2;
  assert.equal(k.clear?.over, 'BIGX1');
  assert.ok(k.v > k.clear.vWas, `${k.v} over ${k.clear.vWas}`);
  const X = L.SOLIDS3D.filter((s) => s.extra?.group === 'BIGX1').map((s) => s.body);
  const top = (x, z) => { let t = -Infinity; for (const b of X) for (let y = b.aabb3.y0; y <= b.aabb3.y1; y += 0.05) { const d = [x - b.c[0], y - b.c[1], z - b.c[2]]; if (b.ax.every((a, i) => Math.abs(a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) <= b.half[i])) t = Math.max(t, y); } return t; };
  const mid = k.c[0] + Math.cos(k.rot * Math.PI / 180) * k.clear.lane;
  for (const dx of [-3, 0, 2]) {
    const x0 = mid + dx, r = createRider({ spawn: { x: x0, z: k.c[1] - 95, heading: 0 } }), ap = createAutopilot({ line: [[x0, k.c[1] - 120], [x0, k.c[1] + 200]] });
    let gap = Infinity, smack = false, land = null;
    for (let t = 0; t < 12 && land === null; t += DT) {
      r.step(DT, ap.input(r));
      if (r.mode === 'AIR' && r.z > k.c[1] + 10 && r.z < k.c[1] + 25) { const tp = top(r.x, r.z); if (tp > -Infinity) gap = Math.min(gap, r.y - tp); }
      for (const e of r.events) { if (e.type === 'smack' || e.type === 'air-hit') smack = true; if (e.type === 'land' && r.z > k.c[1] + 5) land = e.grade; }
      r.events.length = 0;
    }
    assert.ok(!smack, `lane ${dx}: smacked the X`);
    assert.ok(gap >= 0.9, `lane ${dx}: ${gap.toFixed(2)} m over the X`);
    assert.ok(['CLEAN', 'PERFECT'].includes(land), `lane ${dx}: landed ${land}`);
  }
});
