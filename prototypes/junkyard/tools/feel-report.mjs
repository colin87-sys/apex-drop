// Feel report (feel plan F0, junkyard-proto/v2-feel/FABLE-FEEL-AND-CAMERA-PLAN.md section 5.1): ride the main line
// with the autopilot, drive the real chase camera at 60 Hz, and measure the camera and the rider's screen framing
// the way the plan measured the reference video. Each metric prints with the video's value and the plan's target.
//
//   node tools/feel-report.mjs                        # both orientations, a table
//   node tools/feel-report.mjs --json                 # the metrics as JSON
//   node tools/feel-report.mjs --set '{"FLOW":{"ON":false}}'   # CAMERA overrides (deep-merged) beside today's
//   node tools/feel-report.mjs --arcade               # the arcade feel profile (today's camera before the plan)
//
// Units follow the plan: screen rows and sizes in percent of the screen height (%H), feet row measured from the top.
// Pure: three.js and the simulation, no DOM. Used by tests/feel.test.mjs.
import * as THREE from 'three';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createChaseCamera } from '../src/render/camera.js';
import { SPAWN } from '../src/park/zones.js';
import { CAMERA, FEEL, setFeelProfile } from '../src/config.js';
import { snowAt } from '../src/park/terrain.js';

const DT = 1 / 120;
const DEG = 180 / Math.PI;
const view = (r) => ({ ...r, heading: r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading });
const wrapDeg = (d) => { while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
export const q = (a, p) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const med = (a) => q(a, 0.5);

/** Deep-merge `over` into `into`; returns the undo. */
export function applyOverrides(into, over) {
  const undo = [];
  const walk = (dst, src) => {
    for (const [k, v] of Object.entries(src)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object') walk(dst[k], v);
      else { undo.push([dst, k, dst[k]]); dst[k] = v; }
    }
  };
  walk(into, over);
  return () => { for (const [d, k, v] of undo.reverse()) d[k] = v; };
}

/** Run `fn` with a feel profile and/or CAMERA overrides in place, then restore. */
export function withFeel({ profile = null, set = null } = {}, fn) {
  const undoP = profile ? setFeelProfile(profile) : () => {};
  const undoS = set ? applyOverrides(CAMERA, set) : () => {};
  try { return fn(); } finally { undoS(); undoP(); }
}

/** Per-frame rows of the main line (summit to finish, or `seconds`). */
export function rideRows({ portrait = false, line = 'main', seconds = 200, tricks = true } = {}) {
  const W = portrait ? 390 : 844, H = portrait ? 844 : 390;
  const r = createRider({ spawn: SPAWN });
  const ap = createAutopilot({ line, railPops: true, tricks });
  const cam = new THREE.PerspectiveCamera(portrait ? CAMERA.FOV_PORTRAIT : CAMERA.FOV_LANDSCAPE, W / H, CAMERA.NEAR, CAMERA.FAR);
  const chase = createChaseCamera(cam);
  chase.reset(view(r));
  const rows = [], events = [];
  const v = new THREE.Vector3(), f = new THREE.Vector3(), e = new THREE.Euler();
  let t = 0, n = 0;
  while (t < seconds && !(r.run && r.run.finished)) {
    r.step(DT, ap.input(r)); t += DT; n++;
    for (const ev of r.events.splice(0)) {
      events.push({ t, type: ev.type, drop: ev.drop, air: ev.air });
      if (ev.type === 'land') chase.onLand(ev.drop || 0);
      if (ev.type === 'respawn') chase.reset(view(r));
    }
    if (n % 2) continue;
    chase.update(view(r), 1 / 60, { portrait });
    cam.updateMatrixWorld();
    cam.getWorldDirection(f);
    e.setFromQuaternion(cam.quaternion, 'YXZ');
    const feet = v.set(r.x, r.y, -r.z).project(cam);
    const fx = feet.x * 0.5 + 0.5, fy = 0.5 - feet.y * 0.5;
    const hy = 0.5 - v.set(r.x, r.y + 1.7, -r.z).project(cam).y * 0.5;
    rows.push({
      t, mode: r.mode, sp: r.speedNow || 0, x: r.x, y: r.y, z: r.z, hd: view(r).heading,
      cx: cam.position.x, cy: cam.position.y, cz: cam.position.z, fov: cam.fov,
      sp_: chase.state.pitch * DEG, sink: chase.state.sink, close: chase.state.close, pitch: Math.asin(Math.max(-1, Math.min(1, f.y))) * DEG, yaw: e.y * DEG, roll: e.z * DEG,
      fx, fy, h: fy - hy, camAbove: cam.position.y - snowAt(cam.position.x, -cam.position.z),
    });
  }
  return { rows, events, portrait };
}

/** The horizon's row (% from the top) for a camera pitch and vertical lens (degrees). */
export const horizonRow = (pitch, fov) => 50 + 50 * Math.tan(pitch / DEG) / Math.tan(fov / 2 / DEG);

/** Air spans (take-off to landing) of at least `min` s. */
function airs(events, min) {
  const out = []; let to = null;
  for (const e of events) {
    if (e.type === 'takeoff') to = e;
    else if (e.type === 'land' && to) { if (e.t - to.t >= min) out.push({ t0: to.t, t1: e.t, drop: e.drop || 0 }); to = null; }
    else if (e.type === 'respawn') to = null;
  }
  return out;
}
const at = (rows, t) => rows.find((w) => w.t >= t);
const span = (rows, a, b) => rows.filter((w) => w.t >= a && w.t <= b);

/** M9: camera yaw lag behind the heading, from a sine steer (0.55 amplitude, 3.4 s period) at about 45 km/h. */
export function yawLag({ portrait = false } = {}) {
  const W = portrait ? 390 : 844, H = portrait ? 844 : 390;
  // the summit pad's run-out: open snow, the autopilot brings the rider up to speed first
  const r = createRider({ spawn: SPAWN });
  const ap = createAutopilot({ line: 'main' });
  const cam = new THREE.PerspectiveCamera(60, W / H, CAMERA.NEAR, CAMERA.FAR);
  const chase = createChaseCamera(cam);
  chase.reset(view(r));
  let t = 0, n = 0;
  const hd = [], yw = [];
  const e = new THREE.Euler();
  while (t < 14) {
    const steering = t > 4;
    const inp = steering ? { steer: 0.55 * Math.sin((2 * Math.PI * (t - 4)) / 3.4) } : ap.input(r);
    r.step(DT, inp); t += DT; n++;
    for (const ev of r.events.splice(0)) if (ev.type === 'land') chase.onLand(ev.drop || 0);
    if (n % 2) continue;
    chase.update(view(r), 1 / 60, { portrait });
    if (steering && t > 6 && r.mode === 'RIDE') {
      e.setFromQuaternion(cam.quaternion, 'YXZ');
      hd.push(r.heading * DEG); yw.push(-e.y * DEG);
    }
  }
  // unwrap, then the shift (in frames) that best lines the camera's yaw up with the heading
  const un = (a) => { const o = [a[0]]; for (let i = 1; i < a.length; i++) o.push(o[i - 1] + wrapDeg(a[i] - a[i - 1])); return o; };
  const H1 = un(hd), Y1 = un(yw);
  const mh = H1.reduce((s, x) => s + x, 0) / H1.length, my = Y1.reduce((s, x) => s + x, 0) / Y1.length;
  let best = [0, -2];
  for (let L = 0; L < 60; L++) {
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = L; i < H1.length; i++) { const a = H1[i - L] - mh, b = Y1[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
    const c = sxy / Math.sqrt(sxx * syy || 1);
    if (c > best[1]) best = [L, c];
  }
  return { lag: best[0] / 60, corr: best[1], frames: hd.length, swing: Math.max(...H1) - Math.min(...H1) };
}

/** The plan's metric set from one ride. */
export function metrics({ rows, events, portrait }) {
  const ride = rows.filter((w) => w.mode === 'RIDE');
  // M1: camera pitch minus travel pitch on slopes steeper than 20 degrees down
  const rel = [];
  for (let i = 6; i < rows.length; i++) {
    const a = rows[i - 6], b = rows[i];
    if (a.mode !== 'RIDE' || b.mode !== 'RIDE') continue;
    const dh = Math.hypot(b.x - a.x, b.z - a.z); if (dh < 0.5) continue;
    const tp = Math.atan2(b.y - a.y, dh) * DEG;
    if (tp < -20) rel.push(b.pitch - tp);
  }
  // M2: horizon row 0.3 s after the lip minus on the approach (its highest row, the most downhill look, in the 2 s
  // before the take-off), airs of 2 s or more. Rows grow downward, so + is the view pitching up: the sky reveal
  const big = airs(events, 2);
  const m2 = big.map((A) => {
    const b = at(rows, A.t0 + 0.3), app = span(rows, A.t0 - 2, A.t0 - 0.3);
    return b && app.length ? horizonRow(b.pitch, b.fov) - Math.min(...app.map((w) => horizonRow(w.pitch, w.fov))) : NaN;
  });
  // M5: figure height at 68 to 86 km/h over 29 to 50 km/h
  const fig = (lo, hi) => med(ride.filter((w) => w.sp * 3.6 >= lo && w.sp * 3.6 < hi).map((w) => w.h));
  // M6 and M7, per big landing
  const lands = big.map((A) => {
    const m = A.t1;
    const W = span(rows, m, m + 0.7);
    let mx = W[0] || {}; for (const w of W) if (w.fy > mx.fy) mx = w;
    const before = med(span(rows, m - 0.35, m - 0.25).map((w) => w.fy));
    const P = span(rows, m - 0.1, m + 0.5);
    let sh = 0, roll = 0, pos = 0;
    for (let i = 2; i < P.length - 2; i++) {
      const avg = (k) => (P[i - 2][k] + P[i - 1][k] + P[i][k] + P[i + 1][k] + P[i + 2][k]) / 5;
      sh += ((P[i].pitch - avg('pitch')) / P[i].fov * 100) ** 2;
      pos += (P[i].cx - avg('cx')) ** 2 + (P[i].cy - avg('cy')) ** 2 + (P[i].cz - avg('cz')) ** 2;
      roll = Math.max(roll, Math.abs(P[i].roll));
    }
    const k = Math.max(1, P.length - 4);
    return {
      drop: (mx.fy - before) * 100, tPeak: mx.t - m,
      ratio: med(span(rows, m - 0.2, m - 0.05).map((w) => w.h)) / med(span(rows, m + 1.6, m + 2.2).map((w) => w.h)),
      jitter: Math.sqrt(sh / k), roll, posNoise: Math.sqrt(pos / k),
    };
  });
  // M8 and M12: view rates in %H/s (5-frame smoothed), on the snow; view acceleration over the whole ride
  const pr = [], yr = [], isRide = [];
  for (let i = 1; i < rows.length; i++) {
    pr.push(((rows[i].pitch - rows[i - 1].pitch) / rows[i].fov) * 100 * 60);
    yr.push((wrapDeg(rows[i].yaw - rows[i - 1].yaw) / rows[i].fov) * 100 * 60);
    isRide.push(rows[i].mode === 'RIDE' && rows[i - 1].mode === 'RIDE');
  }
  const sm = (a) => a.map((_, i) => { let s = 0, n = 0; for (let k = -2; k <= 2; k++) if (a[i + k] !== undefined) { s += a[i + k]; n++; } return s / n; });
  const ps = sm(pr), ys = sm(yr);
  const acc = []; for (let i = 1; i < ps.length; i++) acc.push(Math.hypot(ps[i] - ps[i - 1], ys[i] - ys[i - 1]) * 60);
  const rideYaw = ys.filter((_, i) => isRide[i]).map(Math.abs);
  return {
    portrait, seconds: rows.length / 60, landings: events.filter((e) => e.type === 'land').length, bigAirs: big.length,
    M1: med(rel),
    M2: med(m2),
    M3: { median: med(ride.map((w) => w.fy * 100)), p90: q(ride.map((w) => w.fy * 100), 0.9) },
    M4: { lowest: Math.min(...rows.map((w) => w.camAbove)), share06: rows.filter((w) => w.camAbove <= 0.6).length / rows.length },
    M5: fig(68, 86) / fig(29, 50),
    M6: { drop: med(lands.map((l) => l.drop)), tPeak: med(lands.map((l) => l.tPeak)), ratio: med(lands.map((l) => l.ratio)) },
    M7: { jitter: med(lands.map((l) => l.jitter)), roll: Math.max(0, ...lands.map((l) => l.roll)), posNoise: med(lands.map((l) => l.posNoise)) },
    M8: { still: rideYaw.filter((v) => v < 1).length / Math.max(1, rideYaw.length), median: med(rideYaw) },
    M12: q(acc, 0.99),
    figure: { at40: fig(29, 50), at77: fig(68, 86) },
    feetAirMedian: med(rows.filter((w) => w.mode === 'AIR').map((w) => w.fy * 100)),
  };
}

/** The plan's video values and targets (section 5.1), for printing and for tests/feel.test.mjs. */
export const TARGETS = {
  M1: { video: 'about 0', target: [-4, 6], what: 'camera pitch minus travel pitch, slopes > 20 deg down (deg)' },
  M2: { video: '>= +60 %H', target: [40, Infinity], what: 'horizon row 0.3 s after the lip minus on the approach, airs >= 2 s (%H, landscape)' },
  M3: { video: '61 to 67%', target: [62, 70], p90: 76, what: 'feet row on snow, median; 90th percentile (%H from top)' },
  M4: { video: 'n/a', target: [0.6, Infinity], share: 0.002, what: 'lowest camera above snow (m); frames at <= 0.6 m' },
  M5: { video: '0.65 to 0.75', target: [0.62, 0.78], what: 'figure at 68-86 km/h over 29-50 km/h' },
  M6: { video: '23 %H; 0.43 s; 1.7', drop: 12, tPeak: [0.25, 0.6], ratio: 1.3, what: 'landing: feet drop (%H); time of peak (s); figure before / 2 s after' },
  M7: { video: '< 0.15 %H', jitter: 0.15, what: 'view jitter around touchdown (%H rms); roll (deg); position noise (m rms)' },
  M8: { video: '4%; 5 to 25 %H/s', still: 0.3, median: 2, what: 'ride frames with view yaw rate < 1 %H/s; median rate (after F3)' },
  M9: { video: '0.11 to 0.27 s', target: [0.15, 0.25], what: 'camera yaw lag behind the heading, sine steer (s)' },
  M12: { video: '430 to 690 %H/s^2', target: [0, 700], what: 'view acceleration, 99th percentile (%H/s^2)' },
};

const f = (v, d = 1) => (v === null || v === undefined || Number.isNaN(v) ? '-' : v === Infinity ? 'inf' : v.toFixed(d));

/** A table of the metrics for one or more runs. */
export function report(runs, labels) {
  const L = [
    ['M1 pitch - travel (deg)', (m) => f(m.M1)],
    ['M2 horizon at lip (%H)', (m) => f(m.M2)],
    ['M3 feet row med / p90', (m) => `${f(m.M3.median)} / ${f(m.M3.p90)}`],
    ['M4 lowest m / <=0.6 m', (m) => `${f(m.M4.lowest, 2)} / ${f(m.M4.share06 * 100, 1)}%`],
    ['M5 figure 77 / 40 km/h', (m) => `${f(m.M5, 2)} (${f(m.figure.at77 * 100)}/${f(m.figure.at40 * 100)})`],
    ['M6 drop / t / ratio', (m) => `${f(m.M6.drop)} / ${f(m.M6.tPeak, 2)} / ${f(m.M6.ratio, 2)}`],
    ['M7 jitter / roll / pos', (m) => `${f(m.M7.jitter, 2)} / ${f(m.M7.roll, 1)} / ${f(m.M7.posNoise, 3)}`],
    ['M8 still / median', (m) => `${f(m.M8.still * 100, 0)}% / ${f(m.M8.median)}`],
    ['M9 yaw lag s (corr)', (m) => (m.M9 ? `${f(m.M9.lag, 2)} (${f(m.M9.corr, 2)})` : '-')],
    ['M12 view accel p99', (m) => f(m.M12, 0)],
    ['feet row in the air', (m) => f(m.feetAirMedian)],
    ['landings / big airs', (m) => `${m.landings} / ${m.bigAirs}`],
  ];
  const w0 = 26, w = 22;
  const out = ['metric'.padEnd(w0) + labels.map((l) => l.padStart(w)).join('') + '   video'];
  const vid = { M1: 'M1', M2: 'M2', M3: 'M3', M4: 'M4', M5: 'M5', M6: 'M6', M7: 'M7', M8: 'M8', M9: 'M9', M12: 'M12' };
  for (const [name, get] of L) { const id = name.split(' ')[0]; out.push(name.padEnd(w0) + runs.map((m) => get(m).padStart(w)).join('') + '   ' + (vid[id] ? TARGETS[id].video : '')); }
  return out.join('\n');
}

/** Everything for one orientation and setting. */
export function feel({ portrait = false, profile = null, set = null } = {}) {
  return withFeel({ profile, set }, () => ({ ...metrics(rideRows({ portrait })), M9: yawLag({ portrait }) }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const set = arg('--set') ? JSON.parse(arg('--set')) : null;
  const runs = [], labels = [];
  for (const portrait of [false, true]) {
    const o = portrait ? 'portrait' : 'landscape';
    runs.push(feel({ portrait })); labels.push(`${o} (${FEEL.PROFILE})`);
    if (process.argv.includes('--arcade')) { runs.push(feel({ portrait, profile: 'arcade' })); labels.push(`${o} arcade`); }
    if (set) { runs.push(feel({ portrait, set })); labels.push(`${o} *`); }
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify(runs, null, 1));
  else { if (set) console.log(`* = with ${JSON.stringify(set)}`); console.log(report(runs, labels)); }
}
