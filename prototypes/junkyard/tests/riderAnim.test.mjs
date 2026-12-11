// Step 8: the rider animator. Feet stay on the bindings in every frame of a 60 s run with tricks, grabs and
// rails; the clip table covers the whole pack; every frame's pose is finite.
import test from 'node:test';
import { FLOWLAYER } from '../src/config.js';
import assert from 'node:assert/strict';
import { createRider, MODE, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { LAP, gardenRider } from './garden.mjs';
import { createRiderAnim, riderState, USED_CLIPS, UNUSED_CLIPS, LF2_CLIP_DEFS } from '../src/render/riderAnim.js';
import { boardPack } from '../src/render/animPack.js';
import { CLIP_DEFS } from '../src/render/riderAnimClips.js';
import { ankleWorld, mountWorld, qmul, qaxis, qrot, riderWorld } from '../src/vendor/apex/ik.js';
import { ANKLE_HEIGHT } from '../src/vendor/apex/vehicleRigs.js';

const DT = 1 / 120;
const TOES = qaxis(0, 1, 0, -Math.PI / 2, [0, 0, 0, 1]);

/** Where the ankle should be: above the binding, in the boot's frame (the IK's own target, computed here again). */
function ankleTarget(pose, mount) {
  const p = [0, 0, 0], q = [0, 0, 0, 1], d = [0, 0, 0];
  mountWorld(pose, mount, p, q);
  qmul(q, TOES, q);
  qrot(q, [0, ANKLE_HEIGHT, 0.035], d);
  return [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
}

test('the clip table names every clip in the pack once', () => {
  const all = [...new Set([...boardPack().clips.keys(), ...Object.keys(CLIP_DEFS), ...Object.keys(LF2_CLIP_DEFS)])].sort();
  // the pack's 40, the video's wall ride and landing spot, four rail slides (trick depth stage 1), and air plan LF2's
  // 13 (reach, low ride, five stand-ups, two presses, the push-off, two lip stalls and the handplant), and the
  // animation plan's coil (A1), and the collisions plan's knockback (stage C8)
  assert.equal(all.length, 46 + 13 + 1 + 1);
  assert.deepEqual([...new Set([...USED_CLIPS, ...UNUSED_CLIPS])].sort(), all);
});

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const DIRS = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
const GRABS = ['indy', 'method', 'tail', 'mute', 'stalefish'];

for (const [label, line, random] of [['the showcase on the right line', 'right', false], ['random flicks, holds, presses and slashes on the left line', 'left', true]]) test(`60 s of ${label}: feet on the bindings in every frame`, () => {
  const r = gardenRider(); // park v2: today's park is the Scrap Garden
  const ap = createAutopilot({ line: LAP[line], railPops: true, tricks: !random });
  const rnd = mulberry32(8);
  let holdLeft = 0, grabName = 'indy';
  const anim = createRiderAnim();
  let seen = 0, worst = 0, worstAt = null, frames = 0, grabFrames = 0, handWorst = 0, swapFrames = 0;
  const played = new Set();
  const modes = new Set();
  for (let t = 0; t < 60; t += DT) {
    const inp = ap.input(r);
    if (random) {
      if (r.mode === MODE.AIR && rnd() < 0.03) inp.flick = DIRS[Math.floor(rnd() * 8)];
      if (r.mode === MODE.GRIND && r.grind.kind === 'rail' && rnd() < 0.01) inp.flick = ['left', 'right', 'up-left', 'down-right'][Math.floor(rnd() * 4)];
      if (holdLeft <= 0 && rnd() < 0.02) { holdLeft = rnd() * 1.4; grabName = GRABS[Math.floor(rnd() * 5)]; }
      holdLeft -= DT;
      inp.hold = holdLeft > 0; inp.grab = grabName;
      inp.press = r.mode === MODE.RIDE && inp.hold;
      if (r.mode === MODE.RIDE && rnd() < 0.002) inp.slash = true;
    }
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) anim.event(r.events[seen]);
    anim.update(DT, riderState(r, { zone: !!popZoneAt(r.x, r.z) }));
    const pose = anim.pose;
    assert.ok(pose.q.every(Number.isFinite) && pose.t.every(Number.isFinite), `finite at ${t.toFixed(2)}`);
    for (const c of anim.clips()) played.add(c);
    modes.add(r.mode);
    const mir = anim.mirrored;
    // (FABLE-RIDE-LEAN-AND-FLOW-PLAN P4: while a mirrored rail stance takes over or lets go, the legs swing between
    // the bindings for ANIM.SWAP_T on purpose, as J14 allows; every other frame they are on them)
    if (anim.swapping) swapFrames++;
    else for (const [side, mount] of [[mir ? 'R' : 'L', 'bindFront'], [mir ? 'L' : 'R', 'bindBack']]) {
      const a = ankleWorld(pose, side), b = ankleTarget(pose, mount);
      const e = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (e > worst) { worst = e; worstAt = `${t.toFixed(2)} ${r.mode} ${side} ${anim.clips().join(',')}`; }
    }
    if (r.mode === MODE.AIR && r.tricks.view().grabBlend > 0.99) grabFrames++;
    frames++;
  }
  console.log(`  ${label}: ${frames} frames, worst ankle error ${(worst * 1000).toFixed(2)} mm (${worstAt}); grab frames ${grabFrames}; swap frames ${swapFrames}; clips: ${[...played].sort().join(' ')}`);
  assert.ok(worst < 0.01, `ankle off the binding by ${(worst * 100).toFixed(2)} cm at ${worstAt}`);
  assert.deepEqual([...modes].sort(), ['AIR', 'GRIND', 'RIDE']);
  assert.ok(grabFrames > 30, 'some grabs held');
  for (const c of ['board_ride', 'board_ollie', 'board_air', 'board_rail_enter', 'board_land_soft']) assert.ok(played.has(c), c);
  if (random) for (const c of ['board_flip_tuck', 'board_hockey_stop', 'board_butter']) assert.ok(played.has(c), c);
});

// trick depth stage 1: every stance of the rail pad has its own pose (the four slides on one end used to show the 50-50)
test('the rail stances: own clip, feet on the bindings, the slides on one end sit that end on the rail', () => {
  const T0 = { yaw: 0, pitch: 0, tilt: 0, shifty: 0, grab: null, grabBlend: 0, grabT: 0, active: null, sign: 0 };
  const END = { noseslide: 'noseTip', noseblunt: 'noseTip', tailslide: 'tailTip', bluntslide: 'tailTip' };
  const OTHER = { noseTip: 'tailTip', tailTip: 'noseTip' };
  for (const style of ['5050', 'boardslide', 'lipslide', 'nosepress', 'tailpress', 'noseslide', 'tailslide', 'noseblunt', 'bluntslide']) {
    const anim = createRiderAnim();
    for (let t = 0; t < 1.5; t += DT) anim.update(DT, { mode: 'GRIND', speed: 10, steer: 0, switch: false, grind: { kind: 'rail', style }, zone: false, press: false, airLeft: 0, paused: false, trick: { ...T0 } });
    const pose = anim.pose;
    assert.ok(pose.q.every(Number.isFinite) && pose.t.every(Number.isFinite), style);
    if (style !== '5050') assert.ok(!anim.clips().includes('board_rail_5050'), `${style} plays its own clip: ${anim.clips()}`);
    assert.equal(anim.mirrored, ['lipslide', 'noseblunt', 'bluntslide'].includes(style), `${style} mirrored`);
    const mir = anim.mirrored;
    for (const [side, mount] of [[mir ? 'R' : 'L', 'bindFront'], [mir ? 'L' : 'R', 'bindBack']]) {
      const a = ankleWorld(pose, side), b = ankleTarget(pose, mount);
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.01, `${style}: ${side} foot on ${mount}`);
    }
    const end = END[style];
    if (!end) continue;
    const p = [0, 0, 0], q = [0, 0, 0, 1], o = [0, 0, 0];
    mountWorld(pose, end, p, q); mountWorld(pose, OTHER[end], o, q);
    // that end reaches past the rail (the root's line, x 0) and is the low one; the other end is up off it
    assert.ok(Math.abs(p[0]) < Math.abs(o[0]) && Math.sign(p[0]) !== Math.sign(o[0]), `${style}: the ${end} crosses the rail (${p[0].toFixed(2)}, ${o[0].toFixed(2)})`);
    assert.ok(p[1] < o[1] - 0.15, `${style}: the ${end} is the low end (${p[1].toFixed(2)} against ${o[1].toFixed(2)})`);
  }
});

// control review, the animation stage: the wind-up on a kicker's run, the duck's crouch, the check
test('the take-off set: a carve winds the shoulders, the duck crouches, a check opens the arms', () => {
  const T0 = { yaw: 0, pitch: 0, tilt: 0, shifty: 0, grab: null, grabBlend: 0, grabT: 0, active: null, sign: 0 };
  const S = (o = {}) => ({ mode: 'RIDE', speed: 14, steer: 0, switch: false, grind: null, zone: false, press: false, airLeft: 0, paused: false, trick: { ...T0 }, set: null, duck: false, ...o });
  const run = (st, T = 1, ev = null) => { const a = createRiderAnim(); if (ev) a.event(ev); for (let t = 0; t < T; t += DT) a.update(DT, st); return a; };
  const chestYaw = (a) => { const p = [0, 0, 0], q = [0, 0, 0, 1], f = [0, 0, 0]; riderWorld(a.pose, 'chest', p, q); qrot(q, [0, 0, -1], f); return Math.atan2(-f[2], f[0]); };
  const hipsY = (a) => { const p = [0, 0, 0], q = [0, 0, 0, 1]; riderWorld(a.pose, 'hips', p, q); return p[1]; };
  const base = chestYaw(run(S()));
  const left = chestYaw(run(S({ set: { zone: true, lean: 0.5, charge: 0 } })));
  const right = chestYaw(run(S({ set: { zone: true, lean: -0.5, charge: 0 } })));
  const deg = (x) => (x * 180) / Math.PI;
  assert.ok(deg(left - base) > 18 && deg(left - base) < 30, `wind-up ${deg(left - base).toFixed(1)} deg`);
  assert.ok(Math.abs(deg(right - base) + deg(left - base)) < 3, 'the other carve winds the other way');
  // no wind-up out of the set zone, and none in the air
  assert.ok(Math.abs(deg(chestYaw(run(S({ set: { zone: false, lean: 0.5, charge: 0 } }))) - base)) < 1);
  // the duck (animation plan A1: the coil): down with the finger's pull, lower as it charges
  const h0 = hipsY(run(S())), h1 = hipsY(run(S({ duck: true, pull: 0.6, set: { zone: false, lean: 0, charge: 0 } }))), h2 = hipsY(run(S({ duck: true, pull: 1, set: { zone: false, lean: 0, charge: 1 } })));
  // (0.03: since the movement port the crouch is Shredders' own depth, 0.66 with no visibility gain; it was 0.61 x 1.5)
  assert.ok(h1 < h0 - 0.03 && h2 < h1 - 0.08, `duck ${h0.toFixed(3)} ${h1.toFixed(3)} ${h2.toFixed(3)}`);
  // the check opens the arms out to the sides, then they come back
  const hand = (a, s) => { const p = [0, 0, 0], q = [0, 0, 0, 1]; riderWorld(a.pose, `hand${s}`, p, q); return p; };
  const air = S({ mode: 'AIR', airLeft: 1 });
  const a0 = run(air, 0.15), a1 = run(air, 0.15, { type: 'trick-check' }), a2 = run(air, 0.8, { type: 'trick-check' });
  const span = (a) => { const l = hand(a, 'L'), r = hand(a, 'R'); return Math.hypot(l[0] - r[0], l[1] - r[1], l[2] - r[2]); };
  assert.ok(span(a1) > span(a0) + 0.1, `check arms ${span(a0).toFixed(2)} -> ${span(a1).toFixed(2)}`);
  assert.ok(Math.abs(span(a2) - span(run(air, 0.8))) < 0.02, 'and back');
});

// FABLE-RIDE-LEAN-AND-FLOW-PLAN 4.3: the carve posture. At steer +1 and -1 on 14 m/s, with the carve signal riderFrame
// gives it, the spine (hips to the shoulders, pose only) stays within 13 +/- 16 deg of upright (the old toeside key
// folded it 35.7 deg over the toes), the knees sit deeper than the ride pose's, and the feet stay on the bindings.
test('the carve posture: spine near upright, knees deeper than riding, feet on the bindings', async () => {
  const { createCarveLean } = await import('../src/render/carveLean.js');
  // (the old animator's posture on the old cap: the pose animator's 45 deg carve, POSEANIM.CARVE_ROLL, is not its)
  const { POSEANIM } = await import('../src/config.js');
  const keepRoll = POSEANIM.CARVE_ROLL; POSEANIM.CARVE_ROLL = null;
  const T0 = { yaw: 0, pitch: 0, tilt: 0, shifty: 0, grab: null, grabBlend: 0, grabT: 0, active: null, sign: 0 };
  const S = (steer) => ({ mode: 'RIDE', speed: 14, steer, switch: false, grind: null, zone: false, press: false, airLeft: 0, paused: false, trick: { ...T0 } });
  const P = (a, b) => { const p = [0, 0, 0]; riderWorld(a.pose, b, p, [0, 0, 0, 1]); return p; };
  const pose = (steer) => {
    const a = createRiderAnim(), cl = createCarveLean();
    for (let t = 0; t < 1.5; t += DT) { const s = S(steer); a.update(DT, { ...s, carve: cl.update(DT, s) }); }
    const h = P(a, 'hips'), l = P(a, 'armL'), r = P(a, 'armR');
    const sho = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2];
    return { a, spine: Math.atan2(sho[0] - h[0], sho[1] - h[1]) * 180 / Math.PI, hipsY: h[1] };
  };
  const ride = pose(0);
  for (const steer of [1, -1]) {
    const c = pose(steer);
    // (flow layer: with the layer owning the height the counter-lean is CARVE.ANGULATE 0.62 (FLOWLAYER.ANGULATE), so the spine
    // leans a little further back, 21 deg of the 13 (F4: taller at full lean); J17b holds the body's share of the roll)
    assert.ok(Math.abs(c.spine - 13) <= (FLOWLAYER.ON ? 21 : 16), `steer ${steer}: spine ${c.spine.toFixed(1)} deg`);
    if (FLOWLAYER.ON && FLOWLAYER.STAGE >= 4) {
      // (flow layer F4: low through light steering, taller at full lean: 4 to 9.5 cm under the ride at steer 1 (visibility pass: was 8, 8.2 at flow gain 1.5), lower at 0.25 than at 1)
      const light = pose(0.25 * steer);
      assert.ok(light.hipsY < c.hipsY, `steer ${steer}: light ${light.hipsY.toFixed(3)} lower than full ${c.hipsY.toFixed(3)}`);
      const under = ride.hipsY - c.hipsY;
      assert.ok(under > 0.03 && under < 0.095, `steer ${steer}: ${(under * 100).toFixed(1)} cm under the ride`);
    } else assert.ok(c.hipsY < ride.hipsY - 0.03, `steer ${steer}: hips ${c.hipsY.toFixed(3)} under the ride's ${ride.hipsY.toFixed(3)}`);
    for (const [side, mount] of [['L', 'bindFront'], ['R', 'bindBack']]) {
      const k = ankleWorld(c.a.pose, side), p = [0, 0, 0], q = [0, 0, 0, 1], d = [0, 0, 0];
      mountWorld(c.a.pose, mount, p, q); qmul(q, qaxis(0, 1, 0, -Math.PI / 2, [0, 0, 0, 1]), q); qrot(q, [0, ANKLE_HEIGHT, 0.035], d);
      assert.ok(Math.hypot(k[0] - p[0] - d[0], k[1] - p[1] - d[1], k[2] - p[2] - d[2]) < 0.01, `steer ${steer}: ${side} on its binding`);
    }
  }
  POSEANIM.CARVE_ROLL = keepRoll;
});
