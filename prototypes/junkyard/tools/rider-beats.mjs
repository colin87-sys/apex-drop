// The visibility check (coordinator: every beat at least 12 px on a phone in portrait). Measures the size of each beat in cm on
// the drawn figure and converts it to px with the portrait camera's own numbers (844 px tall phone, 390 wide).
//   node tools/rider-beats.mjs [--look big] [--flowgain 2.2] [--trickgain 2.2] [--stage 6]
import { flowRun, landingOf } from '../tests/jank.mjs';
import { trickRows } from '../tests/trickJank.mjs';
import { FLOWLAYER, TRICKLAYER, CAMERA, applyLook } from '../src/config.js';
const arg = (k) => { const i = process.argv.indexOf('--' + k); return i > 0 ? parseFloat(process.argv[i + 1]) : null; };
if (process.argv.includes('--look')) applyLook(process.argv[process.argv.indexOf('--look') + 1]);
if (arg('flowgain') != null) FLOWLAYER.GAIN = arg('flowgain');
if (arg('trickgain') != null) TRICKLAYER.GAIN = arg('trickgain');
if (arg('figsq') != null) FLOWLAYER.FIGURE_SQ = arg('figsq');
if (arg('stage') != null) TRICKLAYER.STAGE = arg('stage');
// px per cm at the rider: the phone is 844 px tall, the vertical lens covers 2 d tan(fov/2) m at distance d
const aspect = 390 / 844, h = (CAMERA.PORTRAIT.HFOV_MIN * Math.PI) / 360;
const fov = Math.min(CAMERA.PORTRAIT.VFOV_MAX, (2 * Math.atan(Math.tan(h) / aspect) * 180) / Math.PI);
const d = CAMERA.PORTRAIT.RIDE.dist, pxcm = 844 / (2 * d * Math.tan((fov * Math.PI) / 360)) / 100;
const rows = [];
// the figure's squash and stretch (FLOWLAYER.FIGURE_SQ) is applied at the view, so it is added here: the scale change times the figure's
// mean visible height (1.2 m: the hips at 0.8, the head at 1.6)
const sqCm = (dStretch) => FLOWLAYER.FIGURE_SQ * Math.abs(dStretch) * 120;
const add = (name, cm, dStretch = 0) => { cm += sqCm(dStretch); rows.push({ name, cm, px: cm * pxcm }); };
// crouch: the duck's deepest hips under the ride's; pop: the hips' highest after the take-off over the take-off's
{ const F = flowRun('flowDuck').frames.filter((f) => f.t >= 0), r = F[0].m.hip; add('crouch (duck)', (r - Math.min(...F.map((f) => f.m.hip))) * 100, 1 - Math.min(...F.filter((f) => f.flow).map((f) => f.flow.stretch))); }
{ const run = flowRun('flowPop'), F = run.frames.filter((f) => f.t >= 0), to = run.events.find((e) => e.type === 'takeoff'); const w = F.filter((f) => f.t >= to.t && f.t <= to.t + 0.5); const pre = F.filter((f) => f.t >= to.t - 0.3 && f.t <= to.t && f.flow); add('pop (hips rise)', (Math.max(...w.map((f) => f.m.hip)) - Math.min(...F.filter((f) => f.t >= to.t - 0.3 && f.t <= to.t).map((f) => f.m.hip))) * 100, Math.max(...w.filter((f) => f.flow).map((f) => f.flow.stretch)) - Math.min(...pre.map((f) => f.flow.stretch))); }
// reach: the hips and the hands, 0.6 s out to 0.15 s out
for (const n of ['plain']) { const { rows: R } = trickRows(n); const at = (left) => R.filter((r) => r.mode === 'AIR' && r.left != null).reduce((b, r) => (Math.abs(r.left - left) < Math.abs(b.left - left) ? r : b)); const a = at(0.6), b = at(0.15); add('reach (hips)', (b.hip - a.hip) * 100, 0.07); add('reach (hands)', (((b.hL[1] + b.hR[1]) / 2 - b.boardY) - ((a.hL[1] + a.hR[1]) / 2 - a.boardY)) * 100); }
// landing: the head's drop (CLEAN, STOMP), the STOMP rebound over CLEAN at +0.4 s
for (const n of ['plain', 'plainStomp']) { const { rows: R, land } = trickRows(n); const W = R.filter((r) => r.t >= land - 0.02 && r.t <= land + 0.3); add(`absorb head drop ${n}`, (W[0].headRel[1] - Math.min(...W.map((r) => r.headRel[1]))) * 100, n === 'plain' ? 0.35 : 0.42); }
{ const g = (n) => { const { rows: R, land } = trickRows(n); return R.reduce((b, r) => (Math.abs(r.t - land - 0.4) < Math.abs(b.t - land - 0.4) ? r : b)).hip; }; add('STOMP rebound over CLEAN', (g('plainStomp') - g('plain')) * 100, 0.16); }
// the rotation's tuck, the grab pull and the throw (stages T4 to T6)
for (const [n, f] of [['spinClean', 'tuck (spin, hips under plain air)'], ['corkPlain', 'tuck (cork)']]) { try { const { rows: R } = trickRows(n), P = trickRows('plain').rows; const A = R.filter((r) => r.mode === 'AIR' && r.active && Math.abs(r.omega) > 150); if (A.length) { const m = A[Math.floor(A.length / 2)]; const p = P.filter((r) => r.mode === 'AIR').reduce((b, r) => (Math.abs(r.t - m.t) < Math.abs(b.t - m.t) ? r : b)); add(f, (p.hip - m.hip) * 100, 0.18); } } catch (e) { /* later stage */ } }
console.log(`stage T${TRICKLAYER.STAGE}, flow gain ${FLOWLAYER.GAIN}, trick gain ${TRICKLAYER.GAIN}, portrait lens ${fov.toFixed(0)} deg at ${d} m: ${pxcm.toFixed(2)} px per cm`);
for (const r of rows) console.log(`${r.px >= 12 ? 'ok  ' : 'LOW '} ${r.name.padEnd(36)} ${r.cm.toFixed(1).padStart(5)} cm ${r.px.toFixed(1).padStart(5)} px`);
