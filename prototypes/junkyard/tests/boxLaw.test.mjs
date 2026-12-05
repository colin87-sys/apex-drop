// Stage C9 (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 1.2): a rideable box's side out of the hop's reach
// answers with the law, on the snow and in the air, as any object's does: dead-on a KNOCKBACK, 45 degrees a SMACK
// deflected by the law (no look-ahead turn along the wall), never inside the box.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { SOLIDS, solidAt } from '../src/park/solids.js';
import { DEFLECT } from '../src/config.js';

const DT = 1 / 120, DEG = Math.PI / 180;
const D1 = SOLIDS.find((s) => s.id === 'D1'); // a container on its side, 2.6 m over the snow at its uphill face
const FX = (D1.px0 + D1.px1) / 2, FZ = D1.pz0;
const inBox = (r) => { const s = solidAt(r.x, r.z); return !!s && s.id === 'D1' && r.y < s.top - 0.3; };

function run(v, ang, { pop = null, T = 1.6 } = {}) {
  const r = createRider({ spawn: { x: FX - Math.sin(ang) * 8, z: FZ - Math.cos(ang) * 8, heading: ang } });
  r.speed = v;
  const ev = [];
  let inside = 0, held = true, popped = false;
  for (let t = 0; t < T; t += DT) {
    const along = (r.x - FX) * Math.sin(ang) + (r.z - FZ) * Math.cos(ang);
    if (held && r.mode === 'RIDE' && along < -2) { r.speed = v; r.heading = ang; } else held = false;
    const p = pop !== null && !popped && along >= -pop;
    if (p) popped = true;
    r.step(DT, { pop: p });
    ev.push(...r.events); r.events.length = 0;
    if (inBox(r)) inside++;
  }
  return { r, ev, inside };
}

// (K1's lip is just uphill of D1: at 20 m/s the rider meets the side in the air, at 8 m/s on the snow)
test('C9: dead-on into a container\'s side: a KNOCKBACK on the snow, a dead-on SMACK in the air; never a turn along it', () => {
  const g = run(8, 0);
  const s = g.ev.find((e) => e.type === 'smack' || (e.type === 'wall' && e.sev));
  assert.ok(s && (s.knockback || s.turned >= DEFLECT.KNOCK_TURN) && s.mat === 'metal', JSON.stringify(s));
  assert.equal(g.inside, 0);
  const a = run(20, 0);
  const sa = a.ev.find((e) => e.type === 'smack');
  assert.ok(sa && sa.id === 'D1' && sa.turned >= DEFLECT.KNOCK_TURN, JSON.stringify(sa));
  assert.equal(a.inside, 0);
  assert.equal(a.r.stats.respawns + g.r.stats.respawns, 0);
});

test('C9: 45 degrees into the side is a SMACK deflected by the law (turned about 84 degrees), never inside', () => {
  const o = run(20, 45 * DEG);
  const w = o.ev.find((e) => e.type === 'wall' && e.sev);
  assert.ok(w && w.sev === 'smack' && w.solid === 'D1', JSON.stringify(w));
  assert.ok(w.turned > 70 && w.turned < 95, `turned ${w.turned}`);
  assert.equal(o.inside, 0);
});

test('C9: in the air the side answers with the AIR law: a SMACK or BUMP, never through the box', () => {
  const o = run(16, 20 * DEG, { pop: 2.5, T: 2 });
  const h = o.ev.find((e) => (e.type === 'smack' || e.type === 'air-hit') && e.id === 'D1');
  assert.ok(h, JSON.stringify(o.ev.filter((e) => e.type === 'wall' || e.type === 'takeoff')));
  assert.equal(o.inside, 0);
});

test('C9: BOX_LAW off restores the look-ahead turn along the wall', () => {
  DEFLECT.BOX_LAW = false;
  try {
    const o = run(20, 0);
    assert.ok(!o.ev.some((e) => e.type === 'smack' && e.knockback));
    assert.equal(o.inside, 0);
  } finally { DEFLECT.BOX_LAW = true; }
});
