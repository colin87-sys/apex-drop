// The trick director: you choose the direction, it sizes the trick to the air you have, so every trick finishes
// before the landing or is absorbed by the landing snap (docs-plan/PLAN.md, "Tricks, lines and scoring").
// Pure: no three.js, no DOM. One director per rider; the rider calls it from AIR and on landing.
//
// The rotation it keeps (yaw for spins, pitch for flips, tilt for corks and rodeos, grab blend, shifty) is what
// the rider view turns the whole body by; the clips supply the body pose only.
import { TRICK, SCORE, CHAIN } from '../config.js';

const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const GRAB_NAMES = { indy: 'INDY', method: 'METHOD', tail: 'TAIL GRAB', mute: 'MUTE', stalefish: 'STALEFISH' };

export function createTricks(r, emit) {
  const st = {
    active: null, // the trick turning now
    list: [], // tricks started this air
    yaw: 0, pitch: 0, tilt: 0, // body rotation from tricks (radians)
    shifty: 0, shiftyT: -1,
    grab: null, grabBlend: 0, grabT: 0, grabHeld: false, grabFixed: 0,
    completedAt: null,
    snap: null, // after landing: { yaw, pitch, tilt, t } residuals blending to zero over AIR.LAND_SNAP
    switchAtTakeoff: false,
    flickHold: false, // the hold that follows a flick goes bigger
    chain: 0, // fun pass 1d: chain steps (kept across airs), and the flick tricks started this air
    airChain: 0,
  };
  const chainMul = () => 1 + CHAIN.STEP * st.chain;

  const sw = () => (st.switchAtTakeoff ? 'SW ' : '');
  const sideName = (sign) => (sign < 0 ? 'FS' : 'BS'); // regular: a flick left is frontside

  function begin(t) {
    // fun pass 1d: a trick scores at the chain's multiplier when it starts; a flick trick then raises the chain
    t.mult = chainMul();
    if (t.kind !== 'shifty') { st.chain = Math.min(CHAIN.MAX_STEPS, st.chain + 1); st.airChain++; emit({ type: 'chain', steps: st.chain, mult: chainMul() }); }
    st.active = t;
    st.list.push(t);
    emit({ type: 'trick-start', kind: t.kind, dir: t.flick, name: nameOf(t), left: t.leftAtStart });
  }

  function nameOf(t) {
    if (t.kind === 'shifty') return 'SHIFTY';
    const halves = t.kind === 'flip' ? 0 : Math.max(1, Math.round(t.target / PI));
    if (t.kind === 'spin') return `${sw()}${sideName(t.sign)} ${halves * 180}`;
    if (t.kind === 'cork') return `${sw()}${sideName(t.sign)} CORK ${halves * 180}`;
    if (t.kind === 'rodeo') return `${sw()}RODEO ${halves * 180}`;
    const n = Math.max(1, Math.round(t.target / (2 * PI)));
    const base = t.sign < 0 ? 'BACKFLIP' : 'FRONTFLIP';
    return `${sw()}${n === 2 ? 'DOUBLE ' : n >= 3 ? 'TRIPLE ' : ''}${base}`;
  }

  function shifty(left, flick = null) {
    // quick enough to finish before the landing when it can (never under 0.08 s)
    const dur = clamp(left - 0.02, 0.08, TRICK.SHIFTY_TIME);
    const t = { kind: 'shifty', flick, target: 0, progress: 0, rate: 0, done: false, dur, t: 0, leftAtStart: left };
    st.shiftyT = 0;
    begin(t);
    return t;
  }

  /** A spin of n half turns ending SPIN_END_EARLY before the landing, at 360..640 degrees a second. */
  function spin(sign, T, kind = 'spin', minHalves = 1, flick = null) {
    const n = clamp(Math.floor(T / TRICK.HALF_TURN_TIME), minHalves, TRICK.SPIN_FLICK_MAX_HALVES);
    const dur = Math.max(0.05, T + TRICK.SAFETY - TRICK.SPIN_END_EARLY);
    const rate = clamp((n * PI) / dur, TRICK.SPIN_RATE_MIN, TRICK.SPIN_RATE_MAX);
    return begin({ kind, sign, flick, target: n * PI, progress: 0, rate, done: false, leftAtStart: T });
  }

  function flip(sign, T, flick) {
    const dur = clamp(T + TRICK.SAFETY - TRICK.SPIN_END_EARLY, TRICK.FLIP_MIN, TRICK.FLIP_MAX);
    return begin({ kind: 'flip', sign, flick, target: 2 * PI, progress: 0, rate: (2 * PI) / dur, done: false, leftAtStart: T });
  }

  /** How much rotation the active trick still needs to reach its target. */
  const remaining = (t) => Math.max(0, t.target - t.progress);

  /** Go bigger: add a half turn (spins, corks) or a flip if it still fits; true when it did. */
  function extend(t, left, anyTime) {
    if (!t || t.done || t.kind === 'shifty') return false;
    const rem = remaining(t);
    if (!anyTime && rem > TRICK.SPIN_ADD_WITHIN) return false;
    const until = left - TRICK.SPIN_END_EARLY;
    if (until <= 0) return false;
    if (t.kind === 'flip') {
      if (t.target >= 3 * 2 * PI) return false;
      if (until < rem / t.rate + TRICK.FLIP_MIN) return false;
      t.target += 2 * PI;
      t.rate = Math.max(t.rate, (rem + 2 * PI) / until);
      t.rate = Math.min(t.rate, (2 * PI) / TRICK.FLIP_MIN);
    } else {
      if (t.target >= TRICK.SPIN_MAX_HALVES * PI) return false;
      const need = (rem + PI) / until;
      if (need > TRICK.SPIN_RATE_HOLD_MAX) return false;
      t.target += PI;
      t.rate = Math.max(t.rate, need);
    }
    emit({ type: 'trick-extend', kind: t.kind, name: nameOf(t) });
    return true;
  }

  const api = {
    state: st,
    /** Called at takeoff. */
    takeoff() {
      st.active = null; st.list = []; st.completedAt = null; st.flickHold = false; st.airChain = 0;
      st.yaw = st.pitch = st.tilt = 0; st.snap = null;
      st.switchAtTakeoff = !!r.switch;
    },
    /** A flick in the air (or popping off a rail with one): start a trick sized to the air left. */
    flick(dir, left) {
      const T = left - TRICK.SAFETY;
      const a = st.active;
      st.flickHold = true; // a hold that follows this flick goes bigger
      if (a && !a.done) {
        // already turning: go bigger if it fits, otherwise a flourish (still something you can see). Fun pass 1d:
        // going bigger with a flick links it into the chain too (a step up, the whole trick at the new multiplier)
        if (!extend(a, left, true)) { st.shiftyT = 0; emit({ type: 'trick-flourish', kind: a.kind }); }
        else if (st.airChain < CHAIN.PER_AIR) {
          st.chain = Math.min(CHAIN.MAX_STEPS, st.chain + 1); st.airChain++; a.mult = chainMul();
          emit({ type: 'chain', steps: st.chain, mult: chainMul() });
        }
        return;
      }
      if (a && a.done && T < TRICK.SECOND_TRICK_MIN - TRICK.SAFETY) { shifty(left, dir); return; }
      // the chain allows CHAIN.PER_AIR flick tricks an air; another flick is a flourish
      if (st.airChain >= CHAIN.PER_AIR) { st.shiftyT = 0; emit({ type: 'trick-flourish', kind: 'chain' }); return; }
      if (T < TRICK.SHIFTY_BELOW) { shifty(left, dir); return; }
      const side = dir.includes('left') ? -1 : dir.includes('right') ? 1 : 0;
      if (dir === 'left' || dir === 'right') spin(side, T, 'spin', 1, dir);
      else if (dir === 'up' || dir === 'down') {
        const sign = dir === 'up' ? -1 : 1;
        if (T < TRICK.FLIP_MIN) spin(sign < 0 ? -1 : 1, T, 'spin', 1, dir); // too short for a flip: a 180
        else flip(sign, T, dir);
      } else {
        // diagonals: up = back cork, down = rodeo; too short for a cork, a plain spin
        if (T < TRICK.CORK_MIN_AIR) spin(side, T, 'spin', 1, dir);
        else spin(side, T, dir.startsWith('up') ? 'cork' : 'rodeo', 2, dir);
      }
    },
    /** A tap in the air: a shifty, or a flourish while a trick is turning. */
    tap(left) {
      const a = st.active;
      if (a && !a.done) { st.shiftyT = 0; emit({ type: 'trick-flourish', kind: a.kind }); return; }
      shifty(left);
    },
    /** Advance the air: rotation, holds, grabs and the auto level. */
    step(dt, { hold = false, grab = null, left = Infinity } = {}) {
      const a = st.active;
      if (!hold) st.flickHold = false;
      if (a && !a.done) {
        if (a.kind === 'shifty') {
          a.t += dt;
          if (a.t >= a.dur) { a.done = true; st.completedAt = r.time; emit({ type: 'trick-done', name: 'SHIFTY' }); }
        } else {
          if (hold && st.flickHold) {
            // holding after the flick: turn at the hold pace so more half turns (or flips) fit, adding them as they do
            a.rate = Math.max(a.rate, a.kind === 'flip' ? (2 * PI) / TRICK.HOLD_FLIP_TIME : TRICK.HOLD_SPIN_RATE);
            extend(a, left, false);
          }
          // the landing is coming early: turn faster to finish, up to the rescue rate
          const rem = remaining(a);
          const until = left - 0.02;
          if (until > 0 && rem / until > a.rate) a.rate = Math.min(TRICK.SPIN_RATE_RESCUE, rem / until);
          const d = Math.min(rem, a.rate * dt);
          a.progress += d;
          if (a.kind === 'flip') st.pitch += a.sign * d;
          else st.yaw += a.sign * d;
          if (a.kind === 'cork' || a.kind === 'rodeo') {
            st.tilt = (a.kind === 'cork' ? 1 : -1) * TRICK.CORK_TILT * Math.sin(PI * clamp(a.progress / a.target, 0, 1));
          }
          if (a.progress >= a.target - 1e-6) {
            a.done = true; st.tilt = 0; st.completedAt = r.time;
            emit({ type: 'trick-done', name: nameOf(a) });
          }
        }
      }
      // shifty twist (also the flourish): out and back over SHIFTY_TIME
      if (st.shiftyT >= 0) {
        st.shiftyT += dt;
        const sd = a && a.kind === 'shifty' ? a.dur : TRICK.SHIFTY_TIME;
        st.shifty = st.shiftyT < sd ? 0.75 * Math.sin(PI * st.shiftyT / sd) : 0;
        if (st.shiftyT >= sd) st.shiftyT = -1;
      }
      // grabs: blend in while held, out when released or AUTO_LEVEL before the landing
      const want = hold && left > TRICK.AUTO_LEVEL;
      if (want) {
        if (st.grabBlend < 0.5 || !st.grab) st.grab = grab || 'indy';
        st.grabBlend = Math.min(1, st.grabBlend + dt / TRICK.GRAB_BLEND);
        if (st.grabBlend > 0.5) { st.grabT += dt; st.grabHeld = true; }
      } else {
        st.grabBlend = Math.max(0, st.grabBlend - dt / TRICK.GRAB_BLEND);
        if (st.grabHeld && st.grabBlend < 0.5) api.closeGrab();
      }
    },
    closeGrab() {
      if (!st.grabHeld) return;
      const tweaked = st.grabT >= TRICK.TWEAK_AFTER;
      const g = { kind: 'grab', grab: st.grab, time: st.grabT, tweaked, done: true, mult: chainMul(), name: `${tweaked ? 'TWEAKED ' : ''}${GRAB_NAMES[st.grab] || 'INDY'}` };
      st.list.push(g);
      emit({ type: 'grab', name: g.name, time: g.time });
      st.grabHeld = false; st.grabT = 0;
    },
    /**
     * The landing (on snow, a box or a rail): snap to the nearest flat pose and report how unfinished the rotation
     * was (e: 0 finished .. 1 for 90 degrees or more off), how early the last trick ended, the switch flip, and
     * this air's tricks with their base points.
     */
    land() {
      api.closeGrab();
      const yawRes = st.yaw - Math.round(st.yaw / PI) * PI;
      const pitchRes = st.pitch - Math.round(st.pitch / (2 * PI)) * 2 * PI;
      const off = Math.max(Math.abs(yawRes), Math.abs(pitchRes), Math.abs(st.tilt));
      const e = clamp(off / (PI / 2), 0, 1);
      const halfTurns = Math.round(st.yaw / PI);
      const switched = Math.abs(halfTurns) % 2 === 1;
      const a = st.active;
      const unfinished = a && !a.done && a.kind !== 'shifty';
      const endedEarly = st.list.length === 0 ? 0 : unfinished ? 0 : st.completedAt === null ? 0 : r.time - st.completedAt;
      // this air's tricks, sized by what was turned (a snapped spin counts the half turns it reached)
      const tricks = [];
      for (const t of st.list) {
        const m = t.mult || 1;
        if (t.kind === 'shifty') { tricks.push({ name: 'SHIFTY', family: 'other', base: SCORE.SHIFTY, mult: m }); continue; }
        if (t.kind === 'grab') {
          tricks.push({ name: t.name, family: 'grab', base: (SCORE.GRAB + SCORE.GRAB_PER_S * t.time) * (t.tweaked ? SCORE.TWEAK_MUL : 1), mult: m, time: t.time });
          continue;
        }
        if (t.kind === 'flip') {
          const flips = Math.max(t.progress >= PI ? 1 : 0, Math.round(t.progress / (2 * PI)));
          if (!flips) { tricks.push({ name: 'SHIFTY', family: 'other', base: SCORE.SHIFTY, mult: m }); continue; }
          const tt = { ...t, target: flips * 2 * PI };
          tricks.push({ name: nameOf(tt), family: 'flip', base: SCORE.FLIP * flips, mult: m });
          continue;
        }
        const halves = Math.round(t.progress / PI);
        if (!halves) { tricks.push({ name: 'SHIFTY', family: 'other', base: SCORE.SHIFTY, mult: m }); continue; }
        const tt = { ...t, target: halves * PI };
        const corked = (t.kind === 'cork' || t.kind === 'rodeo') && halves >= 2;
        if (!corked) tt.kind = 'spin';
        tricks.push({ name: nameOf(tt), family: corked ? 'flip' : 'spin', base: SCORE.SPIN_HALF * halves + (corked ? SCORE.CORK_BONUS : 0), mult: m });
      }
      // grabs always fit; finished and absorbed count the rotations and shifties
      const turned = st.list.filter((t) => t.kind !== 'grab');
      const finished = turned.filter((t) => t.done).length;
      const absorbed = turned.length - finished;
      st.snap = { yaw: yawRes, pitch: pitchRes, tilt: st.tilt, t: 0 };
      st.active = null; st.list = []; st.yaw = st.pitch = st.tilt = 0; st.grabBlend = 0; st.grab = null;
      st.shiftyT = -1; st.shifty = 0;
      return { e, endedEarly, switched, tricks, finished, absorbed };
    },
    /** Fun pass 1d: the chain multiplier now, a rough landing's step down, and the reset when a line banks. */
    chainMul,
    dropChain() { if (st.chain > 0) { st.chain--; emit({ type: 'chain', steps: st.chain, mult: chainMul(), drop: true }); } },
    resetChain() { if (st.chain > 0) { st.chain = 0; emit({ type: 'chain', steps: 0, mult: 1, reset: true }); } },
    /** On the ground: the landing snap blends the leftover rotation to zero over LAND_SNAP. */
    ground(dt, snapTime) {
      if (!st.snap) return;
      st.snap.t += dt;
      if (st.snap.t >= snapTime) st.snap = null;
    },
    /** The rotation the view applies now (radians): { yaw, pitch, tilt, shifty, grab, grabBlend }. */
    view() {
      let { yaw, pitch, tilt } = st;
      if (st.snap) {
        const k = 1 - clamp(st.snap.t / 0.12, 0, 1);
        yaw = st.snap.yaw * k; pitch = st.snap.pitch * k; tilt = st.snap.tilt * k;
      }
      return { yaw, pitch, tilt, shifty: st.shifty, grab: st.grab, grabBlend: st.grabBlend, grabT: st.grabT, active: st.active ? st.active.kind : null, sign: st.active ? st.active.sign || 0 : 0 };
    },
  };
  return api;
}

