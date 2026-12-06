// Fits each of Shredders' grabs (poses.js GRAB_BODY_RAW, from shredGrabData.js) to our figure so the grab hand reaches
// the board where their hand holds it (GRABS[g].grip) and the feet stand on the bindings: the least change of the
// board's centre and the torso (bend, lean, side, and the chest's twist off a spin) such that shoulder to grip is at
// most REACH x ARM, the hips at least LEG_MIN from the ankles (J8), the feet on their bindings and the thighs twisted
// under TWIST_MAX (J9); where our legs cannot, the board keeps as much of their turn as they can (w). Our figure has
// about 10 cm more between board and hips that does not fold, and a stiffer torso, so their pose as it is leaves the
// hand 20 to 40 cm short (PLAN-grab-reach.md). Also fits the spin variants (their turn of the hips, chest and board
// left to the spin). Writes src/render/poseAnim/shredGrabFit.js.
//   node tools/shredders/fit_grabs.mjs
import fs from 'node:fs';
import { Pose } from '../../src/vendor/apex/pose.js';
import { riderWorld, mountWorld, qrot, qinv } from '../../src/vendor/apex/ik.js';
import { createRiderAnim } from '../../src/render/riderAnim.js';
import { POSES, GRABS, GRAB_BODY_RAW } from '../../src/render/poseAnim/poses.js';
import { solvePose, gripOf } from '../../src/render/poseAnim/solve.js';
import { toArc, ARM } from '../../src/render/poseAnim/arms.js';
import { TOY_REST } from '../../src/vendor/apex/rig.js';
const REACH = 0.9, LEG_MIN = 0.37, TWIST_MAX = 46, TWIST_LAG = 50, D = 180 / Math.PI;
const ANG_MAX = 0.6, POS_MAX = 0.4, FOLD_MAX = 1.45; // rad: the chest never past level // the most the torso (rad) and the board's centre (m) move off theirs
const L = createRiderAnim().pose.L; const p = new Pose(L);
const W = (b) => { const P = [0, 0, 0], Q = [0, 0, 0, 1]; riderWorld(p, b, P, Q); return P; };
const M = (m) => { const P = [0, 0, 0], Q = [0, 0, 0, 1]; mountWorld(p, m, P, Q); return [P, Q]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(...a);
const arcs = (c) => { const a = {}; toArc('L', c.hLx, c.hLy, c.hLz, a); c.hLa = a.a; c.hLe = a.e; c.hLr = a.r; toArc('R', c.hRx, c.hRy, c.hRz, a); c.hRa = a.a; c.hRe = a.e; c.hRr = a.r; return c; };
// each foot's rest place on its binding, in the binding's frame (the ride)
solvePose(arcs({ ...POSES.RIDE }), p);
const rest = {};
for (const [f, m] of [['footL', 'bindFront'], ['footR', 'bindBack']]) { const [mp, mq] = M(m); rest[f] = qrot(qinv(mq, [0, 0, 0, 1]), sub(W(f), mp), [0, 0, 0]); }
function measure(c, G) {
  c.noPull = true; solvePose(c, p, G);
  let off = 0, leg = 9;
  for (const [f, m, h] of [['footL', 'bindFront', 'hipL'], ['footR', 'bindBack', 'hipR']]) {
    const [mp, mq] = M(m); const t = qrot(mq, rest[f], [0, 0, 0]);
    off = Math.max(off, len(sub(W(f), [mp[0] + t[0], mp[1] + t[1], mp[2] + t[2]]))); leg = Math.min(leg, len(sub(W(f), W(h))));
  }
  let tw = 0; // the thighs' twist about their length (J9)
  for (const [b, ch] of [['hipL', 'kneeL'], ['hipR', 'kneeR']]) {
    const o = L.index[b] * 4, a = TOY_REST[ch], l = Math.hypot(...a), q = p.q;
    let t = 2 * Math.atan2((q[o] * a[0] + q[o + 1] * a[1] + q[o + 2] * a[2]) / l, q[o + 3]) * D;
    while (t > 180) t -= 360; while (t < -180) t += 360; tw = Math.max(tw, Math.abs(t));
  }
  const cp = [0, 0, 0], cq = [0, 0, 0, 1]; riderWorld(p, 'chest', cp, cq); const so = qrot(cq, TOY_REST[`arm${G.hand}`], [0, 0, 0]);
  const gp = gripOf(p, G, [0, 0, 0]);
  return { off, leg, tw, need: len(sub([cp[0] + so[0], cp[1] + so[1], cp[2] + so[2]], gp)) / ARM, d: len(sub(W(`hand${G.hand}`), gp)) };
}
const POSV = new Set(['bX', 'bY', 'bZ']);
const WT = { bX: 1, bY: 1, bZ: 1, bend: 0.3, lean: 0.3, side: 0.3, twist: 0.2 };
function cost(c, base, G, vars, from) {
  const spinFit = !vars.includes('twist');
  const m = measure({ ...c }, G); let dev = 0; for (const k of vars) dev += ((c[k] - base[k]) * WT[k]) ** 2;
  let v = 300 * (Math.max(0, m.need - REACH) * ARM) ** 2 + 300 * Math.max(0, LEG_MIN - m.leg) ** 2 + 300 * m.off ** 2 + 0.2 * Math.max(0, m.tw - TWIST_MAX) ** 2 + dev;
  // a tweak is blended in from its hold: the hand must reach on the way too (the pose halfway between them)
  if (from) {
    const mid = {}; for (const k in c) mid[k] = typeof c[k] === 'number' && typeof from[k] === 'number' ? (c[k] + from[k]) / 2 : c[k];
    const mm = measure(arcs(mid), G); v += 300 * (Math.max(0, mm.need - REACH - 0.04) * ARM) ** 2;
  }
  // in a spin the chest also opens to spot the travel (the look, up to half a radian either way): the thighs are not
  // twisted over then either
  let lag = { tw: 0 }; if (spinFit) for (const d of [0.5, -0.5]) { const l = measure(arcs({ ...c, twist: c.twist + d }), G); if (l.tw > lag.tw) lag = l; }
  return { v, m };
}
function fit(base, G, vars, from) {
  const c = { ...base }; let best = cost(c, base, G, vars, from); let step = 0.02;
  for (let it = 0; it < 3000 && step > 2e-4; it++) {
    let moved = false;
    for (const k of vars) for (const s of [1, -1]) {
      const v = c[k] + s * step * (POSV.has(k) ? 1 : 2), lim = POSV.has(k) ? POS_MAX : ANG_MAX;
      if (Math.abs(v - base[k]) > lim) continue;
      const t = { ...c, [k]: v };
      // the torso never folds past level, or past theirs (past it the head looks back under the body: J35)
      if ((k === 'bend' || k === 'lean') && s > 0 && t.bend + t.lean > Math.max(base.bend + base.lean, FOLD_MAX)) continue;
      const r = cost(t, base, G, vars, from);
      if (r.v < best.v - 1e-10) { Object.assign(c, t); best = r; moved = true; }
    }
    if (!moved) step *= 0.5;
  }
  return { c, m: best.m };
}
const ANG = ['bPitch', 'bYaw', 'bRoll', 'yaw', 'twist'];
const SPIN_KEEP = new Set(['yaw', 'twist', 'bYaw']); // a spin's own
const out = {}; const report = [];
for (const g of Object.keys(GRAB_BODY_RAW)) {
  out[g] = {};
  const G = GRABS[g]; const fitted = {};
  for (const ph of ['hold', 'tweak', 'holdSpin', 'tweakSpin']) {
    const spin = ph.endsWith('Spin'), raw = GRAB_BODY_RAW[g][spin ? ph.slice(0, -4) : ph];
    const vars = spin ? ['bX', 'bY', 'bZ', 'bend', 'lean', 'side'] : ['bX', 'bY', 'bZ', 'bend', 'lean', 'side', 'twist'];
    let res, w;
    for (w = 1; w >= 0; w = +(w - 0.05).toFixed(2)) {
      const base = arcs({ ...POSES.GRAB, ...raw, reach: 1 });
      for (const k of ANG) base[k] = spin && SPIN_KEEP.has(k) ? (POSES.GRAB[k] || 0) : (POSES.GRAB[k] || 0) + (raw[k] - (POSES.GRAB[k] || 0)) * w;
      const from = ph === 'tweak' ? fitted.hold : ph === 'tweakSpin' ? fitted.holdSpin : null;
      res = fit(base, G, vars, from); res.base = base;
      const m = res.m;
      if (m.off < 0.01 && m.leg >= LEG_MIN - 0.01 && m.tw <= TWIST_MAX + 1 && m.need <= REACH + 0.03) break;
    }
    const { c, m, base } = res;
    const keys = ['bX', 'bY', 'bZ', 'bPitch', 'bRoll', 'bend', 'lean', 'side', ...(spin ? [] : ['bYaw', 'yaw', 'twist'])];
    out[g][ph] = Object.fromEntries(keys.map((k) => [k, +c[k].toFixed(3)])); fitted[ph] = { ...c };
    report.push(`${g} ${ph}: wrist to grip ${(m.d * 100).toFixed(1)} cm, reach ${m.need.toFixed(2)} of the arm, feet off ${(m.off * 100).toFixed(1)} cm, leg ${m.leg.toFixed(3)} m, thigh twist ${m.tw.toFixed(0)} deg, turn kept ${Math.round(w * 100)}%, board moved ${(len(sub([c.bX, c.bY, c.bZ], [raw.bX, raw.bY, raw.bZ])) * 100).toFixed(1)} cm, torso ${['bend', 'lean', 'side'].map((k) => ((c[k] - base[k]) * D).toFixed(0)).join('/')} deg`);
  }
}
fs.writeFileSync(new URL('../../src/render/poseAnim/shredGrabFit.js', import.meta.url),
  `// Each of Shredders' grabs fitted to our figure: the board's centre and the torso moved the least so the grab hand
// reaches their grip and the feet stand on the bindings (as much of their turn as our legs can stand on); and the spin
// variants (the spin's own turn kept). Generated by tools/shredders/fit_grabs.mjs; do not hand-edit.
${report.map((r) => `//   ${r}`).join('\n')}
export const GRAB_FIT = ${JSON.stringify(out).replace(/\},"/g, '},\n  "')};
`);
console.log(report.join('\n'));
