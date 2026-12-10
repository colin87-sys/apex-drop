// Look plan L1 (junkyard-proto/v2-look/FABLE-RIDER-AND-TRAIL-LOOK-PLAN.md, section 2.2): the paint rules as cases,
// deterministic splats, and no allocation over a whole main-line ride.
import test from 'node:test';
import assert from 'node:assert/strict';
import inspector from 'node:inspector/promises';
import { createPaintRules, heatOf, STAMP } from '../src/render/paintRules.js';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import { SPAWN } from '../src/park/zones.js';
import { SIM, PAINT } from '../src/config.js';

function recorder() {
  const recs = [];
  return { recs, sink: (kind, z0, x0, z1, x1, hw, a, b, slot) => recs.push({ kind, z0, x0, z1, x1, hw, a, b, slot }) };
}
const base = (o = {}) => ({ px: 0, pz: 0, heading: 0, lean: 0, steer: 0, speed: 10, onSnow: true, ny: 1, heat: 0, line: false, press: null, ...o });
/** Ride straight down the hill for `m` metres in 6 cm steps. */
function ride(rules, m, o = {}) { for (let z = 0; z <= m; z += 0.06) rules.step(base({ pz: z, ...o })); }
const of = (recs, kind) => recs.filter((r) => r.kind === kind);

test('heat: 0 at x1, 1 at x8 and under FLOW', () => {
  assert.equal(heatOf(1, false), 0);
  assert.equal(heatOf(8, false), 1);
  assert.equal(heatOf(4.5, false), 0.5);
  assert.equal(heatOf(1, true), 1);
});

test('riding straight and slow with no line: the groove only', () => {
  const { recs, sink } = recorder();
  ride(createPaintRules({ sink }), 10);
  assert.ok(of(recs, STAMP.GROOVE).length > 60, 'a groove every 12 cm');
  assert.equal(of(recs, STAMP.SEG).length, 0, 'no paint');
});

test('a carve paints a band on the outside of the turn, wider with the carve', () => {
  const { recs, sink } = recorder();
  ride(createPaintRules({ sink }), 5, { steer: 1, lean: 0.5 }); // a hard right turn: the outside is the left (-px)
  const segs = of(recs, STAMP.SEG);
  assert.ok(segs.length > 20);
  const w = segs[0].hw * 2;
  assert.ok(Math.abs(w - (PAINT.W0 + PAINT.W_CARVE) * PAINT.THIN) < 1e-9, `thin band before the first trick (${w})`);
  assert.ok(segs[0].x0 < 0, 'offset to the outside of the turn');
  const { recs: r2, sink: s2 } = recorder();
  ride(createPaintRules({ sink: s2 }), 5, { steer: 1, lean: 0.5, line: true, heat: 1 });
  const w2 = of(r2, STAMP.SEG)[0].hw * 2;
  assert.ok(Math.abs(w2 - Math.min(PAINT.W_MAX, PAINT.W0 + PAINT.W_CARVE + PAINT.W_HEAT)) < 1e-9, `full width with a line and heat (${w2})`);
});

test('speed alone paints; a line paints at any speed; steep faces and the air do not', () => {
  for (const [o, want] of [[{ speed: 15 }, true], [{ line: true }, true], [{ speed: 15, ny: 0.3 }, false], [{ speed: 15, onSnow: false }, false]]) {
    const { recs, sink } = recorder();
    ride(createPaintRules({ sink }), 3, o);
    assert.equal(of(recs, STAMP.SEG).length > 0, want, JSON.stringify(o));
  }
});

test('?paint=0: grooves only, events paint nothing', () => {
  const { recs, sink } = recorder();
  const rules = createPaintRules({ sink, paint: false });
  ride(rules, 5, { speed: 20, steer: 1, line: true });
  rules.event({ type: 'land', grade: 'PERFECT', x: 0, z: 5, drop: 3, tricks: [1] }, base());
  assert.ok(of(recs, STAMP.GROOVE).length > 0);
  assert.equal(recs.filter((r) => r.kind !== STAMP.GROOVE).length, 0);
});

test('a press stamps at the pressed end of the board', () => {
  const { recs, sink } = recorder();
  ride(createPaintRules({ sink }), 3, { line: true, press: 'nose', heading: Math.PI / 2 }); // facing +px
  const s = of(recs, STAMP.SEG)[3];
  assert.ok(Math.abs(s.x1 - PAINT.PRESS_AT) < 1e-9, `the nose is ${PAINT.PRESS_AT} m ahead (${s.x1})`);
});

test('landings: each landed trick steps the slot; clean a dot, PERFECT and STOMPED a star, sketchy an ink-only skid', () => {
  const { recs, sink } = recorder();
  const rules = createPaintRules({ sink });
  const s = base();
  rules.event({ type: 'land', grade: 'CLEAN', x: 0, z: 0, drop: 2, tricks: [1] }, s);
  assert.equal(rules.slot, 1);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].kind, STAMP.DOT);
  assert.equal(recs[0].hw, PAINT.SPLAT_R);
  assert.equal(recs[0].slot, 1);
  recs.length = 0;
  rules.event({ type: 'land', grade: 'PERFECT', x: 3, z: 9, drop: 3, tricks: [1] }, s);
  assert.equal(rules.slot, 2);
  const core = recs[0], spokes = of(recs, STAMP.SEG).length, drops = of(recs, STAMP.DOT).length - 1;
  assert.ok(Math.abs(core.hw - (PAINT.STAR_R0 + PAINT.STAR_R_DROP * 3)) < 1e-9, `core radius ${core.hw}`);
  assert.ok(spokes >= PAINT.SPOKES[0] && spokes <= PAINT.SPOKES[1], `${spokes} spokes`);
  assert.equal(drops, PAINT.DROPS);
  assert.ok(recs.length <= 21, 'a star is at most 21 quads');
  recs.length = 0;
  rules.event({ type: 'land', grade: 'CLEAN', x: 0, z: 30, drop: 40, tricks: [] }, s);
  rules.event({ type: 'stomp', kind: 'STOMPED' }, s);
  assert.equal(recs[1].hw, PAINT.STAR_R_MAX, 'the star core is capped');
  recs.length = 0;
  rules.event({ type: 'land', grade: 'SKETCHY', x: 0, z: 50, drop: 2, tricks: [1] }, s);
  assert.ok(recs.length >= 3 && recs.every((r) => r.kind === STAMP.SEG && r.a < 0.3), 'ink only');
  assert.equal(rules.slot, 2, 'a sketchy landing does not step the colour');
  rules.event({ type: 'respawn' }, s);
  assert.equal(rules.slot, 0);
  recs.length = 0;
  rules.event({ type: 'land', grade: 'CLEAN', rail: true, x: 0, z: 0, tricks: [1] }, s);
  assert.equal(recs.length, 0, 'nothing on a rail');
});

test('a perfect pop paints a tick across the lip in the accent; a slash a fan of strokes', () => {
  const { recs, sink } = recorder();
  const rules = createPaintRules({ sink });
  rules.event({ type: 'takeoff', perfect: true, x: 2, z: 10 }, base());
  assert.equal(recs.length, 1);
  assert.equal(recs[0].slot, 2);
  assert.ok(Math.abs(Math.hypot(recs[0].x1 - recs[0].x0, recs[0].z1 - recs[0].z0) - PAINT.TICK_W) < 1e-9);
  assert.ok(Math.abs(recs[0].z1 - recs[0].z0) < 1e-9, 'across the travel');
  recs.length = 0;
  rules.event({ type: 'slash' }, base({ lean: 0.4 }));
  assert.equal(recs.length, PAINT.SLASH_STROKES);
  assert.ok(recs.every((r) => r.x1 < r.x0), 'to the outside (left of a right turn)');
});

test('splats are deterministic: the same landing paints the same picture', () => {
  const run = () => { const { recs, sink } = recorder(); const r = createPaintRules({ sink }); r.event({ type: 'land', grade: 'PERFECT', x: 12.3, z: 456.7, drop: 4, tricks: [1] }, base()); return JSON.stringify(recs); };
  assert.equal(run(), run());
});

test('the rules allocate nothing over a main-line ride (18,000 steps)', async () => {
  const rider = createRider({ spawn: SPAWN }), auto = createAutopilot({ line: 'main', railPops: true, tricks: true }), score = createScore();
  let n = 0;
  const rules = createPaintRules({ sink: () => { n++; } });
  const S = base();
  const steps = [];
  for (let i = 0; i < 18000; i++) { // record the ride first, so the rider's own garbage is left out
    rider.step(SIM.DT, auto.input(rider));
    for (let k = 0; k < rider.events.length; k++) score.event(rider.events[k], rider);
    const ev = rider.events.length ? rider.events.slice() : null;
    rider.events.length = 0;
    score.step(SIM.DT, rider);
    steps.push([rider.x, rider.z, rider.heading, rider.lean, rider.steer || 0, rider.speedNow || 0, rider.mode === 'RIDE', heatOf(score.shownMul(), score.flowOn), !!score.line, rider.press || null, ev]);
  }
  const play = () => {
    for (const st of steps) {
      S.px = st[0]; S.pz = st[1]; S.heading = st[2]; S.lean = st[3]; S.steer = st[4]; S.speed = st[5]; S.onSnow = st[6]; S.heat = st[7]; S.line = st[8]; S.press = st[9];
      rules.step(S);
      if (st[10]) for (const e of st[10]) rules.event(e, S);
    }
  };
  play(); // warm the JIT
  // the heap sampling profiler (every 64 bytes) over two rides: what the rules' own functions allocate. The sampler
  // is statistical and shares the process with the test runner, so the quietest of three passes is the measure.
  let kb = Infinity;
  for (let pass = 0; pass < 3; pass++) {
    const session = new inspector.Session();
    session.connect();
    await session.post('HeapProfiler.startSampling', { samplingInterval: 64 });
    play(); play();
    const { profile } = await session.post('HeapProfiler.stopSampling');
    session.disconnect();
    let bytes = 0;
    const walk = (nd) => { if (/paintRules\.js$/.test(nd.callFrame.url)) bytes += nd.selfSize; nd.children.forEach(walk); };
    walk(profile.head);
    kb = Math.min(kb, bytes / 1024);
  }
  assert.ok(n > 10000, `stamps were made (${n})`);
  assert.ok(kb < 16, `${kb.toFixed(1)} KB over two rides of 18,000 steps`);
});

// PEAK PARK AAA deep snow (WP3, PLAN.md 2.8): the trench (A) rides on the groove
test('deep snow: a TRENCH record with each groove while S.trench is over 0, as wide as the carve, never on its own; none without the deep look', () => {
  const { recs, sink } = recorder();
  const rules = createPaintRules({ sink });
  ride(rules, 6, { trench: 0.5, powder: 1 });
  const g = of(recs, STAMP.GROOVE), t = of(recs, STAMP.TRENCH);
  assert.ok(t.length > 40 && t.length === g.length, `${t.length} trench, ${g.length} groove`);
  for (let i = 0; i < t.length; i++) {
    assert.deepEqual([t[i].z0, t[i].x0, t[i].z1, t[i].x1], [g[i].z0, g[i].x0, g[i].z1, g[i].x1], 'the same segment');
    assert.equal(t[i].a, 0.5); assert.equal(t[i].hw, 0.25); // 0.5 m straight
  }
  // the record order keeps every trench right after its groove (so a frame stamps exactly when it did before)
  for (let i = 0; i < recs.length; i++) if (recs[i].kind === STAMP.TRENCH) assert.equal(recs[i - 1].kind, STAMP.GROOVE);
  const c = recorder(); ride(createPaintRules({ sink: c.sink }), 4, { trench: 0.5, lean: 0.6, steer: 0.1 });
  assert.equal(of(c.recs, STAMP.TRENCH)[0].hw, 0.5, '1.0 m carving');
  for (const tr of [0, undefined]) { const n = recorder(); ride(createPaintRules({ sink: n.sink }), 4, { trench: tr }); assert.equal(of(n.recs, STAMP.TRENCH).length, 0); }
  // the paint and the groove are the same records with and without the trench
  const a = recorder(), b = recorder();
  ride(createPaintRules({ sink: a.sink }), 8, { speed: 16, steer: 0.5, lean: 0.3 });
  ride(createPaintRules({ sink: b.sink }), 8, { speed: 16, steer: 0.5, lean: 0.3, trench: 0.4, powder: 1 });
  assert.deepEqual(b.recs.filter((r) => r.kind !== STAMP.TRENCH), a.recs);
});

test('deep snow: a landing in powder leaves a crater with the next groove (deeper and wider with the drop); none on groomed, rails or without the deep look', () => {
  const land = (s, ev = {}) => { const { recs, sink } = recorder(); const rules = createPaintRules({ sink, paint: false }); rules.event({ type: 'land', grade: 'CLEAN', x: 1, z: 2, drop: 3, surface: 'snow', ...ev }, base(s)); ride(rules, 1, s); return of(recs, STAMP.CRATER); };
  const c = land({ trench: 0, powder: 1 });
  assert.equal(c.length, 1);
  assert.deepEqual([c[0].x0, c[0].z0], [1, 2]);
  assert.ok(c[0].a > 0.5 && c[0].a <= 1 && c[0].hw >= 0.55 && c[0].hw <= 0.9);
  const big = land({ trench: 0, powder: 1 }, { drop: 6 })[0], small = land({ trench: 0, powder: 1 }, { drop: 0.5 })[0];
  assert.ok(big.a > small.a && big.hw > small.hw);
  assert.equal(land({ trench: 0, powder: 0 }).length, 0);
  assert.equal(land({ trench: 0, powder: 1 }, { rail: true }).length, 0);
  assert.equal(land({ powder: 1 }).length, 0, 'S.trench undefined: no deep look');
});
