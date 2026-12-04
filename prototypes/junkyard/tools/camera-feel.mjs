// Camera feel metrics: ride a line with the autopilot, drive the chase camera at 60 Hz as the game does, and
// measure what the camera does between jumps, so a camera change can be judged by numbers as well as by eye.
//
//   node tools/camera-feel.mjs                         # main line, portrait and landscape, a table
//   node tools/camera-feel.mjs --line yard --t 90      # another line, the first 90 s
//   node tools/camera-feel.mjs --json                  # the full result as JSON
//   node tools/camera-feel.mjs --csv /tmp/cam.csv      # a per-frame trace (portrait) for plotting
//   node tools/camera-feel.mjs --set '{"POS_HALF_LIFE":0.3}'   # try CAMERA overrides (deep-merged) against today's
//
// What it measures (all render side; the simulation is never changed):
//   frame    where the rider's hips sit on screen (NDC, -1..1): mean and spread across and up, and how fast the
//            figure moves on screen (p95 of |d/dt|, screen heights per second). A locked camera has ~0 spread.
//   breathe  how the camera's distance and lens follow the speed: ranges while riding and their correlation with
//            the speed (a camera that "breathes" with speed has a clear positive correlation).
//   carve    while turning: how far the view's yaw trails the board's heading, and whether the rider drifts on
//            screen toward the outside of the turn (a lateral sway that reads as the carve).
//   roll     the camera's roll (bank), riding and overall. Today's camera only rolls in a landing shake.
//   land     per landing: the camera's drop relative to the rider over the next 0.6 s (the impact dip), the time to
//            its lowest point and back, and the peak screen-y kick of the figure.
//   antic    in the 0.5 s before a take-off: the change of distance, height and lens (pre-jump anticipation).
//   smooth   the view direction's angular speed and acceleration (rad/s, rad/s^2), RMS and p99: lower p99
//            acceleration is a calmer, less "mechanical" camera.
// Used by tests/camerafeel.test.mjs. Pure: three.js and the sim only, no DOM.
import * as THREE from 'three';
import fs from 'node:fs';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createChaseCamera } from '../src/render/camera.js';
import { CAMERA } from '../src/config.js';

const DT = 1 / 120;
const HIP = 0.8;
const view = (r) => ({ ...r, heading: r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading });
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const q = (a, p) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) ** 2))); };
const rms = (a) => Math.sqrt(mean(a.map((v) => v * v)));
function corr(a, b) {
  const ma = mean(a), mb = mean(b);
  let n = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return da > 0 && db > 0 ? n / Math.sqrt(da * db) : 0;
}

/** Deep-merge `over` into `into` and return an undo function (for A/B runs of CAMERA settings). */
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

/**
 * Ride `line` for up to `seconds` and measure the camera. `portrait` picks the 390 x 844 phone (else 844 x 390).
 * `set` is a CAMERA override for this run only. `rider`/`ap` start mid-line. `trace` collects per-frame rows.
 */
export function feelRun({ line = 'main', seconds = 120, portrait = true, set = null, rider = null, ap = null, trace = false, tricks = true } = {}) {
  const undo = set ? applyOverrides(CAMERA, set) : () => {};
  try {
    const W = portrait ? 390 : 844, H = portrait ? 844 : 390;
    const r = rider || createRider();
    const pilot = ap || createAutopilot({ line, railPops: true, tricks });
    const cam = new THREE.PerspectiveCamera(portrait ? CAMERA.FOV_PORTRAIT : CAMERA.FOV_LANDSCAPE, W / H, CAMERA.NEAR, CAMERA.FAR);
    const chase = createChaseCamera(cam);
    chase.reset(view(r));
    const hip = new THREE.Vector3(), dir = new THREE.Vector3(), right = new THREE.Vector3();
    const rows = [];
    const fr = { x: [], y: [], vx: [], vy: [] };
    const ride = { speed: [], dist: [], fov: [], height: [] };
    const carve = { lag: [], drift: [], rate: [] };
    const roll = { ride: [], all: [] };
    const angV = [], angA = [];
    const lands = [], takeoffs = [];
    let prev = null, prevDir = null, prevW = null, prevHeading = null, t = 0, f = 0;
    while (t < seconds) {
      r.step(DT, pilot.input(r)); t += DT;
      for (const e of r.events.splice(0)) {
        if (e.type === 'land') { chase.onLand(e.drop || 0); lands.push({ t, drop: e.drop || 0, rows: [] }); }
        if (e.type === 'takeoff') takeoffs.push({ t });
        if (e.type === 'respawn') { chase.reset(view(r)); prev = prevDir = prevW = null; }
      }
      if (Math.round(t / DT) % 2) continue;
      const dt = 1 / 60;
      chase.update(view(r), dt, { portrait });
      cam.updateMatrixWorld();
      f++;
      hip.set(r.x, r.y + HIP, -r.z).project(cam);
      cam.getWorldDirection(dir);
      right.set(1, 0, 0).applyQuaternion(cam.quaternion);
      const rl = Math.asin(Math.max(-1, Math.min(1, right.y)));
      const dh = Math.hypot(cam.position.x - r.x, -cam.position.z - r.z);
      const hgt = cam.position.y - r.y;
      const heading = r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading;
      const row = { t, mode: r.mode, speed: r.speedNow, sx: hip.x, sy: hip.y, dist: dh, height: hgt, fov: cam.fov, roll: rl, yawLag: wrap(chase.state.yaw - heading) };
      if (trace) rows.push(row);
      for (const L of lands) if (t - L.t <= 0.6) L.rows.push(row);
      if (Math.abs(hip.x) < 1.5 && Math.abs(hip.y) < 1.5) { fr.x.push(hip.x); fr.y.push(hip.y); }
      if (prev && prev.mode === r.mode) { fr.vx.push(Math.abs(hip.x - prev.sx) / dt / 2); fr.vy.push(Math.abs(hip.y - prev.sy) / dt / 2); }
      roll.all.push(Math.abs(rl));
      if (r.mode === 'RIDE') {
        roll.ride.push(Math.abs(rl));
        ride.speed.push(r.speedNow); ride.dist.push(dh); ride.fov.push(cam.fov); ride.height.push(hgt);
        if (prevHeading !== null) {
          const rate = wrap(heading - prevHeading) / dt;
          if (Math.abs(rate) > 0.25) { carve.lag.push(Math.abs(row.yawLag)); carve.drift.push(-Math.sign(rate) * hip.x); carve.rate.push(rate); }
        }
      }
      prevHeading = r.mode === 'RIDE' ? heading : null;
      if (prevDir) {
        const w = dir.angleTo(prevDir) / dt;
        angV.push(w);
        if (prevW !== null) angA.push(Math.abs(w - prevW) / dt);
        prevW = w;
      }
      prevDir = (prevDir || new THREE.Vector3()).copy(dir);
      prev = row;
      if (takeoffs.length) for (const k of takeoffs) if (!k.done && k.t <= t) { k.done = true; k.row = row; }
    }
    // landing response: camera height over the rider, against the value at touchdown
    const landOut = lands.filter((L) => L.rows.length > 20).map((L) => {
      const h0 = L.rows[0].height, y0 = L.rows[0].sy;
      let minH = 0, tMin = 0, kick = 0, back = null;
      for (const w of L.rows) {
        const d = w.height - h0;
        if (d < minH) { minH = d; tMin = w.t - L.t; }
        kick = Math.max(kick, Math.abs(w.sy - y0));
      }
      for (const w of L.rows) if (w.t - L.t > tMin && w.height - h0 > minH * 0.2) { back = w.t - L.t; break; }
      return { drop: L.drop, dip: -minH, tMin, back, kick };
    });
    // anticipation: the 0.5 s before each take-off (from the trace window kept in rows when tracing, else re-ride)
    const antic = [];
    if (trace) for (const k of takeoffs) {
      const a = rows.find((w) => w.t >= k.t - 0.5), b = rows.find((w) => w.t >= k.t);
      if (a && b && a.mode === 'RIDE') antic.push({ dDist: b.dist - a.dist, dHeight: b.height - a.height, dFov: b.fov - a.fov });
    }
    const out = {
      line, portrait, seconds: +t.toFixed(1), frames: f, landings: lands.length, takeoffs: takeoffs.length,
      frame: { meanX: mean(fr.x), meanY: mean(fr.y), sdX: sd(fr.x), sdY: sd(fr.y), p95vX: q(fr.vx, 0.95), p95vY: q(fr.vy, 0.95) },
      breathe: {
        speed: [q(ride.speed, 0.05), q(ride.speed, 0.95)],
        dist: [q(ride.dist, 0.05), q(ride.dist, 0.95)], distSpeedCorr: corr(ride.dist, ride.speed),
        fov: [q(ride.fov, 0.05), q(ride.fov, 0.95)], fovSpeedCorr: corr(ride.fov, ride.speed),
        height: [q(ride.height, 0.05), q(ride.height, 0.95)],
      },
      carve: { frames: carve.lag.length, meanYawLagDeg: (mean(carve.lag) * 180) / Math.PI, meanOutsideDrift: mean(carve.drift), driftRateCorr: corr(carve.drift, carve.rate.map(Math.abs)) },
      roll: { rideP95Deg: (q(roll.ride, 0.95) * 180) / Math.PI, allMaxDeg: (Math.max(0, ...roll.all) * 180) / Math.PI },
      land: { n: landOut.length, meanDip: mean(landOut.map((l) => l.dip)), maxDip: Math.max(0, ...landOut.map((l) => l.dip)), meanTMin: mean(landOut.map((l) => l.tMin)), meanKick: mean(landOut.map((l) => l.kick)) },
      antic: antic.length ? { n: antic.length, meanDDist: mean(antic.map((a) => a.dDist)), meanDHeight: mean(antic.map((a) => a.dHeight)), meanDFov: mean(antic.map((a) => a.dFov)) } : null,
      smooth: { rmsAngV: rms(angV), p99AngV: q(angV, 0.99), rmsAngA: rms(angA), p99AngA: q(angA, 0.99) },
    };
    if (trace) out.rows = rows;
    return out;
  } finally { undo(); }
}

const fmt = (v, d = 2) => (Array.isArray(v) ? `${fmt(v[0], d)}..${fmt(v[1], d)}` : v === null || v === undefined || Number.isNaN(v) ? '-' : typeof v === 'number' ? v.toFixed(d) : String(v));

/** A plain-text table of one or more results side by side. */
export function table(results, labels) {
  const keys = [
    ['frames', (o) => o.frames, 0], ['landings', (o) => o.land.n, 0],
    ['frame sdX (NDC)', (o) => o.frame.sdX], ['frame sdY (NDC)', (o) => o.frame.sdY], ['frame meanY', (o) => o.frame.meanY],
    ['screen speed p95 x /s', (o) => o.frame.p95vX], ['screen speed p95 y /s', (o) => o.frame.p95vY],
    ['ride speed m/s', (o) => o.breathe.speed, 1], ['ride dist m', (o) => o.breathe.dist], ['dist~speed corr', (o) => o.breathe.distSpeedCorr],
    ['ride fov deg', (o) => o.breathe.fov, 1], ['fov~speed corr', (o) => o.breathe.fovSpeedCorr], ['ride height m', (o) => o.breathe.height],
    ['carve yaw lag deg', (o) => o.carve.meanYawLagDeg, 1], ['carve outside drift', (o) => o.carve.meanOutsideDrift, 3],
    ['roll riding p95 deg', (o) => o.roll.rideP95Deg, 1], ['roll max deg', (o) => o.roll.allMaxDeg, 1],
    ['land dip mean m', (o) => o.land.meanDip], ['land dip max m', (o) => o.land.maxDip], ['land t-low s', (o) => o.land.meanTMin], ['land screen kick', (o) => o.land.meanKick, 3],
    ['antic d dist m', (o) => o.antic?.meanDDist], ['antic d height m', (o) => o.antic?.meanDHeight], ['antic d fov', (o) => o.antic?.meanDFov, 1],
    ['ang vel rms rad/s', (o) => o.smooth.rmsAngV], ['ang acc p99 rad/s2', (o) => o.smooth.p99AngA, 1],
  ];
  const w0 = 24, w = 16;
  const lines = ['metric'.padEnd(w0) + labels.map((l) => l.padStart(w)).join('')];
  for (const [name, get, d] of keys) lines.push(name.padEnd(w0) + results.map((o) => fmt(get(o), d ?? 2).padStart(w)).join(''));
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const line = arg('--line', 'main'), seconds = +arg('--t', 120);
  const set = arg('--set', null) ? JSON.parse(arg('--set')) : null;
  const csv = arg('--csv', null);
  const runs = [], labels = [];
  for (const portrait of [true, false]) {
    runs.push(feelRun({ line, seconds, portrait, trace: true })); labels.push(portrait ? 'portrait' : 'landscape');
    if (set) { runs.push(feelRun({ line, seconds, portrait, set, trace: true })); labels.push(portrait ? 'portrait*' : 'landscape*'); }
  }
  if (csv) {
    const rows = runs[0].rows;
    fs.writeFileSync(csv, ['t,mode,speed,sx,sy,dist,height,fov,roll,yawLag', ...rows.map((w) => [w.t, w.mode, w.speed, w.sx, w.sy, w.dist, w.height, w.fov, w.roll, w.yawLag].map((v) => (typeof v === 'number' ? +v.toFixed(4) : v)).join(','))].join('\n'));
    console.log(`trace: ${csv} (${rows.length} rows)`);
  }
  for (const r of runs) delete r.rows;
  if (process.argv.includes('--json')) console.log(JSON.stringify(runs, null, 1));
  else { console.log(`line ${line}, first ${seconds} s${set ? `, * = with ${JSON.stringify(set)}` : ''}`); console.log(table(runs, labels)); }
}
