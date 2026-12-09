// Move variants, slice 5: the measures the rail and ground sub-branches are held to (tests/slice5Variants.test.mjs).
// tests/jank.mjs's J rows are measured in the air; these are the same quantities over a rail or a press.
import { runScenario } from './jank.mjs';
import { runS5 } from './slice5Scenarios.mjs';
import { createPoseAnim } from '../src/render/poseAnim/index.js';
import { createVariantPicker } from '../src/render/poseAnim/variants.js';
import { JIB_VARIANTS, jibMoveOf } from '../src/render/poseAnim/variantsJib.js';

const DEG = 180 / Math.PI;
const SKIP = new Set(['board', 'nose', 'tail', 'root']);
const qang = (a, b, o) => { const d = Math.abs(a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3]); return 2 * Math.acos(Math.min(1, d)) * DEG; };
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The window a sub-branch's move is on screen in a run: 'rail' (the grind), 'press' (press or butter phase), 'off' (the 0.35 s after the take-off that ends it). */
export function windowOf(run, kind) {
  const F = run.frames;
  if (kind === 'rail') return F.map((f, i) => (f.mode === 'GRIND' ? i : -1)).filter((i) => i >= 0);
  if (kind === 'press') return F.map((f, i) => (f.pa.ph === 'press' || f.pa.ph === 'butter' ? i : -1)).filter((i) => i >= 0);
  // the take-off that ends the rail or the press
  let k = -1;
  for (let i = 1; i < F.length; i++) if (F[i].mode === 'AIR' && F[i - 1].mode !== 'AIR' && (F[i - 1].mode === 'GRIND' || F[i - 1].pa.ph === 'press' || F[i - 1].pa.ph === 'butter' || F[i - 1].pa.ph === 'windup')) k = i;
  const out = [];
  for (let i = k; k >= 0 && i < F.length && F[i].t < F[k].t + 0.35; i++) out.push(i);
  return out;
}

/**
 * One id forced through a scenario. Returns the run, the ids that fired, and over the window `kind`:
 * G3 (deg: the most a bone turns in a frame), G4 (cm: the most a landmark moves in a frame, body space), G8 (m: the
 * shortest hip-to-ankle), G8max (the longest), G9thigh / G9arm (deg: twist), G14 (cm: ankle off its binding).
 */
export function forcedJib(sc, id, kind) {
  const ids = new Set();
  // the library limited to the id's own move: a forced picker still rolls the seeded pick for every other move, and
  // another move's sub-branch on the same rail would be measured as this one's
  const mv = id === 'main' ? null : jibMoveOf(id);
  const anim = createPoseAnim({ variants: createVariantPicker({ force: id, ...(mv ? { lib: { [mv]: JIB_VARIANTS[mv] } } : {}) }) });
  const run = runS5(runScenario, sc, { anim, onFrame: (pose, r, a) => { const v = a.info.variants; for (const k of ['railOn', 'rail', 'railOff', 'press', 'butter', 'pressOff']) if (v && v[k]) ids.add(v[k]); } });
  const F = run.frames, W = windowOf(run, kind), B = run.bones;
  const m = { G3: 0, G4: 0, G8: Infinity, G8max: 0, G9thigh: 0, G9arm: 0, G14: 0, n: W.length };
  for (const i of W) {
    const f = F[i], a = F[i - 1];
    if (a && W.includes(i - 1)) {
      for (let k = 0; k < B.length; k++) if (!SKIP.has(B[k])) m.G3 = Math.max(m.G3, qang(a.q, f.q, k * 4));
      for (const k of Object.keys(f.body)) m.G4 = Math.max(m.G4, dist3(a.body[k], f.body[k]) * 100);
    }
    m.G8 = Math.min(m.G8, f.leg.L, f.leg.R); m.G8max = Math.max(m.G8max, f.leg.L, f.leg.R);
    m.G9thigh = Math.max(m.G9thigh, Math.abs(f.twist.hipL), Math.abs(f.twist.hipR));
    m.G9arm = Math.max(m.G9arm, Math.abs(f.twist.armL), Math.abs(f.twist.armR));
    if (!f.swapping) m.G14 = Math.max(m.G14, f.ankle * 100);
  }
  return { run, ids, m, W };
}

/** cm: how far the sub-branch's figure is from the main branch's at the same frame, at most, over the window (body space). */
export function apart(S, M) {
  let d = 0, board = 0;
  for (const i of S.W) {
    const a = S.run.frames[i], b = M.run.frames[i];
    if (!b) continue;
    for (const k of Object.keys(a.body)) { const x = dist3(a.body[k], b.body[k]) * 100; if (k === 'nose' || k === 'tail') board = Math.max(board, x); else d = Math.max(d, x); }
  }
  return { body: d, board };
}
/** The rows a jib sub-branch must hold: inside the limit, or no worse than its main branch plus the margin. */
export const G_ROWS = {
  G3: { lim: 15, more: 0.5 }, G4: { lim: 14, more: 0.5 }, G8: { lim: 0.34, more: -0.005, least: true }, G9thigh: { lim: 60, more: 2 }, G9arm: { lim: 75, more: 2 }, G14: { lim: 1, more: 0.1 },
};
export function badRows(S, M) {
  const bad = [];
  for (const [k, r] of Object.entries(G_ROWS)) {
    const ok = r.least ? S[k] >= r.lim || S[k] >= M[k] + r.more : S[k] <= r.lim || S[k] <= M[k] + r.more;
    if (!ok) bad.push(`${k} ${S[k].toFixed(2)} (main ${M[k].toFixed(2)})`);
  }
  return bad;
}

// ---- the bench: the pose animator driven directly with made-up rider states (as src/debug/riderSheet.js does), for the
// cases the main line has no window for: a drop onto a rail from a long air, a spin onto a rail
import { riderWorld, ankleWorld, qrot } from '../src/vendor/apex/ik.js';
import { TOY_REST } from '../src/vendor/apex/rig.js';
const BASE = { mode: 'RIDE', speed: 13, steer: 0, switch: false, grind: null, zone: false, press: false, airLeft: 0, paused: false };
const TRICK0 = { yaw: 0, pitch: 0, tilt: 0, shifty: 0, grab: null, grabBlend: 0, grabT: 0, active: null, sign: 0 };
/** min hip-to-ankle (m) of a pose */
export function legOf(pose) {
  const hp = [0, 0, 0], hq = [0, 0, 0, 1], hj = [0, 0, 0];
  riderWorld(pose, 'hips', hp, hq);
  let m = Infinity;
  for (const s of ['L', 'R']) { qrot(hq, TOY_REST[`hip${s}`], hj); const an = ankleWorld(pose, s); m = Math.min(m, Math.hypot(an[0] - hp[0] - hj[0], an[1] - hp[1] - hj[1], an[2] - hp[2] - hj[2])); }
  return m;
}
/**
 * An air of `air` s (spin: -1 | 1 a spin that way all through it), then a lock onto a rail in `style`, ridden `on` s.
 * Returns per frame on the rail { t, hipY, twist, leg, hLy, hRy } (the channels as shown), and the ids that fired.
 */
export function benchRailOn({ id = 'main', air = 1.2, spin = 0, style = '5050', on = 1.3, seed = 1, lib = null } = {}) {
  const P = createVariantPicker({ seed, ...(id ? { force: id } : {}), ...(lib ? { lib } : id && id !== 'main' ? { lib: { 'rail.on': JIB_VARIANTS['rail.on'] } } : {}) });
  const anim = createPoseAnim({ variants: P });
  const dt = 1 / 60, out = [];
  for (let t = 0; t < 0.5; t += dt) anim.update(dt, { ...BASE, trick: { ...TRICK0 } });
  anim.event({ type: 'takeoff', kind: 'pop', air });
  for (let t = 0; t < air; t += dt) anim.update(dt, { ...BASE, mode: 'AIR', airLeft: Math.max(0, air - t), trick: { ...TRICK0, ...(spin ? { active: 'spin', sign: spin, target: Math.PI, progress: Math.PI * t / air } : {}) } });
  anim.event({ type: 'grind', rail: 'X', shape: 'rail', how: 'air', speed: 13, miss: 0, loose: false });
  const picked = P.last['rail.on'];
  for (let t = 0; t < on; t += dt) {
    anim.update(dt, { ...BASE, mode: 'GRIND', grind: { kind: 'rail', style }, trick: { ...TRICK0 } });
    const c = anim.info.onCh;
    out.push({ t, hipY: c.hipY, twist: c.twist, leg: legOf(anim.pose), hLx: c.hLa, hRy: c.hRe });
  }
  return { frames: out, picked, info: anim.info.variants };
}
