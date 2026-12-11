// Shredders parity: the numbers each move is checked against, all from the extracted game data (H:\ShreddersExtract,
// animation/raw/so/8099_TakeoffSettings.json and poseanim/8059_JumpPoseData.json), and a runner for one air.
// Shredders turns the rider as a rigid body: rate = take-off momentum / the pose's moment of inertia, per body axis
// (PhysicsCharacter.SetAngularVelocityFromMomentum). Momentum in deg/s units; MOI x flip, y spin, z roll.
import { createTricks } from '../../src/sim/tricks.js';
import { createTrickPose } from '../../src/render/trickPose.js';
import { simTime, realTime } from '../../src/config.js';

export const MOMENTUM = { // TakeoffSettings
  spin: [1100, 1500], // SpinSpeed 1100, RightFlick_SpinSpeed 1300, StickSpinSpeed 1500
  flip: [1300, 1500], // LeftFlick_FlipSpeed 1300, BothFlick FlipSpeed 1500
  roll: [1100, 1500], // ShiftRollSpeed 1100, BothFlick RollSpeed 1500
};
export const MOI = { // JumpPoseData: StartJump, FlipInput (the tuck), AutoLandStraight
  start: { x: 8.17, y: 3.72, z: 9.22 }, tuck: { x: 5.10, y: 4.10, z: 5.10 }, land: { x: 12.72, y: 4.11, z: 11.93 },
};
export const MAX_RESTORE_ANGLE = 25; // JumpSettings: what the landing pull fixes (deg)
export const LAND_PREP = 0.5; // JumpSettings MinMaxTimeToLand.x (s)

/** The tucked turn-rate band (real deg/s) of a move, from the momentum range over the tuck's MOI. */
export function band(kind) {
  const t = MOI.tuck;
  if (kind === 'spin') return [MOMENTUM.spin[0] / t.y, MOMENTUM.spin[1] / t.y];
  if (kind === 'flip') return [MOMENTUM.flip[0] / t.x, MOMENTUM.flip[1] / t.x];
  if (kind === 'roll') return [MOMENTUM.roll[0] / t.z, MOMENTUM.roll[1] / t.z];
  // a cork: a spin and a flip at once, the rate is the size of both
  const s = band('spin'), f = band('flip');
  return [Math.hypot(s[0], f[0]), Math.hypot(s[1], f[1])];
}

const DT = 1 / 120;
/** One air of Treal real seconds with flicks [{ dir, at }]: the shown figure's turn rate (real deg/s) frame by frame. */
export function fly(Treal, script) {
  const r = { time: 0, airTime: 0, switch: false }, ev = [];
  const tr = createTricks(r, (e) => ev.push(e)), tp = createTrickPose();
  const T = simTime(Treal); tr.takeoff(null); tr.setAir(T);
  const todo = script.map((s) => ({ ...s }));
  let prev = null; const rows = [];
  while (r.airTime < T - 1e-9) {
    const left = T - r.airTime;
    for (const s of todo) if (!s.fired && r.airTime >= simTime(s.at) - 1e-9) { s.fired = true; tr.flick(s.dir, left, {}); }
    tr.step(DT, { hold: false, left }); r.time += DT; r.airTime += DT;
    const v = tr.view();
    const o = tp.update(DT, { ...v, hold: false, airLeft: T - r.airTime, mode: 'AIR', switch: false });
    const q = [...o.q];
    if (prev) {
      const d = Math.min(1, Math.abs(q[0] * prev[0] + q[1] * prev[1] + q[2] * prev[2] + q[3] * prev[3]));
      rows.push({ t: realTime(r.airTime), left: realTime(T - r.airTime), rate: (2 * Math.acos(d) * 180 / Math.PI) / realTime(DT) });
    }
    prev = q;
  }
  const land = tr.land();
  return { rows, land, names: land.tricks.map((t) => t.name) };
}

/** The turning frames (over 30 deg/s), their median rate, and the rate over the first 0.15 s of the turn against the median. */
export function pace(rows) {
  const A = rows.filter((r) => r.rate > 30);
  if (!A.length) return { med: 0, early: 0, dur: 0 };
  const s = A.map((r) => r.rate).sort((a, b) => a - b), med = s[Math.floor(s.length / 2)];
  const t0 = A[0].t, E = A.filter((r) => r.t - t0 <= 0.15);
  const early = E.reduce((a, r) => a + r.rate, 0) / E.length / med;
  return { med, early, dur: A.at(-1).t - t0, end: A.at(-1).left };
}
