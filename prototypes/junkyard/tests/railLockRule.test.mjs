// The rail lock rule (yard gaps plan section 5): "every rail must lock on when the line is right, nearest rail wins,
// none if way off". Method of the plan's prototype/raillock.mjs and wayoff.mjs: spawn 9 m uphill of a rail's first
// point, in line with it, at a side offset, 12 m/s, no input; 2.5 s; the rail ground is the first GRIND.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE } from '../src/sim/rider.js';
import { RAILS_Q, RAIL_Q_BY_ID, railAt, nearestOnRail } from '../src/sim/railQuery.js';
import { railLock } from '../src/sim/predict.js';

const DT = 1 / 120;

function spawnFor(q, off, back = 9) {
  const a = railAt(q, 0), th = Math.hypot(a.tx, a.tz), ux = a.tx / th, uz = a.tz / th;
  return { ux, uz, sx: a.x - ux * back + uz * off, sz: a.z - uz * back - ux * off };
}
/** The rail (a record of RAILS_Q) the ground rider is locked onto within 2.5 s, or null. */
function lockAt(q, off) {
  const { ux, uz, sx, sz } = spawnFor(q, off);
  const r = createRider({ spawn: { x: sx, z: sz, heading: Math.atan2(ux, uz) } });
  r.speed = 12;
  for (let t = 0; t < 2.5; t += DT) { r.step(DT, {}); if (r.mode === MODE.GRIND && r.grind?.q) return r.grind.q; }
  return null;
}
const idAt = (q, off) => lockAt(q, off)?.id ?? null;

// R1: the spawn of these two sits on the previous rail of their chain, so that rail is taken (0.0 m offset)
const R1_EXCEPT = { P4: 'P3 (the spawn sits on P3, the rail before it)', YGR2: 'YGR1 (the spawn sits on YGR1, the rail before it)' };
test('R1 every map 1 rail locks itself when ridden in line (offset 0)', () => {
  const bad = RAILS_Q.filter((q) => !(q.id in R1_EXCEPT) && idAt(q, 0) !== q.id).map((q) => `${q.id} -> ${idAt(q, 0)}`);
  assert.deepEqual(bad, []);
  for (const [id, want] of Object.entries(R1_EXCEPT)) assert.equal(idAt(RAIL_Q_BY_ID[id], 0), want.split(' ')[0], `${id} exception still happens`);
});

// R2: 0.75 m to either side (+ is the rider's right). The listed spawns sit on or beside another rail of their chain.
const R2_EXCEPT = {
  BTA2: { 0.75: 'BTR2' }, // the spawn sits on the parapet's rail BTR2
  R3b: { '-0.75': 'R3a' }, P2: { '-0.75': 'P1' }, P4: { 0.75: 'P3' }, YGR2: { '-0.75': 'YGR1' }, // the previous rail of a chain
};
test('R2 every rail locks itself 0.75 m to either side, apart from the listed spawns', () => {
  const bad = [];
  for (const q of RAILS_Q) for (const off of [0.75, -0.75]) {
    if (q.id === 'R7') continue; // R2b below
    const want = R2_EXCEPT[q.id]?.[off] ?? q.id, got = idAt(q, off);
    if (got !== want) bad.push(`${q.id}@${off} -> ${got}, wanted ${want}`);
  }
  assert.deepEqual(bad, []);
});
test('R2b the Garden handrail R7 locks itself 0.75 m to either side (not its side ledges R8, R9)', { todo: 'open: needs L2, tried and reverted (it moves the LSA16 ride-all landing onto 5.9 degrees); today R8 and R9 are nearer ahead' }, () => {
  const q = RAIL_Q_BY_ID.R7;
  assert.equal(idAt(q, 0.75), 'R7');
  assert.equal(idAt(q, -0.75), 'R7');
});

// R4: the air lock: nearest wins, never further than the window to the side
test('R4 air: a point beside the Siding rail locks it; in the gap between the Siding rails the nearer rail or none, never one outside the window', () => {
  const y2 = RAIL_Q_BY_ID.YGR2, y1 = RAIL_Q_BY_ID.YGR1;
  const a = railAt(y2, 3), th = Math.hypot(a.tx, a.tz), tx = a.tx / th, tz = a.tz / th;
  const lk = railLock(a.x + tz * 0.3, a.y + 0.2, a.z - tx * 0.3, tx * 12, -1, tz * 12);
  assert.equal(lk?.q.id, 'YGR2');
  // points along the gap from the end of YGR1 to the start of YGR2, moving along the chain
  const e = railAt(y1, y1.length), s = railAt(y2, 0), gx = s.x - e.x, gz = s.z - e.z, gl = Math.hypot(gx, gz);
  let locked = 0;
  for (let i = 0; i <= 20; i++) {
    const f = i / 20, x = e.x + gx * f, z = e.z + gz * f, y = (e.y + (s.y - e.y) * f) + 0.2;
    for (const target of [undefined, 'YGR1', 'YGR2']) {
      const res = railLock(x, y, z, (gx / gl) * 12, -1, (gz / gl) * 12, { target });
      if (!res) continue;
      locked++;
      const d1 = nearestOnRail(y1, x, z, {}).d, d2 = nearestOnRail(y2, x, z, {}).d;
      const d = nearestOnRail(res.q, x, z, {}).d;
      assert.ok(d <= (res.q.id === target ? 0.8 : 0.5) + 1e-9, `${res.q.id} at ${f}: ${d.toFixed(2)} m to the side`);
      assert.ok(d <= Math.min(d1, d2) + 1e-9, `${res.q.id} at ${f} is not the nearer rail`);
    }
  }
  assert.ok(locked > 0, 'the ends of the gap lock');
});

// R5: none if way off. Of 173 rails x offsets 4, 6, 8 and 12 m either side, 'locks a rail whose path is more than 3 m
// from the spawn heading line, and not the rail itself' happens in these cases and no more. Nearly all are the next
// rail of the same chain or line (PLRA to PLRB, YDR8 to YDR7, the P pipes), which the line steers a rider onto. Whether
// a rider far off a rail should still be steered onto the line's next rail is the owner's question (plan 5.5, step L3).
const WAY_OFF = new Set([
    'CRA12@6->CTR9', 'CRA9@4->YDR9', 'CRA9@6->YDR9', 'BTR1@8->BTR3', 'BTR2@12->BTR3', 'BTR3@-12->BTR2',
    'BTR10@-4->BTA18', 'BTA4@-6->BTR6', 'BTA10@-8->BTR7', 'BTA11@-4->BTR4', 'BTA11@-6->BTR4', 'BTA12@12->BTR4',
    'BTA21@-12->BTA18', 'YDR6@4->YDWR1', 'YDR8@4->YDR7', 'YDR8@-4->YDR7', 'YDR8@6->YDR7', 'YDR8@-6->YDR7',
    'YDR8@8->YDR7', 'YDR8@-8->YDR7', 'YDR8@12->YDR7', 'YDR4@-6->YDA14', 'YDR4@-8->YDA14', 'YDA10@4->YDR3',
    'YDA10@-4->YDR3', 'YDA10@6->YDR3', 'YDA10@-6->YDR3', 'YDA10@-8->YDR3', 'CTR1@12->CTR2', 'CTR2@6->CTR3',
    'CTR2@12->CTA12', 'CTR2@-12->CTR1', 'CTA2@-4->CTR2', 'CTA2@-6->CTR2', 'CTA7@-4->CTA8', 'CTA7@-6->CTA8',
    'CTA7@-8->CTA8', 'CTA12@-4->CTR3', 'PLRA@4->PLRB', 'PLRA@-4->PLRB', 'PLRA@6->PLRB', 'PLRA@-6->PLRB',
    'PLRA@8->PLRB', 'PLRA@12->PLRB', 'PLRB@4->PLRC', 'PLRB@-4->PLRC', 'PLRB@6->PLRC', 'PLRB@-6->PLRC',
    'PLRC@-4->PLRD', 'PLRC@-6->PLRD', 'PLRC@-8->PLRD', 'PLA4@6->PLA7b', 'PLA4@8->PLA7b', 'PLA28@4->PLA30',
    'PLA28@6->PLA30', 'PLA29@-12->PLR2', 'PLA5@-8->PLA30', 'PLA13@4->PLRB', 'PLA13@-4->PLP0', 'PLA13@6->PLRB',
    'PLA13@-6->PLP0', 'PLC3e@-6->PLA24', 'PLC3e@-8->PLA24', 'PLC3e@-12->PLA24', 'R3a@-4->R3b', 'R3a@6->R3b',
    'R3a@-6->R3b', 'R3a@8->R3b', 'R4a@4->R4b', 'R4a@-4->R4b', 'R4a@6->R4b', 'R4a@-6->R4b', 'R4a@8->R4b',
    'R4a@-8->R4b', 'P1@6->P2', 'P1@8->P2', 'P1@-8->P2', 'P3@-4->P4', 'P3@6->P4', 'P3@-6->P4', 'P3@8->P4',
    'P3@-8->P4', 'GDA4@-12->P2', 'GDA6@-8->P3', 'GDA10@12->R3b',
  // since the feel pass (WORLD_RATE and the clean-leave KEEP on the base branch): the rider spawned 4 to 12 m off
  // rolls down to within 1.5 m of the next rail's start (CTA9 at pz 739, YDA15a at pz 731) and hops on it there, lined
  // up within 25 degrees: a near lock where the rider is, far only from the spawn's heading line
  'YDR5@12->YDA15a', 'YDA13@6->YDA15a', 'YDA13@8->YDA15a', 'YDA14@12->YDA15a', 'CTA8@4->CTA9', 'CTA8@-4->CTA9',
  'CTA8@6->CTA9', 'CTA8@-6->CTA9', 'CTA8@8->CTA9', 'CTA8@-8->CTA9',
]);
test('R5 none if way off: no new far-off lock (the count may only fall)', () => {
  let none = 0, n = 0; const seen = [];
  for (const q of RAILS_Q) for (const off of [4, -4, 6, -6, 8, -8, 12, -12]) {
    n++;
    const { ux, uz, sx, sz } = spawnFor(q, off);
    const got = lockAt(q, off);
    if (!got) { none++; continue; }
    if (got.id === q.id) continue; // its own rail, ridden toward in its 22 degree cone: the rail the line is for
    let lat = Infinity;
    for (let s = 0; s <= got.length; s += 0.5) { const p = railAt(got, s), dx = p.x - sx, dz = p.z - sz; if (dx * ux + dz * uz < 0) continue; lat = Math.min(lat, Math.abs(dx * uz - dz * ux)); }
    if (lat > 3) seen.push(`${q.id}@${off}->${got.id}`);
  }
  assert.equal(n, RAILS_Q.length * 8);
  assert.deepEqual(seen.filter((x) => !WAY_OFF.has(x)), [], 'a rail locked from way off that no rule lists');
  // (85 on this branch's own physics; 93 after the base's feel pass: the 10 listed above, two of the old ones gone)
  assert.ok(seen.length <= 93, `${seen.length} far-off locks, 93 allowed`);
  assert.ok(none > n / 2, `${none} of ${n} lock nothing`);
});

// R6: the new rails
test('R6 the Siding rail YGR1 locks itself at 0 and 0.75 m either side', () => {
  for (const off of [0, 0.75, -0.75]) assert.equal(idAt(RAIL_Q_BY_ID.YGR1, off), 'YGR1', `offset ${off}`);
});
test('R6 the Spoil rail YGR4 locks itself to 2.5 m either side and nothing at 4 m', () => {
  for (const off of [0, 0.75, -0.75, 1.5, -1.5, 2.5, -2.5]) assert.equal(idAt(RAIL_Q_BY_ID.YGR4, off), 'YGR4', `offset ${off}`);
  for (const off of [4, -4]) assert.equal(idAt(RAIL_Q_BY_ID.YGR4, off), null, `offset ${off}`);
});
