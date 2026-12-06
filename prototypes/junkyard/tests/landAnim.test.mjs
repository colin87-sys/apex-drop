// Air plan LF2 (FABLE-AIR-CONTROLS-AND-LANDING-PLAN.md 5.3) and pipe plan P4's clips C8 and C9: the reach for the
// snow, the held low ride after a long landing, the stand-up with its flourish and the carve out, the presses on
// one end, the push-off, the lip stall and the handplant. Each fed made-up rider states, as the contact sheet does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRiderAnim, ANIM } from '../src/render/riderAnim.js';
import { createTrickPose } from '../src/render/trickPose.js';
import { LANDFX } from '../src/config.js';
import { ankleWorld, mountWorld, qmul, qaxis, qrot, riderWorld } from '../src/vendor/apex/ik.js';
import { ANKLE_HEIGHT } from '../src/vendor/apex/vehicleRigs.js';

const DT = 1 / 120;
const T0 = { yaw: 0, pitch: 0, tilt: 0, shifty: 0, grab: null, grabBlend: 0, grabT: 0, active: null, sign: 0 };
const S = (o = {}) => ({ mode: 'RIDE', speed: 14, steer: 0, switch: false, grind: null, zone: false, press: false, pressEnd: null, lip: null, airLeft: 0, paused: false, trick: { ...T0 }, set: null, duck: false, ...o });
const hipsY = (a) => { const p = [0, 0, 0], q = [0, 0, 0, 1]; riderWorld(a.pose, 'hips', p, q); return p[1]; };
const TOES = qaxis(0, 1, 0, -Math.PI / 2, [0, 0, 0, 1]);
function feetOn(a) {
  const mir = a.mirrored;
  let worst = 0;
  for (const [side, mount] of [[mir ? 'R' : 'L', 'bindFront'], [mir ? 'L' : 'R', 'bindBack']]) {
    const p = [0, 0, 0], q = [0, 0, 0, 1], dd = [0, 0, 0];
    mountWorld(a.pose, mount, p, q); qmul(q, TOES, q); qrot(q, [0, ANKLE_HEIGHT, 0.035], dd);
    const k = ankleWorld(a.pose, side);
    worst = Math.max(worst, Math.hypot(k[0] - p[0] - dd[0], k[1] - p[1] - dd[1], k[2] - p[2] - dd[2]));
  }
  return worst;
}

/** An air of `air` s, a landing event, then `after` s on the snow; samples { t, hips, clips } after touchdown. */
function landing({ air = 1.6, land = {}, after = 2.2, ride = {}, at = null } = {}) {
  const a = createRiderAnim();
  for (let t = 0; t < 1; t += DT) a.update(DT, S(ride));
  const rest = hipsY(a);
  a.event({ type: 'takeoff', kind: 'pop', air });
  let reach = false;
  for (let t = 0; t < air; t += DT) { a.update(DT, S({ mode: 'AIR', airLeft: Math.max(0, air - t) })); reach ||= a.clips().includes('board_land_reach'); }
  a.event({ type: 'land', grade: 'CLEAN', airTime: air, drop: 1.5, tricks: [], ...land });
  const out = [];
  const clips = new Set();
  let worst = 0;
  for (let t = 0; t < after; t += DT) {
    if (at) at(a, t);
    a.update(DT, S(ride));
    for (const c of a.clips()) clips.add(c);
    worst = Math.max(worst, feetOn(a));
    assert.ok(a.pose.q.every(Number.isFinite) && a.pose.t.every(Number.isFinite));
    out.push({ t, hips: hipsY(a), clips: a.clips() });
  }
  return { rest, out, clips, reach, worst, a };
}
/**
 * Seconds after touchdown the hips stay at least `dy` under riding height (the longest such stretch's end). (It took
 * the last low sample until FABLE-RIDE-LEAN-AND-FLOW-PLAN's carve keys: their deeper knees take the carve out's own
 * dip, a separate and shorter stretch about 0.3 s after the stand-up, under 6 cm too.)
 */
const lowFor = (r, dy) => {
  let best = 0, bestEnd = 0, start = null;
  for (const o of r.out) {
    if (o.hips < r.rest - dy) { if (start === null) start = o.t; if (o.t - start >= best) { best = o.t - start; bestEnd = o.t; } } else start = null;
  }
  return bestEnd;
};

test('a long landing holds the low ride 0.5 to 1 s, then stands up; a short hop does not hold', () => {
  for (const grade of ['CLEAN', 'PERFECT', 'STOMPED', 'SKETCHY']) {
    const r = landing({ land: grade === 'STOMPED' ? { grade: 'PERFECT', stomp: 'STOMPED' } : { grade } });
    const low = lowFor(r, 0.06);
    // standing again once the carve out is done (the carve itself rides a little lower, as any carve)
    const back = r.out.find((o) => o.t > 2.0);
    console.log(`  ${grade}: low (6 cm under riding) until ${low.toFixed(2)} s, at 2.0 s ${(100 * (r.rest - back.hips)).toFixed(1)} cm under; feet ${(r.worst * 1000).toFixed(2)} mm`);
    if (grade === 'SKETCHY') assert.ok(low > 0.3 && low < 0.9, // (the flow layer's gain: a SKETCHY sags a little deeper and so stays under the 6 cm line a little longer)
       `${grade} ${low}`);
    // (T3: a STOMP's hold is 0.12 s after its 0.08 s down and it stands into its rebound by 0.38 s, plan 4.7: under 0.5 s on purpose)
    else if (grade === 'STOMPED') assert.ok(low >= 0.3 && low <= 1.05, `${grade} low until ${low}`);
    else assert.ok(low >= 0.5 && low <= 1.05, `${grade} low until ${low}`);
    assert.ok(r.rest - back.hips < 0.015, `${grade}: standing again by 2.0 s`);
    assert.ok(r.clips.has('board_land_low'), grade);
    assert.ok(r.worst < 0.01, `${grade}: feet on the bindings (${r.worst})`);
    assert.ok(r.reach, `${grade}: the air reached for the snow`);
  }
  const hop = landing({ air: 0.5 });
  assert.ok(!hop.reach && !hop.clips.has('board_land_low'), 'a short hop: no reach, no held low ride');
  assert.ok(lowFor(hop, 0.06) < lowFor(landing(), 0.06) - 0.2, 'the hop comes up sooner');
});

test('the stand-up: a STOMP flourish by what the air was, a SKETCHY its own, a CLEAN plain', () => {
  const st = { grade: 'PERFECT', stomp: 'STOMPED' };
  const cases = [
    [{ grade: 'CLEAN' }, 'board_rideout'],
    [{ grade: 'SKETCHY' }, 'board_rideout_sketchy'],
    [{ ...st }, 'board_rideout'],
    [{ ...st, tricks: [{ family: 'spin', side: 'left' }] }, 'board_rideout_a'],
    [{ ...st, tricks: [{ family: 'flip' }] }, 'board_rideout_b'],
    [{ ...st, airTime: 2.4 }, 'board_rideout_b'],
  ];
  for (const [land, want] of cases) {
    const r = landing({ land });
    assert.ok(r.clips.has(want), `${JSON.stringify(land)}: ${want} in ${[...r.clips]}`);
    for (const c of ['board_rideout', 'board_rideout_a', 'board_rideout_b', 'board_rideout_c', 'board_rideout_sketchy']) if (c !== want) assert.ok(!r.clips.has(c), `${want}: not ${c}`);
  }
  // the third STOMP in a row claims it
  const a = createRiderAnim();
  const seen = new Set();
  for (let i = 0; i < 3; i++) {
    a.event({ type: 'takeoff', kind: 'pop', air: 1.2 });
    for (let t = 0; t < 1.2; t += DT) a.update(DT, S({ mode: 'AIR', airLeft: 1.2 - t }));
    a.event({ type: 'land', grade: 'PERFECT', stomp: 'STOMPED', airTime: 1.2, drop: 1, tricks: [] });
    for (let t = 0; t < 1.6; t += DT) { a.update(DT, S()); if (i === 2) for (const c of a.clips()) seen.add(c); }
  }
  assert.ok(seen.has('board_rideout_c'), `third STOMP: ${[...seen]}`);
  // a late STOMP (after the land event) still gets the flourish
  const late = landing({ land: { grade: 'PERFECT', tricks: [{ family: 'flip' }] }, at: (an, t) => { if (Math.abs(t - 0.1) < DT / 2) an.event({ type: 'stomp', late: true, kind: 'STOMPED' }); } });
  assert.ok(late.clips.has('board_rideout_b'), `late STOMP: ${[...late.clips]}`);
});

test('the ride-out carves out to one side under the stand-up, the side the rider steered or spun', () => {
  const side = (land, ride = {}) => {
    const r = landing({ land, ride });
    const mid = r.out.filter((o) => o.t > 0.8 && o.t < 1.3);
    const toe = mid.filter((o) => o.clips.includes('board_carve_toe')).length, heel = mid.filter((o) => o.clips.includes('board_carve_heel')).length;
    return Math.sign(toe - heel);
  };
  assert.equal(side({ tricks: [{ family: 'spin', side: 'right' }] }), 1);
  assert.equal(side({ tricks: [{ family: 'spin', side: 'left' }] }), -1);
  assert.equal(side({}, { steer: -0.1 }), -1);
  // and none after a short hop
  const hop = landing({ air: 0.5 });
  assert.ok(hop.out.filter((o) => o.t > 0.8).every((o) => !o.clips.includes('board_carve_toe') && !o.clips.includes('board_carve_heel')));
});

test('a pop or a press during the low ride ends it at once', () => {
  const r = landing({ at: (an, t) => { if (Math.abs(t - 0.3) < DT / 2) an.event({ type: 'takeoff', kind: 'pop', air: 0.6 }); } });
  assert.ok(![...r.clips].some((c) => c.startsWith('board_rideout')), 'no stand-up after a pop');
  const a = createRiderAnim();
  a.event({ type: 'takeoff', kind: 'pop', air: 1.2 });
  for (let t = 0; t < 1.2; t += DT) a.update(DT, S({ mode: 'AIR', airLeft: 1.2 - t }));
  a.event({ type: 'land', grade: 'CLEAN', airTime: 1.2, drop: 1, tricks: [] });
  for (let t = 0; t < 0.2; t += DT) a.update(DT, S());
  for (let t = 0; t < 0.5; t += DT) a.update(DT, S({ press: true, pressEnd: 'tail' }));
  assert.ok(a.clips().includes('board_press_tail') && !a.clips().includes('board_land_low'), `${a.clips()}`);
});

test('presses tip the board 14 deg onto the pressed end, its tip on the snow; switch presses the other end', () => {
  const tips = (st) => {
    const a = createRiderAnim();
    for (let t = 0; t < 1.2; t += DT) a.update(DT, S(st));
    const n = [0, 0, 0], tl = [0, 0, 0], q = [0, 0, 0, 1];
    mountWorld(a.pose, 'noseTip', n, q); mountWorld(a.pose, 'tailTip', tl, q);
    assert.ok(feetOn(a) < 0.01, `feet on ${JSON.stringify(st)}`);
    return { nose: n[1], tail: tl[1], clips: a.clips() };
  };
  const flat = tips({});
  const tail = tips({ press: true, pressEnd: 'tail' }), nose = tips({ press: true, pressEnd: 'nose' });
  const swNose = tips({ press: true, pressEnd: 'nose', switch: true });
  assert.ok(tail.nose - tail.tail > 0.25 && Math.abs(tail.tail - flat.tail) < 0.03, `tail press: nose ${tail.nose.toFixed(2)} tail ${tail.tail.toFixed(2)}`);
  assert.ok(nose.tail - nose.nose > 0.25 && Math.abs(nose.nose - flat.nose) < 0.03, `nose press: nose ${nose.nose.toFixed(2)} tail ${nose.tail.toFixed(2)}`);
  assert.ok(swNose.nose - swNose.tail > 0.25, 'switch: the leading end is the board\'s tail');
  // a butter spin keeps the butter
  assert.ok(tips({ press: true, pressEnd: null }).clips.includes('board_butter'));
});

test('pipe P4: the push-off, the lip stall on either end and the handplant (C8, C9), feet on the bindings', () => {
  const a = createRiderAnim();
  a.event({ type: 'takeoff', kind: 'push', air: 0.9 });
  a.update(DT, S({ mode: 'AIR', airLeft: 0.9 }));
  assert.ok(a.clips().includes('board_push_off') && !a.clips().includes('board_ollie'));
  for (const [lip, want] of [[{ kind: 'stall', end: 'tail', side: 1 }, 'board_lip_stall'], [{ kind: 'stall', end: 'nose', side: 1 }, 'board_lip_stall_nose'], [{ kind: 'plant', end: 'tail', side: -1 }, 'board_handplant']]) {
    const b = createRiderAnim();
    for (let t = 0; t < 1; t += DT) b.update(DT, S({ mode: 'GRIND', lip }));
    assert.ok(b.clips().includes(want), `${want}: ${b.clips()}`);
    assert.ok(feetOn(b) < 0.01, `${want}: feet ${feetOn(b)}`);
    assert.ok(b.pose.q.every(Number.isFinite) && b.pose.t.every(Number.isFinite));
  }
  // the handplant turns the figure over the lip, toward the wall's side, and back once let go
  const tp = createTrickPose();
  const base = { yaw: 0, pitch: 0, active: null, sign: 0, target: 0, progress: 0, hold: false, airLeft: 0, mode: 'GRIND', switch: false, snap: null };
  let o;
  for (let t = 0; t < 0.6; t += DT) o = tp.update(DT, { ...base, lip: { kind: 'plant', side: -1 } });
  assert.ok(o.plant > 140 && o.plant <= 150.5, `planted ${o.plant.toFixed(1)} deg`);
  const up = qrot(o.q, [0, 1, 0], [0, 0, 0]);
  assert.ok(up[1] < -0.8 && up[0] > 0.3, `upside down, toward the side: ${up.map((v) => v.toFixed(2))}`);
  let maxStep = 0, prev = o.plant;
  for (let t = 0; t < 1.5; t += DT) { o = tp.update(DT, base); maxStep = Math.max(maxStep, Math.abs(o.plant - prev)); prev = o.plant; }
  assert.ok(o.plant < 0.5, `back over ${o.plant}`);
  assert.ok(maxStep < 4, `no jump on the way back (${maxStep.toFixed(2)} deg a frame at 120 fps)`);
  // a stall does not turn it
  const tp2 = createTrickPose();
  for (let t = 0; t < 0.6; t += DT) o = tp2.update(DT, { ...base, lip: { kind: 'stall', side: 1 } });
  assert.equal(o.plant, 0);
});

test('LF2 keys to LF1\'s timings: the reach is LANDFX.REACH, the STOMP stands up over LANDFX.RIDEOUT', () => {
  assert.equal(ANIM.RIDEOUT.STOMPED, LANDFX.RIDEOUT);
  const a = createRiderAnim();
  a.event({ type: 'takeoff', kind: 'pop', air: 1.5 });
  let first = null;
  for (let t = 0; t < 1.5; t += DT) { a.update(DT, S({ mode: 'AIR', airLeft: 1.5 - t })); if (first === null && a.clips().includes('board_land_reach')) first = 1.5 - t; }
  assert.ok(first !== null && first <= LANDFX.REACH + DT && first > LANDFX.REACH - 0.1, `reach from ${first} s before touchdown`);
});
