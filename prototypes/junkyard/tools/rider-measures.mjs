// The same frame-independent measures as tools/mocap-retarget.mjs (--measures), taken on our figure's baked clips,
// so a clip can be checked against the video rider's numbers:  node tools/rider-measures.mjs [clip ...]
import { Pose } from '../src/vendor/apex/pose.js';
import { riderWorld } from '../src/vendor/apex/ik.js';
import { sampleClip } from '../src/vendor/apex/library.js';
import { layoutFor } from '../src/vendor/apex/pose.js';
import { videoClips, CLIP_DEFS } from '../src/render/riderAnimClips.js';

const L = layoutFor('board');
const clips = videoClips(L);
const P = (pose, b) => { const p = [0, 0, 0]; riderWorld(pose, b, p, [0, 0, 0, 1]); return p; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(...a);
const norm = (a) => a.map((v) => v / (len(a) || 1));
const ang = (a, b, c) => Math.acos(Math.max(-1, Math.min(1, dot(norm(sub(a, b)), norm(sub(c, b))))));
const deg = (v) => Math.round(v * 180 / Math.PI);
export function measurePose(pose) {
  const g = (b) => P(pose, b);
  // shoulders: the arm bones' origins; hips: the hip joints; wrists: the hand bones' origins
  const knee = (ang(g('hipL'), g('kneeL'), g('footL')) + ang(g('hipR'), g('kneeR'), g('footR'))) / 2;
  const elbow = (ang(g('armL'), g('elbowL'), g('handL')) + ang(g('armR'), g('elbowR'), g('handR'))) / 2;
  const pel = g('hips'), sho = g('chest').map((v, i) => (g('armL')[i] + g('armR')[i]) / 2);
  const sp = norm(sub(sho, pel));
  const spine = Math.acos(sp[1]);
  const arm = 0.435;
  const wrUp = ((g('handL')[1] - g('armL')[1]) + (g('handR')[1] - g('armR')[1])) / 2 / arm; // + above the shoulder
  const out = (s) => { const d = sub(g(`hand${s}`), g(`arm${s}`)); const a = dot(d, sp); return len(sub(d, sp.map((v) => v * a))) / arm; };
  const h = (a, b) => { const d = sub(a, b); return Math.atan2(d[2], d[0]); };
  let tw = h(g('armL'), g('armR')) - h(g('hipL'), g('hipR')); tw = Math.abs(Math.atan2(Math.sin(tw), Math.cos(tw)));
  return { knee: deg(Math.PI - knee), elbow: deg(Math.PI - elbow), spine: deg(spine), twist: deg(tw), wrUp: +wrUp.toFixed(2), reach: +((out('L') + out('R')) / 2).toFixed(2) };
}
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CLIP_DEFS);
const pose = new Pose(L);
for (const n of names) {
  const c = clips.get(n);
  const ts = c.loop ? [0] : [0, c.duration * 0.25, c.duration * 0.5, c.duration];
  for (const t of ts) { sampleClip(c, t, pose); console.log(n.padEnd(24), `t ${t.toFixed(2)}`, JSON.stringify(measurePose(pose))); }
}
