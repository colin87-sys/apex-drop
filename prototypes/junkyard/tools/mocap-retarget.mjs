// Retarget the video rider's tracked pose onto our figure's key fields (src/render/riderAnimKeys.js).
//
//   node tools/mocap-retarget.mjs track.json [--from 7.7 --to 12] [--csv]
//
// Input: MediaPipe Pose world landmarks per frame ({ frames: [{ t, w: [[x, y, z, visibility] x 33] }] }; metres,
// origin at the hips, y down, z away from the camera is larger). Output: per frame, the key fields in the board's
// frame, scaled by our limb lengths, plus the tracking's confidence. The board's frame comes from the ankles: the
// tail runs from the front ankle to the back ankle, up is the camera's up (the chase camera is near level), the
// toes are up x tail. A goofy frame (the chest facing the heel edge) is mirrored to regular, as our rider is.
//
// It prints a table; the numbers that went into src/render/riderAnimVideoData.js are the medians over the
// windows listed in /mnt/project-files/junkyard-proto/v2-rider/RETARGET.md.
import fs from 'node:fs';

const args = process.argv.slice(2);
const file = args[0];
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? parseFloat(args[i + 1]) : d; };
const from = opt('from', -Infinity), to = opt('to', Infinity);
const data = JSON.parse(fs.readFileSync(file, 'utf8'));

// our figure (vendor/apex/rig.js, ik.js): leg 0.35 + 0.30, arm 0.235 + 0.20, the ankle 0.205 above the board's
// base when in the binding, the hips joint 0.03 above the hip joints, hips to shoulders 0.36 up and 0.24 out
const OURS = { LEG: 0.65, ARM: 0.435, ANKLE_Y: 0.205, HIP_UP: 0.03, TORSO: Math.hypot(0.36, 0.24) };
const I = { nose: 0, earL: 7, earR: 8, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const mid = (a, b) => mul(add(a, b), 0.5);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => mul(a, 1 / (len(a) || 1));
const r2 = (v) => Math.round(v * 100) / 100;

export function retargetFrame(w) {
  const P = (n) => w[I[n]].slice(0, 3);
  const vis = Math.min(...['shL', 'shR', 'hipL', 'hipR', 'anL', 'anR', 'wrL', 'wrR'].map((n) => w[I[n]][3]));
  const UP = [0, -1, 0];
  // the front foot is the one farther from the camera (the chase camera follows the rider)
  const leftFront = P('anL')[2] > P('anR')[2];
  let front = leftFront ? P('anL') : P('anR'), back = leftFront ? P('anR') : P('anL');
  let Z = sub(back, front); Z = norm(sub(Z, mul(UP, dot(Z, UP))));
  const X = norm(cross(UP, Z));
  // to the board's frame: x toes, y up, z tail; origin between the ankles
  const o = mid(front, back);
  let B = (p) => { const d = sub(p, o); return [dot(d, X), dot(d, UP), dot(d, Z)]; };
  // our rider is regular: if this one's chest faces the heel edge, mirror (x -> -x, left <-> right)
  const chest = cross(UP, sub(P('shL'), P('shR')));
  const goofy = dot(chest, X) < 0;
  const S = (n) => { const m = goofy ? n.replace(/L$/, '#').replace(/R$/, 'L').replace(/#$/, 'R') : n; const p = B(P(m)); return goofy ? [-p[0], p[1], p[2]] : p; };
  const pel = mid(S('hipL'), S('hipR')), sho = mid(S('shL'), S('shR'));
  const leg = (len(sub(S('hipL'), S('knL'))) + len(sub(S('knL'), S('anL'))) + len(sub(S('hipR'), S('knR'))) + len(sub(S('knR'), S('anR')))) / 2;
  const arm = (len(sub(S('shL'), S('elL'))) + len(sub(S('elL'), S('wrL'))) + len(sub(S('shR'), S('elR'))) + len(sub(S('elR'), S('wrR')))) / 2;
  const kLeg = OURS.LEG / leg, kArm = OURS.ARM / arm;
  const torso = (len(sub(S('shL'), pel)) + len(sub(S('shR'), pel))) / 2, kTorso = OURS.TORSO / torso;
  // hips: height above the ankles as a share of the leg, placed on our leg; across and along scaled the same
  const hip = [pel[0] * kLeg, OURS.ANKLE_Y + pel[1] * kLeg + OURS.HIP_UP, pel[2] * kLeg];
  // facing angles (0 = toe edge, + toward the nose, which is -z)
  const face = (l, r) => { const f = cross([0, 1, 0], sub(l, r)); return Math.atan2(-f[2], f[0]); };
  const yaw = face(S('hipL'), S('hipR'));
  const shYaw = face(S('shL'), S('shR'));
  // spine pitch toward the hips' facing, and roll toward the nose
  const sp = norm(sub(sho, pel));
  const fwd = [Math.cos(yaw), 0, -Math.sin(yaw)], side = [-Math.sin(yaw), 0, -Math.cos(yaw)];
  const pitch = Math.atan2(dot(sp, fwd), sp[1]), roll = Math.atan2(dot(sp, side), sp[1]);
  // head: the nose against the ears' midpoint
  const ears = mid(S('earL'), S('earR')), nz = sub(S('nose'), ears);
  const headYaw = Math.atan2(-nz[2], nz[0]) - shYaw, headPitch = -Math.atan2(nz[1], Math.hypot(nz[0], nz[2]));
  // wrists: from our shoulder (the tracked shoulder on our torso), out by the arm's share
  const hand = (s) => { const sh = add(hip, mul(sub(S(`sh${s}`), pel), kTorso)); return add(sh, mul(sub(S(`wr${s}`), S(`sh${s}`)), kArm)); };
  return {
    vis: r2(vis), goofy,
    key: { hip: hip.map(r2), yaw: r2(yaw), bend: r2(pitch * 0.6), lean: r2(pitch * 0.4), roll: r2(roll), twist: r2(shYaw - yaw),
      head: [r2(headYaw), r2(headPitch)], hL: hand('L').map(r2), hR: hand('R').map(r2) },
  };
}

if (process.argv[1] && process.argv[1].endsWith('mocap-retarget.mjs') && !args.includes('--measures')) {
  const rows = data.frames.filter((f) => f.w && f.t >= from && f.t <= to).map((f) => ({ t: f.t, ...retargetFrame(f.w) }));
  for (const r of rows) console.log(r.t.toFixed(2), r.vis.toFixed(2), r.goofy ? 'G' : 'R', JSON.stringify(r.key));
  // medians of the confident frames
  const good = rows.filter((r) => r.vis > 0.5);
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  if (good.length) {
    const k0 = good[0].key, out = {};
    for (const f of Object.keys(k0)) out[f] = Array.isArray(k0[f]) ? k0[f].map((_, i) => r2(med(good.map((r) => r.key[f][i])))) : r2(med(good.map((r) => r.key[f])));
    console.log(`median of ${good.length}/${rows.length} frames:`, JSON.stringify(out));
  }
}

// Frame-independent measures (they need no board frame, so they hold when the ankles swap or blur): knee and
// elbow angles, the wrists' height above the shoulders and reach out from the spine (shares of the arm), the
// spine's pitch from the camera's up, and the shoulders' twist against the hips (horizontal plane).
export function measures(w) {
  const P = (n) => w[I[n]].slice(0, 3);
  const ang = (a, b, c) => { const u = norm(sub(a, b)), v = norm(sub(c, b)); return Math.acos(Math.max(-1, Math.min(1, dot(u, v)))); };
  const knee = (ang(P('hipL'), P('knL'), P('anL')) + ang(P('hipR'), P('knR'), P('anR'))) / 2;
  const elbow = (ang(P('shL'), P('elL'), P('wrL')) + ang(P('shR'), P('elR'), P('wrR'))) / 2;
  const arm = (len(sub(P('shL'), P('elL'))) + len(sub(P('elL'), P('wrL'))) + len(sub(P('shR'), P('elR'))) + len(sub(P('elR'), P('wrR')))) / 2;
  const pel = mid(P('hipL'), P('hipR')), sho = mid(P('shL'), P('shR'));
  const sp = norm(sub(sho, pel));
  const spine = Math.acos(Math.max(-1, Math.min(1, -sp[1])));
  const wrUp = ((P('shL')[1] - P('wrL')[1]) + (P('shR')[1] - P('wrR')[1])) / 2 / arm; // + above the shoulder
  // reach: the wrist's distance from its own shoulder across the spine (0 hanging, 1 straight out)
  const out = (s) => { const d = sub(P(`wr${s}`), P(`sh${s}`)); const along = dot(d, sp); return len(sub(d, mul(sp, along))) / arm; };
  const h = (a, b) => { const d = sub(a, b); return Math.atan2(d[2], d[0]); };
  let twist = h(P('shL'), P('shR')) - h(P('hipL'), P('hipR'));
  twist = Math.atan2(Math.sin(twist), Math.cos(twist));
  const vis = Math.min(...['shL', 'shR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR', 'wrL', 'wrR'].map((n) => w[I[n]][3]));
  return { knee: Math.PI - knee, elbow: Math.PI - elbow, wrUp, reach: (out('L') + out('R')) / 2, spine, twist: Math.abs(twist), vis };
}

if (process.argv[1] && process.argv[1].endsWith('mocap-retarget.mjs') && args.includes('--measures')) {
  const rows = data.frames.filter((f) => f.w && f.t >= from && f.t <= to).map((f) => ({ t: f.t, ...measures(f.w) }));
  const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
  const deg = (v) => Math.round(v * 180 / Math.PI);
  console.log(`measures over ${rows.length} frames (${from} to ${to} s): median [25%, 75%]`);
  for (const k of ['knee', 'elbow', 'spine', 'twist']) console.log(`  ${k} flex ${deg(q(rows.map((r) => r[k]), 0.5))} deg [${deg(q(rows.map((r) => r[k]), 0.25))}, ${deg(q(rows.map((r) => r[k]), 0.75))}]`);
  for (const k of ['wrUp', 'reach', 'vis']) console.log(`  ${k} ${r2(q(rows.map((r) => r[k]), 0.5))} [${r2(q(rows.map((r) => r[k]), 0.25))}, ${r2(q(rows.map((r) => r[k]), 0.75))}]`);
  if (args.includes('--series')) for (const r of rows) console.log(`   ${r.t.toFixed(2)} knee ${deg(r.knee)} elbow ${deg(r.elbow)} spine ${deg(r.spine)} twist ${deg(r.twist)} wrUp ${r2(r.wrUp)} reach ${r2(r.reach)}`);
}
