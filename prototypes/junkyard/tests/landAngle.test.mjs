// Feel pass L1 (fun-research/FEEL_PASS_PLAN.md 2.4, L1): a landing is CLEAN up to 45 degrees off straight and costs no
// speed; only a SKETCHY one (over 45) loses speed (AIR.SLOPPY_COST x e) and drops the chain a step; PERFECT (a finished
// trick, under 7 degrees) gains AIR.PERFECT_SPEED. Method of feel-pass-tools/offangle.mjs: kicker BFB3 from a straight
// approach, the board's rotation error put on by hand 0.3 s (sim) before the touchdown, as tests/jank.mjs does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { groundAt } from '../src/park/terrain.js';
import { KICKERS } from '../src/park/layout.js';
import { AIR } from '../src/config.js';

const DEG = Math.PI / 180, DT = 1 / 120;
const K = KICKERS.find((q) => q.id === 'BFB3');

/** Off BFB3 with the board `off` degrees off straight at the touchdown; `flick` throws a trick at the lip. */
function landAt(off, { flick = null } = {}) {
  const r = (K.rot || 0) * DEG, sx = Math.sin(r), sz = Math.cos(r), x = K.c[0] - sx * (K.L + 30), z = K.c[1] - sz * (K.L + 30);
  const rd = createRider({ spawn: { x, z, y: groundAt(x, z), heading: r } });
  let t = 0, took = false, done = false, flicked = false, land = null, hs = 0, takeIn = 0;
  while (t < 20 && !land) {
    const inp = { steer: 0 };
    if (took && flick && !flicked) { inp.flick = flick; flicked = true; }
    const left = took && rd.landing ? rd.landing.time - rd.airTime : 9;
    if (took && !done && left <= 0.3) { rd.tricks.state.yaw += off * DEG; done = true; }
    if (rd.mode === 'AIR') hs = Math.hypot(rd.vx, rd.vz);
    rd.step(DT, inp); t += DT;
    for (const e of rd.events) {
      if (e.type === 'takeoff' && e.from === K.id) { took = true; takeIn = rd.takeIn; }
      if (e.type === 'land' && took) land = e;
    }
    rd.events.length = 0;
  }
  assert.ok(land, `landed off BFB3 at ${off} deg`);
  return { grade: land.grade, kept: land.speed / hs, speed: land.speed, takeIn, chainDrop: land.grade === 'SKETCHY' };
}

test('L1 the CLEAN band is 45 degrees (AIR.CLEAN_E 0.5 of a quarter turn)', () => {
  assert.equal(AIR.CLEAN_E, 0.5);
});

test('L1 up to 44 degrees off: CLEAN, no speed lost (at or above the air speed and the take-off speed)', () => {
  for (const off of [0, 10, 20, 30, 40, 44]) {
    const o = landAt(off);
    assert.equal(o.grade, 'CLEAN', `${off} deg`);
    assert.ok(o.kept >= 1 - 1e-9, `${off} deg: kept ${o.kept.toFixed(3)} of the air speed`);
    assert.ok(o.speed >= o.takeIn - 1e-9, `${off} deg: ${o.speed.toFixed(2)} vs take-off ${o.takeIn.toFixed(2)} m/s`);
  }
});

test('L1 over 45 degrees: SKETCHY, under 0.9 of the air speed kept', () => {
  for (const off of [46, 60, 90]) {
    const o = landAt(off);
    assert.equal(o.grade, 'SKETCHY', `${off} deg`);
    assert.ok(o.kept < 0.9, `${off} deg: kept ${o.kept.toFixed(3)}`);
  }
});

test('L1 a finished trick landed 5 degrees off: PERFECT, x PERFECT_SPEED', () => {
  const o = landAt(5, { flick: 'left' });
  assert.equal(o.grade, 'PERFECT');
  assert.ok(o.kept >= AIR.PERFECT_SPEED - 1e-6, `kept ${o.kept.toFixed(3)}`);
  assert.ok(o.speed >= o.takeIn * AIR.PERFECT_SPEED - 1e-6, `${o.speed.toFixed(2)} vs take-off ${o.takeIn.toFixed(2)} x ${AIR.PERFECT_SPEED}`);
});
