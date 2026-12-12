// The trick director: you choose the direction, it sizes the trick to the air you have, so every trick finishes
// before the landing or is absorbed by the landing snap (docs-plan/PLAN.md, "Tricks, lines and scoring").
// Controls fix: a flick trick takes at most a share of the air (TRICK.CHAIN_SHARE of the air at the take-off, 0.55
// to 1.2 s), so a second and third flick have room; a flick while a trick turns is buffered and starts the moment
// that trick ends. Going bigger is the hold's job.
// Pure: no three.js, no DOM. One director per rider; the rider calls it from AIR and on landing.
//
// Control review stage C0 (FABLE-CONTROL-SCHEME-REVIEW 4.2, 4.3): the rotation is set at the take-off. takeoff(set)
// takes the rider's set (C1); each trick reads a tier from it when it starts (LATE, POPPED, SET, WOUND: the tier
// caps the rotation, LATE also turns slower). A spin cannot be reversed in the air: the first spin fixes the yaw
// sign and the first flip the pitch sign; an opposite flick while that axis turns is a check (the trick ends on its
// next half turn), with nothing turning it is a shifty. A later flick the same way starts a tier lower. Touching
// something (touched()) frees both signs. With no set every take-off is SET.DEFAULT_TIER.
//
// The rotation it keeps (yaw for spins, pitch for flips, tilt for corks and rodeos, grab blend, shifty) is what
// the rider view turns the whole body by; the clips supply the body pose only.
import { TRICK, SCORE, CHAIN, SET, JIB, AIRFLOW, BAR, CONTROLS, SHRED_AIR, AIR, paceMul, grabLastOf, realTime } from '../config.js';
import { newShredAir, channelsOf } from './shred/index.js';
import { spinName, columnOf } from './jib.js';

const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** The axis a flick asks to turn: up and down the pitch (a flip), sideways and the diagonals the yaw. */
export const axisOf = (dir) => (dir === 'up' || dir === 'down' ? 'pitch' : 'yaw');
const GRAB_NAMES = { indy: 'INDY', method: 'METHOD', tail: 'TAIL GRAB', mute: 'MUTE', stalefish: 'STALEFISH',
  // trick depth A1 and control review C2: grabs by board geometry
  melon: 'MELON', nose: 'NOSE GRAB', crail: 'CRAIL', seatbelt: 'SEATBELT', roastbeef: 'ROAST BEEF', japan: 'JAPAN',
  // move variants slice 2: the two-hand grabs (AIRFLOW.TWO_HAND_INTO)
  double: 'DOUBLE HANDER', rocket: 'ROCKET AIR', bloody: 'BLOODY DRACULA',
  // (air moves rebuild) Shredders' chart names whose shapes we have not ported: they show the nearest shape (see SHRED_GRAB)
  weddle: 'WEDDLE', methoda: 'METHOD A' };
/** The grab's display name: a tweaked MELON is a METHOD and a tweaked MUTE a JAPAN (CONTROLS.TWEAK_INTO); other grabs held past TWEAK_AFTER are TWEAKED. */
export const grabLabel = (grab, tweaked = false, two = false, alias = null) => {
  if (alias) return `${tweaked ? 'TWEAKED ' : ''}${GRAB_NAMES[alias]}`;
  // (slice 2) with the second hand on it is the two-hand grab's name; a two-hand MUTE never becomes a JAPAN
  const both = two && AIRFLOW.TWO_HAND_INTO[grab];
  if (both) return `${tweaked ? 'TWEAKED ' : ''}${GRAB_NAMES[both]}`;
  const into = tweaked && CONTROLS.TWEAK_INTO[grab];
  return into ? GRAB_NAMES[into] : `${tweaked ? 'TWEAKED ' : ''}${GRAB_NAMES[grab] || 'INDY'}`;
};

// Control review C2: the screen is the board seen from behind. Top row the front hand, bottom the back hand; the
// toe edge is on the right riding forward (regular) and on the left riding switch (frozen at the take-off).
// In the toe-right frame: the place a second finger touched, and what a drag of GRAB_DIAG_PX or more from it picks.
const PLACE_GRAB = { 'top-toe': 'mute', 'top-heel': 'melon', 'bottom-toe': 'indy', 'bottom-heel': 'stalefish' };
const DRAG_GRAB = { up: 'nose', down: 'tail', 'up-toe': 'mute', 'up-heel': 'melon', 'down-toe': 'indy', 'down-heel': 'stalefish', toe: 'indy', heel: 'stalefish' };
/**
 * The grab for a hold: `dir` the drag (one of the eight screen directions, or null while still), `place` the second
 * finger's { row, col } (null for one thumb: a flick then hold, or a finger down through the take-off), `toeRight`
 * false riding switch. One thumb: still is INDY and the drag picks by the same geometry.
 */
export function grabOf(dir, place, toeRight = true) {
  const edge = (side) => ((side === 'right') === toeRight ? 'toe' : 'heel');
  const d = dir ? dir.replace(/left|right/, (s) => edge(s)) : null;
  const at = place ? `${place.row}-${edge(place.col)}` : null;
  if (!d) return at ? PLACE_GRAB[at] : 'indy';
  // the cross-body grabs: back hand to the nose on the toe side, front hand to the tail, back hand across to the toe
  if (at === 'bottom-toe' && d === 'up') return 'crail';
  if (at === 'top-heel' && d === 'down') return 'seatbelt';
  if (at === 'bottom-heel' && d === 'toe') return 'roastbeef';
  // sideways from a place keeps its row (top: MUTE or MELON)
  if (at && at.startsWith('top') && (d === 'toe' || d === 'heel')) return d === 'toe' ? 'mute' : 'melon';
  return DRAG_GRAB[d];
}

/**
 * Throw and Hold (PLAN-popular-tricks B6): the grab the left thumb's stick picks. 'tap' is INDY, 'press' STALEFISH, up the
 * nose and down the tail; right is the toe side (MUTE; MELON riding switch) and left the heel side (the other).
 */
export function stickGrab(stick, toeRight = true) {
  if (stick === 'tap') return 'indy';
  if (stick === 'press') return 'stalefish';
  if (stick === 'up') return 'nose';
  if (stick === 'down') return 'tail';
  // (move list check, 9 Dec: CONTROLS.STICK_DIAG_SECTOR) the diagonals. Up with the side grab beside it: the toe side's
  // MUTE pulled up the nose is a JAPAN, the heel side's MELON a METHOD. Down: the cross-body grabs, the back hand up the
  // toe edge (CRAIL) and the front hand across to the tail (SEATBELT). Mirrored riding switch, as the sides are
  if (stick.includes('-')) {
    const toe = stick.endsWith('right') === toeRight;
    if (stick.startsWith('up')) return toe ? 'japan' : 'method';
    return toe ? 'crail' : 'seatbelt';
  }
  return (stick === 'right') === toeRight ? 'mute' : 'melon';
}

/**
 * (air moves rebuild) Shredders' grab chart [code: TrickHandler's grab table], on the hold thumb [ours: a phone has no
 * buttons]. A swipe is RB (the back hand) with the right stick that way; a press then a drag is LB (the front hand).
 * Sides are the toe side and the heel side (mirrored riding switch, as their goofy mirror). Returns { grab, alias }:
 * grab our shape, alias the chart's name where we show a stand-in shape (Weddle: the Mute's, Method A: the Method's).
 */
export function shredStickGrab(stick, lb, toeRight = true) {
  const side = stick.includes('left') ? 'left' : stick.includes('right') ? 'right' : '';
  const edge = side ? ((side === 'right') === toeRight ? 'toe' : 'heel') : '';
  const v = stick.startsWith('up') ? 'up' : stick.startsWith('down') ? 'down' : '';
  const k = v && edge ? `${v}-${edge}` : v || edge;
  const RB = { toe: 'indy', heel: 'stalefish', up: 'tail', down: 'crail', 'up-heel': 'stalefish', 'down-heel': 'stalefish', 'up-toe': 'indy', 'down-toe': 'indy' };
  const LB = { up: 'seatbelt', down: 'nose', heel: 'melon', 'up-heel': 'melon', 'down-heel': 'japan', 'up-toe': 'methoda', toe: 'weddle', 'down-toe': 'method' };
  const g = (lb ? LB : RB)[k];
  if (!g) return null;
  if (g === 'weddle') return { grab: 'mute', alias: 'weddle', v };
  if (g === 'methoda') return { grab: 'method', alias: 'methoda', v };
  return { grab: g, alias: null, v };
}
/** [ours] the somersault (the left stick's roll flick) is read off a sideways hold-thumb swipe this long into the air (s) */
export const ROLL_WINDOW = 0.35;

/**
 * Air plan G1: the PEAKED window of an air of T s whose top is `top` s after the take-off: { top, w } with the top
 * clamped to AIRFLOW.TOP_MIN..TOP_MAX of the air and w = clamp(PEAK_BASE + PEAK_PER_S T, PEAK_MIN, PEAK_MAX) either side.
 */
export function peakWindow(T, top) {
  return { top: clamp(top, AIRFLOW.TOP_MIN * T, AIRFLOW.TOP_MAX * T), w: clamp(AIRFLOW.PEAK_BASE + AIRFLOW.PEAK_PER_S * T, AIRFLOW.PEAK_MIN, AIRFLOW.PEAK_MAX) };
}
/** Air plan G1: the time from the take-off in which a flick counts as thrown from the lip, for an air of T s. */
export const graceOf = (T) => (SET.GRACE_K ? clamp(SET.GRACE_K * T, SET.GRACE_MIN, SET.GRACE_MAX) : SET.GRACE);

/**
 * Flashier tricks (PLAN.md 2.5, owner decision 2): the left thumb's tap is an auto grab. Grabs are grouped by silhouette,
 * so consecutive airs look different at a glance; a tap takes the group the last air did not and a grab not used in the
 * last AUTO_GRAB.MEMORY airs. One-hand grabs only (the two-hand ones and the lawn dart stay manual: they score more).
 * Deterministic: a small LCG per run, so the bot rides and the tests repeat. `?autograb=0` (CONTROLS.AUTO_GRAB false): INDY.
 */
export const AUTO_GRAB = {
  // PLAN.md 2.5: the compact ball and the board out long (the vertical ones wait for new pose data and the feet's rig fix)
  GROUPS: [['indy', 'mute', 'nose', 'tail'], ['melon', 'stalefish', 'crail']],
  LONG_MIN_AIR: 0.8, // s: no board-out-long grab on a shorter air
  MEMORY: 3,
};
export function createAutoGrab(seed = 0x2545f491) {
  let s = seed >>> 0;
  const recent = [];
  let lastGroup = -1;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  return {
    /** The grab for this air's tap (once an air): the other silhouette group than the last air's, none of the last MEMORY grabs. */
    pick(air = Infinity) {
      const G = AUTO_GRAB.GROUPS;
      const gi = air < AUTO_GRAB.LONG_MIN_AIR ? 0 : lastGroup === 0 ? 1 : lastGroup === 1 ? 0 : Math.floor(rnd() * G.length);
      const fresh = G[gi].filter((g) => !recent.includes(g));
      const pool = fresh.length ? fresh : G[gi];
      const grab = pool[Math.floor(rnd() * pool.length)];
      lastGroup = gi;
      recent.push(grab); if (recent.length > AUTO_GRAB.MEMORY) recent.shift();
      return grab;
    },
    get recent() { return recent.slice(); },
  };
}

export function createTricks(r, emit) {
  const auto = createAutoGrab(); // (flashier tricks) the tap's auto grab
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
    flickAt: -1e9,
    chain: 0, // fun pass 1d: chain steps (kept across airs), and the flick tricks started this air
    airChain: 0,
    queue: [], // controls fix: flicks buffered while a trick turns
    air0: 0, // the predicted air at the take-off (s)
    shiftyDur: TRICK.SHIFTY_TIME, shiftySign: 1,
    // control review C0: the take-off's set, the committed signs and the tricks started on each axis this air
    set: null, yawSign: 0, pitchSign: 0, axisN: { yaw: 0, pitch: 0 }, minTier: 0,
    // air plan G1: the tap-latched grab { grab, peaked } (held by itself until release()), and the latches this air
    latched: null, latches: 0, peaked: false,
    // move variants slice 2: the sim holds the grab this step (false from the let-go on: the view's grab is then null);
    // the second hand is on; the grab the 'hand' tick was given for; when the last grab was let go (r.time)
    grabOn: false, two: false, twoRefused: null, letGoAt: -1e9,
    // the lawn dart: { a, base, end, k, out: null | { t, w0, w1 } } while a turn is held open or tucking back; the still
    // press is down and asks for it; its one tick was given
    dart: null, dartWant: false, dartRefused: false,
    throw: false, // Throw and Hold: the rider throws (set by the rider each step); false: every rule below is today's
  };
  // ?air=shred (SHRED_AIR): Shredders' air movement turns the body (src/sim/shred); the trick lifecycle below then starts
  // nothing (a flick sets the take-off momentum or holds the stick), and the landing names what the body turned
  const shred = SHRED_AIR.ON ? newShredAir() : null;
  const shredOn = () => !!(shred && shred.state.on);
  // (the cork + Bloody Dracula slice) the grab job Shredders' air runs for a held grab: their pose file's own sequences
  // (only the Bloody Dracula's so far: both hands with the first on the tail)
  const shredGrabJob = () => ((st.grabOn || st.latched) && st.two && st.grab === 'tail' ? 'bloody' : null);
  const shredPose = {};
  /** The tricks' angles (yaw, pitch, tilt: radians, from the take-off stance) from the body's rotation, each step. */
  function shredSync(dt) {
    const s = shred.state, av = s.av;
    st.yaw += av.y * (PI / 180) * dt; st.pitch += av.x * (PI / 180) * dt; // (world up and the travel's right: + turns right, + flips forward)
    const u = qv(s.rot, 0, 1, 0);
    st.tilt = Math.atan2(u.x, u.y);
  }
  /** The board's axes in jump space (x right of the travel, y up, z the travel). */
  function qv(q, x, y, z) {
    const [qx, qy, qz, qw] = q, ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
    return { x: ix * qw - iw * qx - iy * qz + iz * qy, y: iy * qw - iw * qy - iz * qx + ix * qz, z: iz * qw - iw * qz - ix * qy + iy * qx };
  }
  /**
   * The landing reads what the body turned [ours: their trick naming was not decoded]: the half turns about its own
   * up axis, the times it went upside down, and whether the flip was over the nose or the side. The angles become the
   * body's real ones (the residuals the landing grades), the list one trick of that turn.
   */
  function shredLand() {
    const { rot, acc, nHalf, flipSign } = shred.land();
    const f = qv(rot, 0, 0, 1), u = qv(rot, 0, 1, 0);
    const stance = st.switchAtTakeoff ? PI : 0;
    if (Math.abs(f.y) < 0.95) { const psi = Math.atan2(f.x, f.z) - stance; st.yaw = psi + 2 * PI * Math.round((st.yaw - psi) / (2 * PI)); }
    const th = Math.atan2(u.z, u.y); st.pitch = th + 2 * PI * Math.round((st.pitch - th) / (2 * PI));
    st.tilt = Math.atan2(u.x, Math.hypot(u.y, u.z)) * (u.y >= 0 ? 1 : -1);
    // (air moves rebuild) their TrickHandler / GetDescription [code]: the flips from the up axis's crossings of 0.05
    // (half a flip each, NFlips = floor(nHalf / 2)), the spin's half turns rounded; no spin: a Frontflip or Backflip (a
    // somersault about the travel: TAMEDOG toward the toes, WILDCAT toward the heels [ours: they name it a flip too]);
    // spun: Cork or Rodeo (a back flip under the spin is the Rodeo [inferred from NFlips' sign]) with its degrees
    const flips = Math.floor(nHalf / 2), halves = Math.round(Math.abs(acc.spin) / 180), sideRoll = Math.abs(acc.roll) > Math.abs(acc.flip);
    // front or back: the flick's flip (the left stick forward is the Frontflip [code]; a flip put in mid-air or none: the
    // body's own turn about its toe axis)
    const front = flipSign ? flipSign > 0 : acc.flip > 0;
    let t = null;
    if (flips > 0 && halves <= 1) t = { kind: 'flip', shred: true, roll: sideRoll, sign: sideRoll ? (acc.roll > 0 ? -1 : 1) : front ? 1 : -1, target: flips * 2 * PI, progress: flips * 2 * PI };
    else if (flips > 0) t = { kind: !sideRoll && !front ? 'rodeo' : 'cork', shred: true, flips, sign: Math.sign(acc.spin) || 1, target: halves * PI, progress: halves * PI };
    else if (halves > 0) t = { kind: 'spin', shred: true, sign: Math.sign(acc.spin) || 1, target: halves * PI, progress: halves * PI };
    if (t) {
      t.done = true; t.mult = chainMul(); t.axis = t.kind === 'flip' ? 'pitch' : 'yaw';
      st.chain = Math.min(CHAIN.MAX_STEPS, st.chain + 1); st.airChain++; emit({ type: 'chain', steps: st.chain, mult: chainMul() });
      st.list.push(t); st.completedAt = r.time;
    }
  }
  /** The pace multipliers in force (1 unless the rider throws; CONTROLS.PACE picks which): spins and flips. */
  const pm = () => paceMul(st.throw);
  const chainMul = () => 1 + CHAIN.STEP * st.chain;

  const sw = () => (st.switchAtTakeoff ? 'SW ' : '');
  const sideName = (sign) => (sign < 0 ? 'FS' : 'BS'); // regular: a flick left is frontside

  /**
   * The tier a trick on `axis` turning `sign` gets: from the set's score (thrown from the lip, the approach, the
   * pop), at least the touch minimum, one lower for each trick already started on that axis this air.
   */
  function tierFor(axis, sign, thrown) {
    const s = st.set;
    let i, hard = false;
    if (!s) i = SET.DEFAULT_TIER;
    else if (s.tier != null) i = s.tier;
    else {
      let p = (thrown || s.thrown) ? 1 : 0;
      if (axis === 'yaw') {
        if (s.carve && s.carve === sign) p++;
        else if (s.carve) { p--; hard = true; }
      } else if (s.flat) p++;
      else if (s.carve) p--;
      if (s.loaded || s.perfect || s.wallPop) p++; // pipe plan P2: a pop at a wall's lip is the pop point
      i = p;
      // animation plan A1 (SET.TIER_CHARGE_TOP, owner decision 5): the top tier needs the duck's charge. Without it a
      // take-off from the snow stops at the one below (a thrown PERFECT POP on a flat base is SET; with the duck,
      // WOUND); every lower tier is as before
      if (SET.TIER_CHARGE_TOP && !s.loaded && !s.wallPop) i = Math.min(i, SET.TIERS.length - 2);
    }
    i = Math.max(i, st.minTier);
    if (SET.COMMIT) i -= st.axisN[axis];
    i = clamp(i, 0, SET.TIERS.length - 1);
    return { tier: SET.TIERS[i], idx: i, hard };
  }
  /** Stamp a starting trick with its tier, commit its axis's sign and count it. */
  function commit(t, axis, sign, thrown) {
    const { tier, idx, hard } = tierFor(axis, sign, thrown);
    t.tier = tier; t.tierIdx = idx; t.hard = hard; t.axis = axis;
    // pipe plan P2: the first spin of a wall air whose first half turn goes up the pipe is an ALLEY-OOP
    if (axis === 'yaw' && st.alley && sign === st.alley && !st.axisN.yaw) t.alley = true;
    if (axis === 'yaw' && !st.yawSign) st.yawSign = sign;
    if (axis === 'pitch' && !st.pitchSign) st.pitchSign = sign;
    st.axisN[axis]++;
    return t;
  }
  const committed = (axis) => (axis === 'yaw' ? st.yawSign : st.pitchSign);

  function begin(t) {
    // fun pass 1d: a trick scores at the chain's multiplier when it starts; a flick trick then raises the chain
    t.mult = chainMul();
    if (t.kind !== 'shifty') { st.chain = Math.min(CHAIN.MAX_STEPS, st.chain + 1); st.airChain++; emit({ type: 'chain', steps: st.chain, mult: chainMul() }); }
    // the turn's pace carries over: a trick that follows one on the same axis starts at the pace that one ended on
    // and eases to its own (SPIN_ACCEL), a body does not change its spin at once
    const prev = st.lastRot;
    if (TRICK.FILL && t.rate && prev && prev.axis === t.axis && prev.w && st.completedAt !== null && r.time - st.completedAt < TRICK.CARRY_WITHIN) { t.w = prev.w; t.eased = true; }
    if (t.startAt == null) t.startAt = r.time;
    st.active = t;
    st.list.push(t);
    emit({ type: 'trick-start', kind: t.kind, dir: t.flick, name: nameOf(t), left: t.leftAtStart, mult: t.mult, n: st.airChain,
      ...(t.tier ? { tier: t.tier.name, hard: !!t.hard } : {}) });
  }

  // their counts: double, triple, quad, then insane [code: GetDescription]
  const MANY = (n) => (n === 2 ? 'DOUBLE ' : n === 3 ? 'TRIPLE ' : n === 4 ? 'QUAD ' : n >= 5 ? 'INSANE ' : '');
  function nameOf(t) {
    if (t.kind === 'shifty') return 'SHIFTY';
    const halves = t.kind === 'flip' ? 0 : Math.max(1, Math.round(t.target / PI));
    const hw = `${t.alley ? 'ALLEY-OOP ' : ''}${t.hard ? 'HARDWAY ' : ''}`;
    // control review decision 10: a switch frontside spin is a CAB
    const side = st.switchAtTakeoff && SET.CAB_NAMES && t.sign < 0 ? 'CAB' : `${sw()}${sideName(t.sign)}`;
    if (t.kind === 'spin') return `${hw}${side} ${halves * 180}`;
    // Shredders rebuild: the cork's own flip count names it (TRICK.CORK_FLIPS); before it, from a 1080 the drawn cork went upside down twice
    const fl = corkFlipsOf(t), dbl = MANY(fl);
    if (t.kind === 'cork') return `${hw}${side} ${dbl}CORK ${halves * 180}`;
    if (t.kind === 'rodeo') return `${hw}${sw()}${dbl}RODEO ${halves * 180}`;
    const n = Math.max(1, Math.round(t.target / (2 * PI)));
    const base = t.roll ? (t.sign < 0 ? 'WILDCAT' : 'TAMEDOG') : t.sign < 0 ? 'BACKFLIP' : 'FRONTFLIP';
    return `${sw()}${MANY(n)}${base}`;
  }

  /** Shredders rebuild: the flips a cork or rodeo turning over `D` s makes (1 to CORK_FLIPS_MAX). */
  const corkFlipsFor = (D) => clamp(Math.floor(D / TRICK.CORK_FLIP_TIME + 1e-6), 1, TRICK.CORK_FLIPS_MAX);
  /** A cork's flip count: its own (TRICK.CORK_FLIPS) or, the old way, two from a 1080. */
  /**
   * Shredders rebuild, the auto trick: a flick's cork flips one fewer than the air allows or all of it, picked at random (a seeded
   * LCG, so a replay is the same) and not the count the last cork had when both fit; TRICK.CORK_FLIPS_RANDOM false: always one fewer.
   */
  let corkSeed = 20261211 >>> 0, lastCorkFlips = 0;
  const corkCoin = () => { corkSeed = (Math.imul(corkSeed, 1664525) + 1013904223) >>> 0; return corkSeed / 4294967296 < 0.5; };
  function corkPick(fit) {
    const lo = Math.max(1, fit - 1);
    if (!TRICK.CORK_FLIPS_RANDOM || lo === fit) return (lastCorkFlips = lo);
    corkSeed = (Math.imul(corkSeed, 1664525) + 1013904223) >>> 0;
    let n = corkSeed / 4294967296 < 0.5 ? lo : fit;
    if (n === lastCorkFlips) n = n === lo ? fit : lo;
    return (lastCorkFlips = n);
  }
  // (Shredders rebuild, TRICK.FLIP_ROLL) which way a flip turns: nose over tail or the somersault, by a coin, never three alike running
  let flipSeed = 0x6d2b79f5 >>> 0, flipRun = [];
  function flipAxisPick() {
    if (!TRICK.FLIP_ROLL) return false;
    flipSeed = (Math.imul(flipSeed, 1664525) + 1013904223) >>> 0;
    let roll = flipSeed / 4294967296 < 0.5;
    if (flipRun.length >= 2 && flipRun[0] === flipRun[1] && flipRun[1] === roll) roll = !roll;
    flipRun = [...flipRun, roll].slice(-2);
    return roll;
  }
  /** A cork that grows (a hold, a fill) may flip more: the count for its whole turn as now planned, never fewer. */
  function growFlips(a) {
    if (!a || (a.kind !== 'cork' && a.kind !== 'rodeo') || a.startAt == null) return;
    const whole = (r.time - a.startAt) + remaining(a) / Math.max(a.w || a.rate || 1e-6, 1e-6);
    a.flips = Math.max(a.flips || 1, corkFlipsFor(whole));
  }
  const corkFlipsOf = (t) => (TRICK.CORK_FLIPS || t.shred ? t.flips || 1 : Math.round(t.target / PI) >= 6 ? 2 : 1);

  function shifty(left, flick = null) {
    // quick enough to finish before the landing when it can (never under 0.08 s; A2: never under SHIFTY_MIN, and
    // with less air than that, nothing)
    if (TRICK.FILL && left - 0.02 < TRICK.SHIFTY_MIN) { refuse('shifty'); return null; }
    const dur = clamp(left - 0.02, TRICK.FILL ? TRICK.SHIFTY_MIN : 0.08, TRICK.SHIFTY_TIME);
    const t = { kind: 'shifty', flick, target: 0, progress: 0, rate: 0, done: false, dur, t: 0, leftAtStart: left };
    twist(dur);
    begin(t);
    return t;
  }
  /** The shifty twist (also a flourish): the board kicks out fast, holds, and comes back over `dur`. */
  function twist(dur = TRICK.SHIFTY_TIME) { st.shiftyT = 0; st.shiftyDur = dur; st.shiftySign = -st.shiftySign; }
  /** A flourish: today the board twists; A2 (TRICK.FILL) takes it off the board (the arms' check gesture shows it). */
  function flourish(kind) { if (!TRICK.FILL) twist(); emit({ type: 'trick-flourish', kind }); }
  /** A2: an input the lifecycle does not take (the descent, the chain's limit, a dropped buffer): a soft tick. */
  function refuse(why) { emit({ type: 'trick-refused', why }); }

  // ---- move variants slice 2: the lawn dart (a flip, cork or rodeo held open by the throw thumb's still press) ----
  const dartKind = (a) => !!a && !a.done && (a.kind === 'flip' || a.kind === 'cork' || a.kind === 'rodeo');
  /** The pace (rad/s) that ends a turn of R rad in U s after easing to it from w0 over TRICK.STRETCH_OUT. */
  const dartOutPace = (R, U, w0) => { const h = TRICK.STRETCH_OUT / 2; return U > h + 1e-6 ? (R - w0 * h) / (U - h) : Infinity; };
  /** May a stretch start now: 'ok', 'early' (it waits) or 'no'. */
  function dartGate(a, left) {
    if (!st.throw || !dartKind(a) || a.checked || st.queue.length) return 'no';
    if (st.latched || st.grabHeld || st.grabBlend > 0) return 'no';
    const f = a.progress / a.target;
    if (f > TRICK.STRETCH_TO + 1e-9 || left <= grabLastOf(st.air0 || (r.airTime || 0) + left) + 1e-9) return 'no';
    // a stretch of STRETCH_MIN must still fit: it stays under STRETCH_FORCE of the turn, and the tuck after it ends
    // the turn where it was planned to end at no more than SNAP_MAX x its pace
    const base = a.rate, IN = TRICK.STRETCH_IN, P = TRICK.STRETCH_PACE, M = TRICK.STRETCH_MIN;
    const turned = base * (IN * (1 + P) / 2 + P * (M - IN));
    if ((a.progress + turned) / a.target >= TRICK.STRETCH_FORCE) return 'no';
    if (dartOutPace(remaining(a) - turned, remaining(a) / base - M, base * P) > TRICK.SNAP_MAX * base) return 'no';
    if ((r.airTime || 0) < AIRFLOW.GRAB_FROM - 1e-9 || f < TRICK.STRETCH_FROM - 1e-9) return 'early';
    return 'ok';
  }
  function dartStart(a) {
    a.eased = false; // (the stretch sets the pace from here)
    st.dart = { a, base: a.rate, end: r.time + remaining(a) / a.rate, k: 1, out: null };
    emit({ type: 'stretch', on: true, kind: a.kind });
  }
  /** The stretch ends (the thumb lifted, a flick, a grab, or forced): the tuck, at the pace that ends the turn on time. */
  function dartEnd() {
    const d = st.dart;
    st.dartWant = false;
    if (!d || d.out) return;
    const a = d.a, w0 = a.rate * d.k;
    const w1 = Math.max(a.rate, Math.min(dartOutPace(remaining(a), d.end - r.time, w0), TRICK.SPIN_RATE_RESCUE * pm().spin));
    d.out = { t: 0, w0, w1 };
    emit({ type: 'stretch', on: false, kind: a.kind, time: a.dartT || 0 });
  }
  /** A2: the descent, the last part of the air (no new trick, grab or shifty). */
  const descent = () => (st.air0 && st.air0 < TRICK.DESCENT_SHORT_BELOW ? TRICK.DESCENT_SHORT : TRICK.DESCENT);

  /** The longest a flick trick may take: a share of the air, so the next flick has room (controls fix). */
  const share = () => clamp(st.air0 * TRICK.CHAIN_SHARE, TRICK.CHAIN_MIN, TRICK.CHAIN_MAX);

  /**
   * A spin of n half turns in about `D` seconds (`full`: D is all the air there is, so it ends SPIN_END_EARLY
   * before the landing), at 360..640 degrees a second (corks and rodeos up to CORK_RATE_MAX).
   */
  function spin(sign, D, kind = 'spin', minHalves = 1, flick = null, full = true, thrown = false, base = Infinity) {
    const t = commit({ kind, sign, flick, progress: 0, done: false, leftAtStart: D }, 'yaw', sign, thrown);
    t.startAt = r.time;
    // (a flick alone: a fitting count picked like the auto grab, corkPick; a hold that grows the turn adds the last one: growFlips)
    if (kind === 'cork' || kind === 'rodeo') t.flips = corkPick(corkFlipsFor(D));
    // the tier caps the rate (a LATE take-off turns slower, so fewer half turns fit) and the half turns
    const S = pm().spin; // (throw mode: the pace setting's multiplier on every pace, rate and fill constant; 1 otherwise)
    const cap = Math.min((kind === 'spin' ? t.tier.flick : t.tier.holdMax) * S, TRICK.FILL ? TRICK.PACE_FLICK * S : Infinity);
    const half = Math.max(TRICK.HALF_TURN_TIME, PI / cap);
    // with all the air: the half turns that fit; with a share of a bigger air: the nearest count (a little over the
    // share is fine, there is air after it)
    const most = Math.min(TRICK.SPIN_FLICK_MAX_HALVES, t.tier.halves);
    if (TRICK.FILL) {
      // A2: the half turns that fit D at FILL_RATE, rounded down, at least minHalves; it ends where D ends
      // (spin-speed fix) a spin right after one on the same axis is sized at the pace that one turns, so it keeps it
      const prev = st.lastRot, carry = prev && prev.axis === 'yaw' && prev.w && st.completedAt !== null && r.time - st.completedAt < TRICK.CARRY_WITHIN;
      const pace = carry ? clamp(prev.w, TRICK.FILL_RATE_MIN * S, cap) : TRICK.FILL_RATE * S;
      let n = clamp(Math.floor((D * pace) / PI + 1e-6), minHalves, Math.min(most, base));
      // Shredders rebuild, the auto trick: a cork or rodeo sometimes spins a half turn less and flips over more slowly (TRIPLE CORK 540)
      if ((kind === 'cork' || kind === 'rodeo') && TRICK.CORK_FLIPS && TRICK.CORK_FLIPS_RANDOM && n - 1 >= Math.max(minHalves, 3) && corkCoin()) n--;
      const dur = Math.max(0.05, D);
      t.target = n * PI;
      // (the sandbox pace turns at its own steady rate, FILL_RATE x S = 720 deg/s, and finishes early; the game pace sizes to the air)
      t.rate = clamp((n * PI) / dur, Math.min(S > 1 ? TRICK.FILL_RATE * S : TRICK.FILL_RATE_MIN, cap), cap);
      t.endAt = r.time + dur;
      return begin(t);
    }
    const n = clamp((full ? Math.floor : Math.round)(D / half), minHalves, most);
    const dur = Math.max(0.05, full ? D + TRICK.SAFETY - TRICK.SPIN_END_EARLY : D);
    t.target = n * PI;
    t.rate = clamp((n * PI) / dur, Math.min(TRICK.SPIN_RATE_MIN, cap), cap);
    return begin(t);
  }

  function flip(sign, D, flick, full = true, thrown = false, most = Infinity) {
    const F = pm().flip;
    // (a faster flip pace is a flip of its own steady length, FILL_FLIP_MIN / F = 0.64 s at the sandbox pace; the game pace fills the air)
    let dur = TRICK.FILL ? Math.min(clamp(D, TRICK.FILL_FLIP_MIN / F, F > 1 ? TRICK.FILL_FLIP_MIN / F : TRICK.FILL_FLIP_MAX), Math.max(TRICK.FLIP_MIN, most))
      : clamp(full ? D + TRICK.SAFETY - TRICK.SPIN_END_EARLY : D, TRICK.FLIP_MIN, TRICK.FLIP_MAX);
    // (Shredders parity) at the game pace a flip is never quicker than Shredders' fastest (SHRED_FLIP_AIR)
    if (TRICK.FILL && TRICK.SHRED_FLIP_AIR != null && F <= 1) dur = Math.max(dur, Math.min(TRICK.SHRED_FLIP_AIR, Math.max(TRICK.FLIP_MIN, most)));
    const t = begin(commit({ kind: 'flip', roll: flipAxisPick(), sign, flick, target: 2 * PI, progress: 0, rate: (2 * PI) / dur, done: false, leftAtStart: D }, 'pitch', sign, thrown));
    if (st.active) st.active.endAt = r.time + dur;
    return t;
  }

  /** Start the trick a flick asks for, sized to min(the air left, the chain's share of the air). */
  function startFlick(dir, left, thrown = false) {
    if (TRICK.FILL) return startFill(dir, left, thrown, st.throw ? CONTROLS.BASE_HALVES : Infinity);
    const T = left - TRICK.SAFETY;
    const turned = st.list.some((t) => t.kind !== 'shifty' && t.kind !== 'grab');
    if (turned && T < TRICK.SECOND_TRICK_MIN - TRICK.SAFETY) { shifty(left, dir); return; }
    // the chain allows CHAIN.PER_AIR flick tricks an air; another flick is a flourish
    if (st.airChain >= CHAIN.PER_AIR) { twist(); emit({ type: 'trick-flourish', kind: 'chain' }); return; }
    if (T < TRICK.SHIFTY_BELOW) { shifty(left, dir); return; }
    const cap = share();
    const D = Math.min(T, cap), full = T <= cap;
    const side = dir.includes('left') ? -1 : dir.includes('right') ? 1 : 0;
    // what the flick asks for: [kind, axis, sign]
    let kind, axis, sign;
    if (dir === 'left' || dir === 'right') { kind = 'spin'; axis = 'yaw'; sign = side; }
    else if (dir === 'up' || dir === 'down') {
      sign = dir === 'up' ? -1 : 1;
      if (D < flipAir()) { kind = 'spin'; axis = 'yaw'; } // too short for a flip: a 180
      else { kind = 'flip'; axis = 'pitch'; }
    } else {
      // diagonals: up = back cork, down = rodeo; too short for a cork (or a LATE take-off), a plain spin
      axis = 'yaw'; sign = side;
      kind = D < corkAir() || !tierFor('yaw', side, thrown).tier.cork ? 'spin' : dir.startsWith('up') ? 'cork' : 'rodeo';
    }
    // control review C0: a spin cannot be reversed; the other way with nothing turning is a shifty that way
    const c = committed(axis);
    if (SET.COMMIT && c && sign !== c) { shifty(left, dir); emit({ type: 'trick-counter', dir }); return; }
    if (kind === 'flip') flip(sign, D, dir, full, thrown);
    else spin(sign, D, kind, kind === 'spin' ? 1 : 2, dir, full, thrown);
  }

  /**
   * One rotation at a time (TRICK.ONE_AXIS): true when the flick was taken (queued behind the rotation, or refused).
   * Also frees a waiting calm flick when the flick is on the turning axis. Not an exit for flicks on the turning axis.
   */
  function oneAxis(dir, left) {
    const a = st.active;
    if (TRICK.FILL && TRICK.ONE_AXIS) {
        // one rotation at a time: the rotation turning now, or the one that ended under AXIS_GAP s ago
        const turning = a && !a.done && a.kind !== 'shifty' ? a : null;
        const prev = turning || (st.lastRot && st.completedAt !== null && r.time - st.completedAt < TRICK.AXIS_GAP - 1e-9 ? st.lastRot : null);
        const axis = axisOf(dir);
        // Shredders rebuild: a flip asked while a spin turns flips the spin over (it becomes a cork up, a rodeo down)
        if (TRICK.CORK_FLIPS && turning && turning.kind === 'spin' && axis === 'pitch') { corkify(turning, dir === 'up' ? 'up' : 'down', left); return true; }
        if (prev && prev.axis !== axis) {
          const sign = axis === 'pitch' ? (dir === 'up' ? -1 : 1) : dir.includes('left') ? -1 : 1;
          const c = committed(axis);
          const endIn = turning ? remaining(turning) / Math.max(turning.rate, 1e-6) : 0;
          const wait = turning ? endIn + TRICK.AXIS_GAP : TRICK.AXIS_GAP - (r.time - st.completedAt);
          const need = axis === 'pitch' ? TRICK.FILL_FLIP_MIN / pm().flip : PI / (TRICK.FILL_RATE * pm().spin);
          const fits = left - descent() - wait >= need - 1e-9;
          if (TRICK.AXIS_BUFFER && fits && st.airChain < CHAIN.PER_AIR && !(SET.COMMIT && c && sign !== c)) {
            st.queue = [{ dir, thrown: false, calm: true }]; // the latest wins
            emit({ type: 'trick-queued', dir, queued: 1, calm: true });
          } else refuse('axis');
          return true;
        }
        if (st.queue.length && st.queue[0].calm) st.queue = []; // a flick on the turning axis takes the waiting one's place
      }
    return false;
  }

  /**
   * Throw and Hold (PLAN-popular-tricks B3): a flick from the right thumb. With a spin, cork or rodeo turning: up or down
   * makes it a cork or rodeo (its sideways part is ignored), the same way again goes bigger, the other way checks.
   * With a flip turning: up or down again goes bigger (the other way checks), a sideways flick is the one-axis rule.
   * With nothing turning: a spin sized to a 360 (a 180 when a 360 does not fit), or a flip.
   */
  function throwFlick(dir, left, thrown) {
    dartEnd(); // (slice 2) a flick ends a stretch: the tuck first
    const v = dir.includes('up') ? 'up' : dir.includes('down') ? 'down' : null;
    const h = dir.includes('left') ? -1 : dir.includes('right') ? 1 : 0;
    const a = st.active && !st.active.done && st.active.kind !== 'shifty' ? st.active : null;
    if (a) {
      if (a.axis === 'yaw') {
        if (v) corkify(a, v, left);
        else if (h === a.sign) { if (!bigger(a, left)) refuse('bigger'); } else check(a, left);
        return;
      }
      if (h === 0) {
        if ((v === 'up' ? -1 : 1) === a.sign) { if (!bigger(a, left)) refuse('bigger'); } else check(a, left);
        return;
      }
      oneAxis(dir, left); // a sideways flick against a flip: it waits for the flip to end if there is room, else the tick
      return;
    }
    if (oneAxis(dir, left)) return;
    if (st.active && !st.active.done) { st.active.done = true; st.completedAt = r.time; } // a shifty gives way at once
    startFill(dir, left, thrown, CONTROLS.BASE_HALVES);
  }
  /** B4: a flick up or down while a spin turns makes it a cork (up) or rodeo (down); a half turn is added first when too little is left. */
  function corkify(a, v, left) {
    if (a.kind !== 'spin' || !a.tier.cork) { refuse('cork'); return; }
    if (a.target < 2 * PI - 1e-6 || remaining(a) < CONTROLS.CORK_MIN_TURN) {
      if (!bigger(a, left)) { refuse('cork'); return; }
    }
    a.kind = v === 'up' ? 'cork' : 'rodeo';
    a.corkFrom = a.progress;
    a.startAt = r.time; // (its flips start now: growFlips counts from here)
    a.flips = Math.max(1, corkFlipsFor(remaining(a) / Math.max(a.w || a.rate || 1, 1e-6)) - 1);
    growFlips(a); emit({ type: 'trick-extend', kind: a.kind, name: nameOf(a) });
  }

  /** (Shredders parity) the least air a flip or a cork asks for: one flip at Shredders' top flip rate (TRICK.SHRED_FLIP_AIR,
   * 1500 / the tuck MOI 5.1); a shorter air gives the spin. The sandbox pace keeps its own FLIP_MIN / CORK_MIN_AIR. */
  /** (Shredders parity) the least time a flip added to a turning one may take at the game pace: one flip at their top tucked
   * rate, 1500 / MOI 5.1 = 294 deg/s (CORK_FLIP_TIME; the first flip's open take-off and landing are already paid). 0: no floor. */
  function shredFlip() { return TRICK.FILL && TRICK.SHRED_FLIP_AIR != null && pm().flip <= 1 ? TRICK.CORK_FLIP_TIME : 0; }
  function flipAir() { return TRICK.FILL && TRICK.SHRED_FLIP_AIR != null && pm().flip <= 1 ? TRICK.SHRED_FLIP_AIR + TRICK.SPIN_END_EARLY : TRICK.FLIP_MIN; } // (against the whole air: the flip ends SPIN_END_EARLY before it)
  function corkAir() { return TRICK.FILL && TRICK.SHRED_FLIP_AIR != null && pm().flip <= 1 ? TRICK.SHRED_FLIP_AIR : TRICK.CORK_MIN_AIR; }
  /** What a flick asks for: { kind, axis, sign } on `D` s (a flip needs FLIP_MIN, a cork CORK_MIN_AIR and its tier). */
  function asks(dir, D, Dflip, thrown, Dinv = D) {
    const side = dir.includes('left') ? -1 : dir.includes('right') ? 1 : 0;
    if (dir === 'left' || dir === 'right') return { kind: 'spin', axis: 'yaw', sign: side };
    if (dir === 'up' || dir === 'down') {
      const sign = dir === 'up' ? -1 : 1;
      return Dflip < flipAir() ? { kind: 'spin', axis: 'yaw', sign } : { kind: 'flip', axis: 'pitch', sign };
    }
    const kind = (TRICK.FILL && TRICK.SHRED_FLIP_AIR != null && pm().flip <= 1 ? Dinv : D) < corkAir() || !tierFor('yaw', side, thrown).tier.cork ? 'spin' : dir.startsWith('up') ? 'cork' : 'rodeo';
    return { kind, axis: 'yaw', sign: side };
  }
  /**
   * Active-reload plan A2: a flick trick sized to fill the air to the descent (TRICK.FILL). On a short air (the fill
   * under SHIFTY_MIN) it is ruled by must-finish: the air left less SAFETY, as before.
   */
  function startFill(dir, left, thrown, base = Infinity) {
    if (st.airChain >= CHAIN.PER_AIR) { refuse('chain'); return; }
    const must = left - TRICK.SAFETY; // the whole air there is
    let D = left - descent();
    if (D < TRICK.SHIFTY_MIN) D = Math.max(D, Math.min(must, TRICK.CHAIN_MIN));
    if (must < TRICK.SHIFTY_BELOW) { refuse('late'); return; }
    // Throw and Hold: up and down are the flips; with no room for one it is nothing, not a 180 that lands the rider
    // switch (coin, 8 Dec: a swipe up to pop, read in the air, turned the rider round)
    if (st.throw && (dir === 'up' || dir === 'down') && must < TRICK.FLIP_MIN) { refuse('flip'); return; }
    const Dinv = TRICK.INVERT_DESCENT != null && left - descent() >= TRICK.SHIFTY_MIN ? Math.max(D, left - Math.min(descent(), TRICK.INVERT_DESCENT)) : D;
    const { kind, axis, sign } = asks(dir, D, must, thrown, Dinv);
    // (Shredders rebuild) a flip, cork or rodeo turns on until INVERT_DESCENT before the landing, as theirs do (clip 1: the
    // double cork turns through nearly the whole air), not the calm DESCENT a flat spin keeps
    if (TRICK.INVERT_DESCENT != null && kind !== 'spin' && left - descent() >= TRICK.SHIFTY_MIN) D = Math.max(D, left - Math.min(descent(), TRICK.INVERT_DESCENT));
    const c = committed(axis);
    if (SET.COMMIT && c && sign !== c) { if (shifty(left, dir)) emit({ type: 'trick-counter', dir }); return; }
    if (kind === 'flip') flip(sign, D, dir, true, thrown, must - TRICK.SPIN_END_EARLY);
    else spin(sign, D, kind, kind === 'spin' ? 1 : 2, dir, true, thrown, base);
  }
  /** A2: the trick turning ends at `until` s from now (a second flick re-sizes it), never slower than it turns. */
  function resize(a, until) {
    const u = Math.max(0.05, until);
    // (spin-speed fix, owner's choice: steady speed, fewer turns) it ends sooner by dropping the half turns (flips)
    // that do not fit at the pace it turns (up to RESIZE_PACE x), never by spinning much faster; at least the turn
    // it is in finishes, eased up to (SPIN_ACCEL) only if even that does not fit
    const unit = a.kind === 'flip' ? 2 * PI : PI, w = (a.w || a.rate) * TRICK.RESIZE_PACE;
    const fit = Math.floor((a.progress + w * u) / unit + 1e-6) * unit, next = Math.ceil((a.progress + 1e-6) / unit) * unit;
    if (TRICK.FILL) a.target = Math.min(a.target, Math.max(next, fit));
    a.rate = Math.min(TRICK.SPIN_RATE_RESCUE * pm().spin, Math.max(TRICK.FILL_RATE_MIN * pm().spin, remaining(a) / u));
    a.endAt = r.time + u;
    if (TRICK.FILL) a.eased = true;
  }
  /** A2: a second flick the same way: a half turn more (a flip more) to the same end; false when it cannot. */
  function bigger(a, left, pace = Infinity) {
    const tier = a.tier || SET.TIERS[SET.TIERS.length - 1];
    // (a flip more may use the air to the descent: one flip is never sized past FILL_FLIP_MAX)
    const until = a.kind === 'flip' ? left - descent() : Math.min((a.endAt ?? r.time) - r.time, left - descent());
    if (until <= 0.05 || a.checked) return false;
    const unit = a.kind === 'flip' ? 2 * PI : PI;
    if (a.kind === 'flip' ? a.target >= tier.flips * 2 * PI : a.target >= Math.min(TRICK.SPIN_MAX_HALVES, tier.halves) * PI) return false;
    const need = (remaining(a) + unit) / until;
    const { spin: S, flip: F } = pm();
    const cap = Math.min(pace, a.kind === 'flip' ? (2 * PI) / Math.max(TRICK.FILL ? TRICK.FILL_FLIP_MIN / F : TRICK.FLIP_MIN, shredFlip()) : Math.min(TRICK.SPIN_RATE_HOLD_MAX, tier.holdMax, TRICK.FILL ? TRICK.PACE_HOLD : Infinity) * S);
    if (need > cap) return false;
    a.target += unit;
    a.rate = Math.max(a.rate, need);
    growFlips(a); emit({ type: 'trick-extend', kind: a.kind, name: nameOf(a) });
    return true;
  }

  /**
   * An opposite flick while that axis turns: the rider opens up. Go-bigger stops, the trick ends on its next half
   * turn (a whole flip for flips) at or after where it is, at the rate that finishes by the landing (never under
   * CHECK_RATE_MIN), and the buffered flicks are dropped. Never reverses, never a trick of its own.
   */
  function check(a, left) {
    const unit = a.kind === 'flip' ? 2 * PI : PI;
    a.checked = true;
    st.queue = [];
    a.target = Math.min(a.target, Math.max(unit, Math.ceil((a.progress - 1e-6) / unit) * unit));
    const until = Math.max(0.05, left - TRICK.SPIN_END_EARLY);
    a.rate = Math.max(SET.CHECK_RATE_MIN, remaining(a) / until);
    a.hurry = false;
    emit({ type: 'trick-check', kind: a.kind, name: nameOf(a) });
  }

  /** How much rotation the active trick still needs to reach its target. */
  const remaining = (t) => Math.max(0, t.target - t.progress);

  /** Go bigger: add a half turn (spins, corks) or a flip if it still fits; true when it did. */
  function extend(t, left, anyTime) {
    if (!t || t.done || t.kind === 'shifty' || t.checked) return false;
    const tier = t.tier || SET.TIERS[SET.TIERS.length - 1];
    const rem = remaining(t);
    if (!anyTime && rem > TRICK.SPIN_ADD_WITHIN) return false;
    const until = left - TRICK.SPIN_END_EARLY;
    if (until <= 0) return false;
    if (t.kind === 'flip') {
      if (t.target >= tier.flips * 2 * PI) return false;
      const fm = Math.max(TRICK.FLIP_MIN, shredFlip()); // (Shredders parity: a flip more at no more than their top rate)
      if (until < rem / t.rate + fm) return false;
      t.target += 2 * PI;
      t.rate = Math.max(t.rate, (rem + 2 * PI) / until);
      t.rate = Math.min(t.rate, (2 * PI) / fm);
    } else {
      if (t.target >= Math.min(TRICK.SPIN_MAX_HALVES, tier.halves) * PI) return false;
      const need = (rem + PI) / until;
      if (need > Math.min(TRICK.SPIN_RATE_HOLD_MAX, tier.holdMax)) return false;
      t.target += PI;
      t.rate = Math.max(t.rate, need);
    }
    growFlips(t); emit({ type: 'trick-extend', kind: t.kind, name: nameOf(t) });
    return true;
  }

  /** Active-reload plan R2: the timing bar's difficulty factor d for this air's tricks (BAR.DIFF). */
  function difficulty() {
    let deg = 0, flips = 0, hard = false;
    for (const t of st.list) {
      if (t.kind === 'grab' || t.kind === 'shifty') continue;
      if (t.kind === 'flip') flips += Math.max(1, Math.round(t.target / (2 * PI)));
      else if (t.kind === 'cork' || t.kind === 'rodeo') hard = true;
      else deg += Math.round(t.target / PI) * 180;
    }
    return hard || flips >= 2 || deg >= 900 ? BAR.DIFF[2] : flips === 1 || deg >= 540 ? BAR.DIFF[1] : BAR.DIFF[0];
  }
  const api = {
    difficulty,
    state: st,
    /**
     * Called at takeoff, with the rider's set (control review 4.2): { carve: -1 | 0 | 1, flat, loaded, perfect,
     * thrown } (thrown: the pop's direction or a pre-wind starts this air's first trick), or { tier } to force one.
     * No set: every trick is SET.DEFAULT_TIER. `opts` carries what rail stage 1 needs (from, out, onSide).
     */
    takeoff(set = null, opts = {}) {
      st.active = null; st.list = []; st.completedAt = null; st.flickHold = false; st.airChain = 0; st.queue = [];
      st.yaw = st.pitch = st.tilt = 0; st.snap = null; st.air0 = 0; st.flickAt = -1e9; st.qGoal = null;
      st.switchAtTakeoff = !!r.switch;
      st.set = set; st.from = opts.from || null;
      st.alley = opts.alley || 0; // pipe plan P2: the yaw sign that turns up the pipe first off a wall's lip (0: none)
      st.grabOverlap = 0; // trick depth 3.4: seconds a grab was held while a spin, flip or cork turned (GRABBED)
      // trick-depth stage 1: a pop off a rail with a flick is a spin OUT, from the stance it left (`stance`), and a
      // PRETZEL when it turns the other way to the spin that locked on (`onSide`)
      st.out = opts.out ? { stance: opts.stance || '5050', onSide: opts.onSide || null } : null;
      st.yawSign = st.pitchSign = 0; st.axisN = { yaw: 0, pitch: 0 }; st.minTier = 0;
      st.latched = null; st.latches = 0; st.peaked = false; st.lastRot = null; st.autoGrab = null;
      st.grabOn = false; st.two = false; st.twoRefused = null; st.letGoAt = -1e9; // (slice 2)
      st.dart = null; st.dartWant = false; st.dartRefused = false;
      st.shredFlick = null; if (shred) shred.takeoff({ switch: st.switchAtTakeoff, air: 1 });
    },
    /** The tier word a take-off with this set gives its best trick (for the HUD): null with no set. */
    tierName() {
      if (!st.set) return null;
      const s = st.set;
      if (s.tier != null) return SET.TIERS[s.tier].name;
      const yaw = s.carve ? tierFor('yaw', s.carve, true).idx : 0;
      return SET.TIERS[Math.max(yaw, tierFor('pitch', -1, true).idx)].name;
    },
    /**
     * Touching something in the air (a rail lock and its pop off, a wall ride, a tapped bonk): both signs free and
     * the next trick gets SET.TOUCH_MIN_TIER at least.
     */
    touched() { st.yawSign = st.pitchSign = 0; st.axisN = { yaw: 0, pitch: 0 }; st.minTier = Math.max(st.minTier, SET.TOUCH_MIN_TIER); },
    /** The predicted air at the take-off (s): the chain sizes each flick trick to a share of it. */
    setAir(t) { st.air0 = Math.max(0, t || 0); if (shredOn()) shred.state.air0 = realTime(st.air0); },
    /**
     * A flick in the air (or popping off a rail with one). With nothing turning: start a trick sized to the air
     * left, at most the chain's share of the air. While a trick turns: buffer the flick (it starts the moment the
     * trick ends; a trick already HURRY_AT through its turn hurries to finish).
     */
    flick(dir, left, opts = {}) {
      const a = st.active;
      st.flickAt = r.time; // a hold that follows this flick (GESTURE.HOLD_MS later) goes bigger
      if (!st.air0) st.air0 = left + (r.airTime || 0);
      // ?air=shred: the flick is the stick (the air's first sets the take-off momentum; a carve into it at the lip adds the turn)
      if (shredOn()) { if (!st.shredFlick) st.shredFlick = dir; const L = shred.flick(dir, { len: opts.len }); emit({ type: 'shred-flick', dir, ...(L ? { takeoff: L.name } : {}) }); return; }
      // thrown from the lip: the pop's own direction, a pre-wind, or a flick in the first grace of the air (air plan G1:
      // clamp(GRACE_K T, GRACE_MIN, GRACE_MAX) s, T the air at the take-off; SET.GRACE without GRACE_K)
      const grace = graceOf(st.air0);
      const thrown = !!opts.thrown || (r.airTime || 0) <= grace + 1e-9;
      // active-reload plan A2: in the descent only the landing tap is read (a thrown flick off a short hop still turns)
      if (TRICK.FILL && !thrown && left < descent()) { refuse('descent'); return; }
      if (st.throw) { throwFlick(dir, left, thrown); return; }
      if (oneAxis(dir, left)) return;
      if (SET.COMMIT && a && !a.done && a.kind !== 'shifty') {
        const axis = dir === 'up' || dir === 'down' ? 'pitch' : 'yaw';
        const sign = axis === 'pitch' ? (dir === 'up' ? -1 : 1) : dir.includes('left') ? -1 : 1;
        const c = committed(axis);
        if (c && sign !== c) {
          // the other way on the axis that is turning: a check; on the other axis: a counter-twist, never queued
          if (a.axis === axis) check(a, left);
          else flourish('counter');
          return;
        }
      }
      if (a && !a.done && a.kind !== 'shifty') {
        // A2: the same flick again goes bigger (to the same end); another waits, and the first re-sizes to end at
        // half of what is left before the descent
        if (TRICK.FILL && !st.queue.length && a.flick === dir) { if (!bigger(a, left)) refuse('bigger'); return; }
        if (st.airChain + st.queue.length >= CHAIN.PER_AIR) { if (TRICK.FILL) refuse('chain'); else flourish('chain'); return; }
        if (TRICK.FILL && !st.queue.length) resize(a, Math.min((a.endAt ?? r.time) - r.time, (left - descent()) / 2));
        st.queue.push({ dir, thrown });
        if (a.progress / a.target >= TRICK.HURRY_AT) a.hurry = true;
        emit({ type: 'trick-queued', dir, queued: st.queue.length });
        return;
      }
      if (a && !a.done) { a.done = true; st.completedAt = r.time; } // a shifty gives way at once (its twist plays on)
      startFlick(dir, left, thrown);
    },
    /**
     * Air plan G1: a tap in the air grabs. `place` { row, col } picks the grab (grabOf, mirrored riding switch) and it
     * is held by itself (counting as the hold: a spin tucks and may grow to its tier's cap) until release(), the
     * AUTO_LEVEL or the landing. A second latch in another quarter changes the grab; AIRFLOW.MAX_GRABS in all.
     * `peaked`: the tap was near the top of the air (the grab's base x PEAK_MUL and the style mark).
     */
    grabLatch(place, { peaked = false, air = Infinity } = {}) {
      // Throw and Hold (B6): `place.stick` is the left thumb's tap, swipe or press (stickGrab); a swiped or pressed grab
      // is `held` (it lets go when the thumb lifts, and tweaks after TWEAK_AFTER), a tap's is latched to the landing
      const stick = place && place.stick ? place.stick : null;
      // (air moves rebuild) the Shredders air: the somersault off the lip, then their grab chart
      let alias = null;
      if (shredOn() && stick && stick !== 'tap') {
        if (!place.lb && (stick === 'left' || stick === 'right') && !shred.state.flicked && (r.airTime || 0) <= ROLL_WINDOW + 1e-9) {
          st.shredFlick = `roll-${stick}`; const L = shred.flick(stick, { roll: true });
          emit({ type: 'shred-flick', dir: stick, roll: true, takeoff: L && L.name });
          return false;
        }
        if (stick === 'press') return false; // (their one-hand "Air", a button with the stick centred, has no shape here)
        const c = shredStickGrab(stick, !!place.lb, !st.switchAtTakeoff);
        if (!c) return false;
        alias = c.alias; st.grabV = c.v;
        if (st.latched && st.latched.grab === c.grab && st.alias === alias) return false;
      }
      // (flashier tricks) the tap's grab is picked for the air once and kept for its regrabs, so a second tap is the same grab
      let grab = stick && shredOn() && stick !== 'tap' ? shredStickGrab(stick, !!place.lb, !st.switchAtTakeoff).grab : stick ? stickGrab(stick, !st.switchAtTakeoff) : grabOf(null, place, !st.switchAtTakeoff);
      if (stick === 'tap' && CONTROLS.AUTO_GRAB) { if (!st.autoGrab) st.autoGrab = auto.pick(air); grab = st.autoGrab; }
      if (st.latched && st.latched.grab === grab) return false;
      // (slice 2) AIRFLOW.MAX_GRABS different grabs an air: the ones that counted (held GRAB_MIN), with the one on now if
      // it has; the same grab again is never refused (its time adds to its first entry, closeGrab)
      const done = st.list.filter((t) => t.kind === 'grab');
      const onNow = st.grabHeld && st.grabT >= TRICK.GRAB_MIN && !done.some((t) => t.grab === st.grab) ? 1 : 0;
      const again = done.some((t) => t.grab === grab) || (st.grabHeld && st.grab === grab);
      if (!again && done.length + onNow >= AIRFLOW.MAX_GRABS) { if (TRICK.FILL) refuse('grab'); return false; }
      dartEnd(); // (slice 2) a grab asked while stretched wins: the stretch ends
      if (st.latched || st.grabHeld) { api.closeGrab(); st.grabBlend = Math.min(st.grabBlend, 0.6); }
      st.two = false; st.twoRefused = null;
      st.latches++;
      st.latched = stick ? { grab, peaked, held: stick !== 'tap' } : { grab, peaked };
      st.alias = shredOn() ? alias : null; st.tweakAsk = false;
      st.grab = grab; st.grabOn = true;
      if (!TRICK.FILL) st.flickHold = true; // the latch is the hold for going bigger (A2, decision 7: no longer)
      emit({ type: 'grab-latch', grab, name: grabLabel(grab, false, false, st.alias), peaked, n: st.latches, place: place && !stick ? { row: place.row, col: place.col } : null, ...(stick ? { stick } : {}) });
      return true;
    },
    /**
     * Throw and Hold (B5): the winding thumb turned another half circle (yaw) or full circle (pitch): the turning trick on
     * that axis goes bigger if it fits; if not, the soft tick once for that trick (never a bail).
     */
    wind(axis, left) {
      if (shredOn()) return;
      const a = st.active;
      if (!st.throw || !a || a.done || a.kind === 'shifty' || a.checked || a.axis !== axis) return;
      dartEnd(); // (slice 2) winding ends a stretch
      if (!bigger(a, left) && !a.windRefused) { a.windRefused = true; refuse('bigger'); }
    },
    /** Air plan G1: let a latched grab go (the landing tap); the grab closes as it blends out. */
    release() { if (st.latched) { st.closingPeaked = st.latched.peaked; st.latched = null; st.grabOn = false; st.letGoAt = r.time; emit({ type: 'grab-release' }); } },
    /**
     * Slice 2: the other thumb's tap or still press with a grab on: the second hand. The grab changes in place to its
     * two-hand name (AIRFLOW.TWO_HAND_INTO), the hold clock runs on and no grab is used up; it stays until the grab ends.
     * A grab with no two-hand form gets the soft tick once. Returns true when the touch was the second hand's (also when
     * it changed nothing), false with no grab on.
     */
    grabTwo() {
      if (!st.grab || !(st.latched || (st.grabOn && st.grabBlend >= 0.5))) return false;
      if (st.two) return true;
      // (air moves rebuild) Shredders: both buttons with the stick up are the Bloody Dracula, down the Rocket Air, else the
      // Double Hander [code]; our two-hand shapes grow from the tail, nose and indy holds, so the first hand moves there
      if (shredOn()) { st.grab = st.grabV === 'up' ? 'tail' : st.grabV === 'down' ? 'nose' : 'indy'; st.alias = null; if (st.latched) st.latched.grab = st.grab; }
      const into = AIRFLOW.TWO_HAND_INTO[st.grab];
      if (!into) { if (st.twoRefused !== st.grab) { st.twoRefused = st.grab; refuse('hand'); } return true; }
      st.two = true;
      emit({ type: 'grab-two', grab: into, from: st.grab, name: grabLabel(st.grab, false, true) });
      return true;
    },
    /** Slice 2: the throw thumb's still press went down (true: the lawn dart is asked for) or lifted (false: the tuck). */
    /** (air moves rebuild) the hold thumb dragged on past its grab: the tweak, in the Shredders air */
    tweak() { if (shred && st.grab && (st.latched || st.grabHeld)) { if (!st.tweakAsk) emit({ type: 'grab-tweak', grab: st.grab }); st.tweakAsk = true; } },
    stretch(on) { if (shredOn()) return; if (on) { st.dartWant = true; st.dartRefused = false; } else dartEnd(); },
    /** A tap in the air: a shifty, or a flourish (the same twist) while a trick is turning. */
    tap(left) {
      if (TRICK.FILL) return; // A2 (decision 9): a shifty is only the opposite flick; a tap in the air grabs or lands
      const a = st.active;
      if (a && !a.done) { flourish(a.kind); return; }
      shifty(left);
    },
    /**
     * Physics audit C.4: a smack (the body hit a solid object in the air). The trick turning is cancelled (not
     * scored), the buffered flicks dropped and the body levelled to the nearest flat pose, so the landing grades
     * at worst SKETCHY and never bails; the chain drops a step. Returns true when a trick was cancelled.
     */
    smack() {
      if (shredOn()) shred.smack(); // (the body's spin stops; the restore levels it) [ours]
      const a = st.active;
      const cancelled = !!(a && !a.done && a.kind !== 'shifty');
      if (cancelled) { st.list = st.list.filter((t) => t !== a); st.active = null; }
      st.dart = null; st.dartWant = false; // (slice 2) a stretch ends with the trick, unscored
      st.queue = [];
      st.yaw = Math.round(st.yaw / PI) * PI; st.pitch = Math.round(st.pitch / (2 * PI)) * 2 * PI; st.tilt = 0;
      api.dropChain();
      return cancelled;
    },
    /** Advance the air: rotation, holds, grabs and the auto level. */
    /**
     * Rails 2 (a hop onto a rail): a swipe turns the board a quarter, `sign` -1 (left) or +1 (right). More swipes add quarters, one the other way turns back at once (from
     * where the board is). The board's yaw eases to its goal at QUARTER_RATE, so the view shows it and the rail lock reads it. Never refused, never a SHIFTY.
     */
    quarter(sign) {
      if (st.qGoal === null || st.qGoal === undefined) st.qGoal = st.yaw;
      st.qGoal += sign * PI / 2;
      emit({ type: 'quarter-turn', dir: sign < 0 ? 'left' : 'right', goal: st.qGoal });
      return st.qGoal;
    },
    /**
     * Rails 2, leaving a rail: the board starts the air at `rel` (radians off facing along the travel, -90 to +90 degrees) and turns to a square landing: back to 0 with no swipe,
     * with a swipe (`sign`) to the first half turn in that direction (90 or 180 degrees). A late swipe up to 0.1 s after the take-off calls this again (exitSpin).
     */
    exitYaw(rel, sign = 0) {
      st.yaw = rel; st.exitRel = rel; st.qGoal = rel; // (the goal is set just below)
      api.exitSpin(sign);
    },
    exitSpin(sign) {
      const rel = st.exitRel || 0;
      st.qGoal = !sign ? 0 : sign > 0 ? (rel < -1e-3 ? 0 : PI) : (rel > 1e-3 ? 0 : -PI);
      if (sign) emit({ type: 'rail-out', dir: sign < 0 ? 'left' : 'right', degrees: Math.round(Math.abs(st.qGoal - rel) * 180 / PI) });
    },
    /** More half turns in an exit air (a swipe in the air adds a half turn so the board still lands square). */
    exitMore(sign) { if (st.qGoal === null || st.qGoal === undefined) st.qGoal = st.yaw; st.qGoal += sign * PI; return st.qGoal; },
    /** The quarters still to turn (radians, signed), 0 when none. */
    quarterLeft() { return st.qGoal === null || st.qGoal === undefined ? 0 : st.qGoal - st.yaw; },
    step(dt, { hold = false, grab = null, left = Infinity } = {}) {
      if (shredOn()) { shred.step(realTime(dt), { hold, assist: SHRED_AIR.ASSIST !== false, ttl: realTime(left), grab: shredGrabJob(), tweak: !!st.tweakAsk }); shredSync(realTime(dt)); } // (their seconds are real ones)
      const a = st.active;
      if (st.qGoal !== null && st.qGoal !== undefined) {
        // (paced to finish 0.05 s before the lock, between QUARTER_RATE_MIN and QUARTER_RATE_MAX rad/s; what does not fit finishes on the rail)
        const d = st.qGoal - st.yaw, need = Math.abs(d) / Math.max(0.05, left - 0.05);
        const rate = clamp(Math.max(need, 8.7), 8.7, 12.6);
        st.yaw += clamp(d, -rate * dt, rate * dt);
      }
      // air plan G1: a latched grab is a hold of its own grab, and the hold after a flick (it goes bigger)
      const finger = hold;
      if (shredOn()) hold = false; // (air moves rebuild) in the Shredders air a held finger is the stick (the tuck), never a grab
      if (st.latched) { hold = true; grab = st.latched.grab; if (!TRICK.FILL) st.flickHold = true; }
      // controls fix: the hold after a flick begins HOLD_MS after it, so it counts as the flick's hold within
      // FLICK_HOLD_WINDOW (it used to need the hold on the same step as the flick, which a finger never gives)
      // (A2: with a latch only a held finger goes bigger)
      const held = TRICK.FILL ? finger : hold;
      if (!held) st.flickHold = false;
      else if (st.latched && !TRICK.FILL) st.flickHold = true;
      else if (!st.flickHold && r.time - st.flickAt <= TRICK.FLICK_HOLD_WINDOW + 1e-9) st.flickHold = true;
      if (a && !a.done) {
        if (a.kind === 'shifty') {
          a.t += dt;
          if (a.t >= a.dur) { a.done = true; st.completedAt = r.time; emit({ type: 'trick-done', name: 'SHIFTY' }); }
        } else {
          if (TRICK.FILL && held && st.flickHold && !st.queue.length && !a.checked) {
            // A2: a held finger goes bigger: every half turn (flip) that fits by the trick's end at the hold pace is
            // added, and the turn speeds up to it smoothly (HOLD_RAMP), to end where it was sized to end
            const { spin: S, flip: F } = pm();
            const pace = a.kind === 'flip' ? (2 * PI) / Math.max(TRICK.HOLD_FLIP_TIME_FILL / F, shredFlip()) : Math.min((a.tier ? a.tier.hold : TRICK.HOLD_SPIN_RATE) * S, TRICK.PACE_HOLD * S);
            const until = a.kind === 'flip' ? left - descent() : Math.min((a.endAt ?? r.time) - r.time, left - descent());
            if (until > 0.05) {
              const tier = a.tier || SET.TIERS[SET.TIERS.length - 1], unit = a.kind === 'flip' ? 2 * PI : PI;
              const most = a.kind === 'flip' ? tier.flips * 2 * PI : Math.min(TRICK.SPIN_MAX_HALVES, tier.halves) * PI;
              while (a.target + unit <= most + 1e-6 && (remaining(a) + unit) / until <= pace) {
                a.target += unit;
                growFlips(a); emit({ type: 'trick-extend', kind: a.kind, name: nameOf(a) });
              }
              const want = remaining(a) / until;
              a.rate = want > a.rate ? Math.min(want, a.rate + TRICK.HOLD_RAMP * S * dt) : Math.max(want, TRICK.FILL_RATE_MIN * S);
            }
          } else if (held && st.flickHold && !st.queue.length && !a.checked) {
            // holding after the flick: turn at the hold pace so more half turns (or flips) fit, adding them as they do
            a.rate = Math.max(a.rate, a.kind === 'flip' ? (2 * PI) / TRICK.HOLD_FLIP_TIME : a.tier ? a.tier.hold : TRICK.HOLD_SPIN_RATE);
            extend(a, left, false);
          }
          // (slice 2) the lawn dart: the still press asks, the gate says when (early: it waits; no: one soft tick)
          if (st.dartWant && !st.dart && !st.dartRefused) {
            const g = dartGate(a, left);
            if (g === 'ok') dartStart(a);
            else if (g === 'no' && dartKind(a)) { st.dartRefused = true; refuse('stretch'); }
          }
          // the landing is coming early: turn faster to finish, up to the rescue rate
          const rem = remaining(a);
          const until = left - 0.02;
          const RS = pm().spin; // (the rescue and the carry's ease scale with the spin pace)
          if (until > 0 && rem / until > a.rate) a.rate = Math.min(TRICK.SPIN_RATE_RESCUE * RS, rem / until);
          // a buffered flick waits: past HURRY_AT of the turn, finish within HURRY_TIME
          if (st.queue.length && !st.queue[0].calm && a.progress / a.target >= TRICK.HURRY_AT) a.hurry = true;
          if (a.hurry) a.rate = Math.max(a.rate, Math.min(TRICK.SPIN_RATE_RESCUE * RS, rem / TRICK.HURRY_TIME));
          // a chained trick's pace (re-sized for the next, or carried from the last) eases toward its rate (SPIN_ACCEL), save
          // when the landing needs it now; the hold's own ramp (HOLD_RAMP) sets it as before
          if (!a.eased || a.w === undefined || until < TRICK.CARRY_RESCUE) a.w = a.rate;
          else a.w += clamp(a.rate - a.w, -TRICK.SPIN_ACCEL * RS * dt, TRICK.SPIN_ACCEL * RS * dt);
          const dz = st.dart && st.dart.a === a ? st.dart : null;
          if (dz && !dz.out) {
            // held open: the pace eases down to STRETCH_PACE of the turn's own. The tuck is forced at STRETCH_FORCE of
            // the turn, when a later let-go could not end it on time under SNAP_MAX, or when the landing hurries it
            dz.k = Math.max(TRICK.STRETCH_PACE, dz.k - (1 - TRICK.STRETCH_PACE) * dt / TRICK.STRETCH_IN);
            a.dartT = (a.dartT || 0) + dt;
            if (!a.dartSaid && a.dartT >= TRICK.STRETCH_MIN - 1e-9) { a.dartSaid = true; emit({ type: 'lawn-dart', kind: a.kind, name: `${nameOf(a)} + LAWN DART` }); }
            const w0 = a.rate * dz.k;
            if (!st.dartWant || a.rate > dz.base + 1e-9 || a.hurry || a.progress / a.target >= TRICK.STRETCH_FORCE
              || dartOutPace(rem - w0 * dt, dz.end - r.time - dt, w0) >= TRICK.SNAP_MAX * dz.base) dartEnd();
            else a.w = w0;
          }
          if (dz && dz.out) {
            // the tuck: the pace eases over STRETCH_OUT to the one that ends the turn where it was planned to end
            const o = dz.out; o.t += dt;
            const u = Math.min(1, o.t / TRICK.STRETCH_OUT);
            a.w = o.w0 + (o.w1 - o.w0) * u;
            if (a.rate > dz.base + 1e-9) a.w = Math.max(a.w, a.rate);
            if (u >= 1) { a.rate = Math.max(a.rate, o.w1); a.w = a.rate; st.dart = null; }
          }
          const d = Math.min(rem, a.w * dt);
          a.progress += d;
          if (a.kind === 'flip') st.pitch += a.sign * d;
          else st.yaw += a.sign * d;
          if (a.kind === 'cork' || a.kind === 'rodeo') {
            // (a spin that became a cork mid-air tilts from where it was: corkFrom)
            const c0 = a.corkFrom || 0;
            st.tilt = (a.kind === 'cork' ? 1 : -1) * TRICK.CORK_TILT * Math.sin(PI * clamp((a.progress - c0) / (a.target - c0), 0, 1));
          }
          // flashier tricks (PLAN.md 2.4): fill the air. A single flip about to end with more than FILL_SPARE s of dead air before
          // the descent, nothing waiting and a tier that allows two (a pop: owner decision 4) carries on into a second flip, sized
          // to end at the descent (never slower than FILL_FLIP_MAX). Decided at the end, so up-then-left and up-again still work.
          if (TRICK.FILL && TRICK.FILL_DOUBLE && a.kind === 'flip' && !a.filled && !a.checked && !st.queue.length && !st.dart
            && a.target <= 2 * PI + 1e-6 && (a.tier?.flips ?? 1) >= 2 && a.w > 0 && a.target - a.progress <= a.w * TRICK.FILL_DECIDE) {
            a.filled = true;
            const r0 = Math.max(0, a.target - a.progress), t0 = r0 / a.w, spare = left - descent() - t0;
            if (spare >= Math.max(TRICK.FILL_SPARE, TRICK.FLIP_MIN, shredFlip())) { // (Shredders parity: the second flip at no more than their top rate)
              a.target += 2 * PI;
              a.rate = (r0 + 2 * PI) / (t0 + Math.min(spare, TRICK.FILL_FLIP_MAX));
              growFlips(a); emit({ type: 'trick-extend', kind: a.kind, name: nameOf(a), fill: true });
            }
          }
          if (a.progress >= a.target - 1e-6) {
            a.done = true; st.tilt = 0; st.completedAt = r.time; st.lastRot = a;
            if (st.dart && st.dart.a === a) st.dart = null;
            emit({ type: 'trick-done', name: nameOf(a) });
          }
        }
      }
      // a buffered flick starts the moment the trick before it is done
      if (st.queue.length && (!st.active || st.active.done)) {
        const q = st.queue[0];
        // (a flick waiting for the other axis starts AXIS_GAP s after the rotation before it ended, never in the descent)
        if (!q.calm) { st.queue.shift(); startFlick(q.dir, left, q.thrown); }
        else if (left < descent()) { st.queue.shift(); refuse('axis'); }
        else if (st.completedAt === null || r.time - st.completedAt >= TRICK.AXIS_GAP - 1e-9) { st.queue.shift(); startFlick(q.dir, left, q.thrown); }
      }
      // shifty twist (also the flourish): out fast, held, and back over its time
      if (st.shiftyT >= 0) {
        st.shiftyT += dt;
        const k = st.shiftyT / (st.shiftyDur || TRICK.SHIFTY_TIME);
        const env = k < 0.25 ? Math.sin((PI / 2) * (k / 0.25)) : k < 0.6 ? 1 : k < 1 ? Math.cos((PI / 2) * ((k - 0.6) / 0.4)) : 0;
        st.shifty = st.shiftySign * TRICK.SHIFTY_AMP * env;
        if (k >= 1) { st.shiftyT = -1; st.shifty = 0; }
      }
      // grabs: blend in while held, out when released or AUTO_LEVEL before the landing
      // (slice 2) the sim holds the grab while the latch or the finger does (not the AUTO_LEVEL: the hand shown stays to
      // the landing as before); from the let-go on the view's grab is null, so the hand shown lets go in the air
      if (st.grabOn && !hold) st.letGoAt = r.time;
      st.grabOn = hold;
      const want = hold && left > TRICK.AUTO_LEVEL;
      if (want) {
        // controls fix: the grab follows the drag while held (drag up for a method after holding an indy)
        if (st.grabBlend < 0.5 || !st.grab || (grab && grab !== st.grab)) st.grab = grab || st.grab || 'indy';
        st.grabBlend = Math.min(1, st.grabBlend + dt / TRICK.GRAB_BLEND);
        if (st.grabBlend > 0.5) {
          st.grabT += dt; st.grabHeld = true;
          if (st.active && !st.active.done && st.active.kind !== 'shifty') st.grabOverlap = (st.grabOverlap || 0) + dt;
        }
      } else {
        st.grabBlend = Math.max(0, st.grabBlend - dt / TRICK.GRAB_BLEND);
        if (st.grabHeld && st.grabBlend < 0.5) api.closeGrab(hold); // (hold still on: the AUTO_LEVEL let it go, not the player)
      }
    },
    closeGrab(auto = false) {
      if (!st.grabHeld) return;
      // (two-thumb bot test, 9 Dec) a grab the AUTO_LEVEL lets go (the thumb still on it) counts however brief: latched
      // late on a short air it was on screen, and the player did nothing wrong. A tap or flick that ends it still needs GRAB_MIN
      if (st.grabT < TRICK.GRAB_MIN && !(auto && st.grabT > 0)) { st.grabHeld = false; st.grabT = 0; st.two = false; return; } // too brief to count (a tap or flick ended it)
      // (air moves rebuild) Shredders tweaks only on a twist the player puts in (TweakValue >= 0.2, about 20 degrees [code]):
      // the hold thumb dragged on past the grab (tweak()) [ours]; never by time
      const tweaked = shred ? !!st.tweakAsk && st.grabT >= TRICK.GRAB_MIN : st.grabT >= TRICK.TWEAK_AFTER;
      const peaked = !!(st.latched && st.latched.peaked && st.latched.grab === st.grab) || !!st.closingPeaked;
      st.closingPeaked = false;
      // (slice 2) the same grab again this air: no second entry, its time adds to the first (tweaked or two-hand if
      // either hold was); a new grab: its own entry
      let g = st.list.find((t) => t.kind === 'grab' && t.grab === st.grab && (t.alias || null) === (st.alias || null));
      if (g) { g.time += st.grabT; g.tweaked = g.tweaked || tweaked; g.two = g.two || st.two; if (peaked) g.peaked = true; g.name = grabLabel(g.grab, g.tweaked, g.two, g.two ? null : g.alias); }
      else { g = { kind: 'grab', grab: st.grab, alias: st.alias || null, time: st.grabT, tweaked, two: st.two, done: true, mult: chainMul(), name: grabLabel(st.grab, tweaked, st.two, st.two ? null : st.alias), ...(peaked ? { peaked: true } : {}) }; st.list.push(g); }
      emit({ type: 'grab', name: g.name, time: g.time });
      st.grabHeld = false; st.grabT = 0; st.two = false;
    },
    /**
     * The landing (on snow, a box or a rail): snap to the nearest flat pose and report how unfinished the rotation
     * was (e: 0 finished .. 1 for 90 degrees or more off), how early the last trick ended, the switch flip, and
     * this air's tricks with their base points.
     */
    /**
     * The landing (a touchdown or a rail lock). `opts.on` (trick-depth stage 1, a rail lock): { stance } the stance
     * locked into. The last spin of the air is then a spin ON, with the quarter credit when the stance is a slide on
     * the spin's side, and the landing error is measured against the across-the-rail pose as well (a spin caught a
     * quarter short of a half turn while leaning into the slide is CLEAN).
     */
    land(opts = {}) {
      api.closeGrab();
      const shredLanded = shredOn();
      if (shredLanded) shredLand();
      let yawRes = st.yaw - Math.round(st.yaw / PI) * PI;
      const onCol = opts.on ? columnOf(opts.on.stance || '5050') : 0;
      if (onCol) {
        const q = st.yaw - (Math.round((st.yaw - PI / 2) / PI) * PI + PI / 2);
        if (Math.abs(q) < Math.abs(yawRes)) yawRes = q;
      }
      const pitchRes = st.pitch - Math.round(st.pitch / (2 * PI)) * 2 * PI;
      // ?air=shred: their LandAnalyzer grades the lean and tilt only; the twist (yaw) just picks regular or switch and
      // LandRotationUpdater turns the board straight over 0.3 s [code: W4 section 5]. A perfect landing still needs the
      // board within acos(0.9) = 25.8 degrees of straight (EvalPerfectLanding |flatFwd.z| > 0.9)
      const off = shredLanded ? Math.max(Math.abs(pitchRes), Math.abs(st.tilt)) : Math.max(Math.abs(yawRes), Math.abs(pitchRes), Math.abs(st.tilt));
      let e = clamp(off / (PI / 2), 0, 1);
      if (shredLanded && Math.abs(yawRes) > Math.acos(0.9)) e = Math.max(e, AIR.PERFECT_E);
      const halfTurns = Math.round(st.yaw / PI);
      const switched = Math.abs(halfTurns) % 2 === 1;
      const a = st.active;
      const unfinished = a && !a.done && a.kind !== 'shifty';
      const endedEarly = st.list.length === 0 ? 0 : unfinished ? 0 : st.completedAt === null ? 0 : r.time - st.completedAt;
      // this air's tricks, sized by what was turned (a snapped spin counts the half turns it reached)
      const tricks = [];
      // (slice 2) a lawn dart held STRETCH_MIN or longer in a turn that landed: its own entry after the turn's
      const dart = (t, m) => { if ((t.dartT || 0) >= TRICK.STRETCH_MIN - 1e-9) tricks.push({ name: 'LAWN DART', family: 'other', base: SCORE.LAWN_DART * Math.min(1, t.dartT / TRICK.STRETCH_FULL), mult: m, time: t.dartT }); };
      for (const t of st.list) {
        const m = t.mult || 1;
        if (t.kind === 'shifty') { tricks.push({ name: 'SHIFTY', family: 'other', base: SCORE.SHIFTY, mult: m }); continue; }
        if (t.kind === 'grab') {
          tricks.push({ name: t.name, family: 'grab', base: (SCORE.GRAB + SCORE.GRAB_PER_S * t.time) * (t.tweaked ? SCORE.TWEAK_MUL : 1) * (t.peaked ? AIRFLOW.PEAK_MUL : 1) * (t.two ? SCORE.TWO_HAND_MUL : 1), mult: m, time: t.time, ...(t.peaked ? { peaked: true } : {}) });
          continue;
        }
        if (t.kind === 'flip') {
          const flips = Math.max(t.progress >= PI ? 1 : 0, Math.round(t.progress / (2 * PI)));
          if (!flips) { tricks.push({ name: 'SHIFTY', family: 'other', base: SCORE.SHIFTY, mult: m }); continue; }
          const tt = { ...t, target: flips * 2 * PI };
          tricks.push({ name: nameOf(tt), family: 'flip', base: SCORE.FLIP * flips, mult: m });
          dart(t, m);
          continue;
        }
        const halves = Math.round(t.progress / PI);
        if (!halves) { tricks.push({ name: 'SHIFTY', family: 'other', base: SCORE.SHIFTY, mult: m }); continue; }
        const tt = { ...t, target: halves * PI };
        const corked = (t.kind === 'cork' || t.kind === 'rodeo') && halves >= 2;
        if (!corked) tt.kind = 'spin';
        const hw = (t.hard ? SET.HARDWAY_MUL : 1) * (t.alley ? SET.ALLEY_MUL : 1);
        tricks.push({ name: nameOf(tt), family: corked ? 'flip' : 'spin', base: (SCORE.SPIN_HALF * halves + (corked ? SCORE.CORK_BONUS * corkFlipsOf(t) : 0)) * hw, mult: m, side: t.sign < 0 ? 'left' : 'right', ...(t.tier ? { tier: t.tier.name } : {}), ...(t.hard ? { hard: true } : {}), ...(t.alley ? { alley: true } : {}) });
        if (corked) dart(t, m);
      }
      // trick-depth stage 1: spin OUT (the first spin of an air popped off a rail) and spin ON (the last spin of an
      // air that locks onto a rail): (spin + quarter) x ON_OUT_MUL + pretzel (FABLE-TRICK-DEPTH-PLAN 3.1)
      const railName = (tr, o) => {
        const n = spinName(tr.name, { ...o, side: tr.side });
        tr.name = n.name;
        tr.base = (tr.base + (n.quarter ? JIB.QUARTER : 0)) * JIB.ON_OUT_MUL + (n.pretzel ? JIB.PRETZEL : 0);
        if (n.quarter) tr.quarter = true;
        if (n.pretzel) tr.pretzel = true;
        return n;
      };
      const spins = tricks.filter((tr) => tr.family === 'spin'); // flat spins (a cork off a rail keeps its own name)
      let onSide = null;
      if (st.out && spins.length) { const tr = spins[0]; railName(tr, { out: true, stance: st.out.stance, onSide: st.out.onSide }); tr.out = true; }
      if (opts.on && spins.length && !(st.out && spins.length === 1)) { const tr = spins[spins.length - 1]; railName(tr, { on: true, stance: opts.on.stance }); tr.on = true; onSide = tr.side; }
      // grabs always fit; finished and absorbed count the rotations and shifties
      const turned = st.list.filter((t) => t.kind !== 'grab');
      const finished = turned.filter((t) => t.done).length;
      const absorbed = turned.length - finished;
      st.snap = { yaw: yawRes, pitch: pitchRes, tilt: st.tilt, t: 0 };
      st.active = null; st.list = []; st.yaw = st.pitch = st.tilt = 0; st.grabBlend = 0; st.grab = null; st.qGoal = null;
      st.shiftyT = -1; st.shifty = 0; st.queue = []; st.out = null; st.latched = null; st.closingPeaked = false;
      st.grabOn = false; st.two = false; st.dart = null; st.dartWant = false; // (slice 2)
      // yawOff: the board's yaw to its travel at touch-down, radians, signed: plus is turned LEFT (the pose animator's landLeft / landRight)
      return { e, yawOff: -yawRes, endedEarly, switched, tricks, finished, absorbed, onSide, overlap: st.grabOverlap || 0 };
    },
    /** Fun pass 1d: the chain multiplier now, a rough landing's step down, and the reset when a line banks. */
    chainMul,
    /** Control review L1: a STOMP raises the chain a step (never past CHAIN.MAX_STEPS). */
    bumpChain() { if (st.chain < CHAIN.MAX_STEPS) { st.chain++; emit({ type: 'chain', steps: st.chain, mult: chainMul() }); } },
    dropChain() { if (st.chain > 0) { st.chain--; emit({ type: 'chain', steps: st.chain, mult: chainMul(), drop: true }); } },
    resetChain() { if (st.chain > 0) { st.chain = 0; emit({ type: 'chain', steps: 0, mult: 1, reset: true }); } },
    /** On the ground: the landing snap blends the leftover rotation to zero over LAND_SNAP. */
    ground(dt, snapTime) {
      if (!st.snap) return;
      st.snap.t += dt;
      if (st.snap.t >= snapTime) st.snap = null;
    },
    /** The rotation now (radians): { yaw, pitch, tilt, shifty, grab, grabBlend, active, sign, target, progress }. */
    view() {
      let { yaw, pitch, tilt } = st;
      if (st.snap) {
        const k = 1 - clamp(st.snap.t / 0.12, 0, 1);
        yaw = st.snap.yaw * k; pitch = st.snap.pitch * k; tilt = st.snap.tilt * k;
      }
      // target and progress (radians) of the trick turning now, for the view's rotation filter (read-only)
      const a = st.active && !st.active.done ? st.active : null;
      // (slice 2) grab: null from the let-go on; two: the second hand is on; stretch: a turn is held open (the lawn dart)
      return { yaw, pitch, tilt, shifty: st.shifty, grab: st.grabOn ? st.grab : null, two: st.grabOn && st.two, stretch: !!(st.dart && !st.dart.out), grabBlend: st.grabBlend, grabT: st.grabT, active: a ? a.kind : null, sign: st.active ? st.active.sign || 0 : 0, queued: st.queue.length,
        target: a ? a.target : 0, progress: a ? a.progress : 0, latched: !!st.latched,
        flips: a && (a.kind === 'cork' || a.kind === 'rodeo') && TRICK.CORK_FLIPS ? a.flips || 1 : 0, corkFrom: a ? a.corkFrom || 0 : 0, roll: !!(a && a.kind === 'flip' && a.roll),
        // (Shredders pace) the turn's whole length in real s, for the view's MOI pace (trickPose shredPace)
        dur: a && a.endAt != null && a.startAt != null ? realTime(a.endAt - a.startAt) : 0,
        // ?air=shred: the board's rotation in the rider's frame (x toes, y up, z tail: jump space with z flipped), the body's
        // rate (deg/s) and their followed pose as our channels
        ...(shredOn() ? { shred: { q: [-shred.state.rot[0], -shred.state.rot[1], shred.state.rot[2], shred.state.rot[3]], omega: Math.hypot(shred.state.av.x, shred.state.av.y, shred.state.av.z), held: !!shred.state.held, job: shred.state.job, pose: channelsOf(shred.state.pose, shredPose) } } : {}) };
    },
  };
  return api;
}

