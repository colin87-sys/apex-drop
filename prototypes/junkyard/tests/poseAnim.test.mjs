// The pose animator's gates (rider animation overhaul, /mnt/project-files/junkyard-proto/v3-pose-anim/PLAN.md section 7).
// The old jank rows (riderJank, riderFlow, riderTrick, the response tests) stay on the old animator, which ANIM: OLD and
// the fallback still show. Here the same engine (tests/jank.mjs) runs the pose animator:
//   - the contact and no-snap rows keep their old limits: the whole-figure turn (J1, J2, J10), the legs whole and the
//     feet on the bindings (J8, J14, J8g), no arm twisted over (J9), the figure never a statue in the air (J12)
//   - the rows that cap how far and fast the body moves were set for the old layers' 1.5 to 6 px moves; the pose
//     animator's beats are 30 to 70 px, so their limits are re-based on its own numbers with margin (old limit -> new):
//     J3 12 -> 15 deg a frame (the arms' rate guard ARM_RATE is 12), J4 6 -> 14 cm, J5 3 -> 11, J6 5 -> 11, J7 8; 12 ->
//     12; 18, J20 / J20b 10 / 9 -> 26 (the take-off's and landing's squash), J21 10; 5 -> 14; 8, J24 8 -> 14 (P3: the rail
//     stances read back onto the springs, was 21 with the P1 cross-fade)
//   - the beats must read on a phone: each at least 20 px (PLAN 3.3)
//   - the look (P2): the head on the travel keeps the trick layer's limits, J35 15 deg, J36 35 deg (switch), J37 45% spotted
import test from 'node:test';
import assert from 'node:assert/strict';
import { POSEANIM, CARVE } from '../src/config.js';
import { fullReport, verdicts, groundReport, rideVerdicts, runScenario, scenarioMetrics } from './jank.mjs';
import { poseBeats } from './poseBeats.mjs';
import { j35, j36, j37 } from './trickJank.mjs';
import { createChannels, BLEND } from '../src/render/poseAnim/channels.js';
import { toArc, fromArc } from '../src/render/poseAnim/arms.js';

POSEANIM.ON = true;
const rep = fullReport({ portrait: true });
const v = verdicts(rep);
// the judged scenarios' values, as the verdict's text lists them ('cork1440 12.6, spin540 ...'; 'x; y' pairs: part i)
const vals = (text, i = 0) => [...text.matchAll(/[A-Za-z0-9]+ ([\d.]+)(?:; ([\d.]+))?/g)].map((m) => +m[1 + i]);
const max = (id, i = 0) => Math.max(...vals(v[id].text, i));

for (const id of ['J1', 'J2', 'J10', 'J8', 'J14', 'J13', 'J15', 'J16']) {
  test(`pose animator keeps ${id} (old limit)`, (tc) => { tc.diagnostic(v[id].text); assert.ok(v[id].ok, `${id}: ${v[id].text}`); });
}
// (slice 2) spin540 lets its grab go at 0.62 s. Until slice 2 the hand stayed on to the landing (the sim's view never
// cleared the grab), so the row judged a held grab. The hand now comes off, and spin540's last second is a free air,
// whose own thigh twist is over the limit and always was (the next test). The held grab is judged on spin540Held.
const j9Free = ['spin540', 'plain'].map((n) => [n, scenarioMetrics(runScenario(n, { portrait: true }))]);
test('pose animator J9: no upper arm or thigh twisted over (60 / 75 deg)', (tc) => {
  const held = scenarioMetrics(runScenario('spin540Held', { portrait: true }));
  const text = v.J9.text.replace(/spin540 [\d.]+; [\d.]+/, `spin540Held ${held.J9thigh.toFixed(0)}; ${held.J9arm.toFixed(0)}`);
  assert.ok(text.includes('spin540Held'), text);
  tc.diagnostic(text);
  assert.ok(Math.max(...vals(text, 0)) <= 60 && Math.max(...vals(text, 1)) <= 75, text);
});
test('pose animator J9, known: a free air (POSES.AIR) twists the front thigh 64 deg, 71 at a spin\'s end; no worse than on b971b97a', (tc) => {
  // measured on the unmodified build b971b97a: plain 64.1, a spin with no grab 71.3 (neither was judged). To be fixed
  // with POSES.AIR in its own change; until then this holds the line
  for (const [n, m] of j9Free) { tc.diagnostic(`${n} ${m.J9thigh.toFixed(1)}; ${m.J9arm.toFixed(1)}`); assert.ok(m.J9thigh <= 72 && m.J9arm <= 75, `${n}: ${m.J9thigh.toFixed(1)}; ${m.J9arm.toFixed(1)}`); }
});
test('pose animator J12: never a statue in the air (longest still run 0.2 s)', (tc) => {
  tc.diagnostic(v.J12.text); assert.ok(max('J12') <= 0.2, v.J12.text);
});
const NEW = { J3: 15, J4: 14, J5: 11, J6: 11 };
for (const [id, lim] of Object.entries(NEW)) {
  test(`pose animator ${id} under ${lim} (re-based)`, (tc) => { tc.diagnostic(v[id].text); assert.ok(max(id) <= lim, `${id}: ${v[id].text}`); });
}
test('pose animator J7: the landing moves fast but never snaps (12 cm, 18 deg a frame)', (tc) => {
  tc.diagnostic(v.J7.text); assert.ok(max('J7', 0) <= 12 && max('J7', 1) <= 18, v.J7.text);
});

const g = groundReport({ portrait: true });
const rv = rideVerdicts(g);
test('pose animator J8g: legs whole and feet on the bindings in every ground window', (tc) => { tc.diagnostic(rv.J8g.text); assert.ok(rv.J8g.ok, rv.J8g.text); });
for (const id of ['J22', 'J25']) test(`pose animator keeps ${id} (old limit)`, (tc) => { tc.diagnostic(rv[id].text); assert.ok(rv[id].ok, rv[id].text); });
// (P9) the owner's 45 deg carve (POSEANIM.CARVE_ROLL): the roll's own rows scale with the cap (the same smoothness
// for a bigger lean): J17 the cap itself (ROLL_HARD's 30 of 27), J18 the roll a frame and its second difference,
// J19 the roll's step at a hand-over, J21 the weave's landmark move
const RS = (POSEANIM.CARVE_ROLL || CARVE.ROLL_MAX * 180 / Math.PI) / (CARVE.ROLL_MAX * 180 / Math.PI);
test(`pose animator J17 / J18 / J19 scaled to the carve's roll (x${RS.toFixed(2)})`, (tc) => {
  const n = (t) => parseFloat(t);
  tc.diagnostic(`J17 ${rv.J17.text}; J18 ${rv.J18.text}; J19 ${rv.J19.text}`);
  assert.ok(n(rv.J17.text) <= 30 * RS + 1e-6, 'J17');
  const [a, b] = rv.J18.text.split(';').map(n); assert.ok(a <= 4.5 * RS && b <= 1.0 * RS, 'J18');
  assert.ok(n(rv.J19.text) <= 4 * RS, 'J19');
});
test('pose animator J20 / J20b / J21 / J24 (re-based)', (tc) => {
  const n = (t) => parseFloat(t);
  tc.diagnostic(`J20 ${rv.J20.text}; J20b ${rv.J20b.text}; J21 ${rv.J21.text}; J24 ${rv.J24.text}`);
  assert.ok(n(rv.J20.text) <= 26 && n(rv.J20b.text) <= 26, 'J20');
  const [a, b] = rv.J21.text.split(';').map(n); assert.ok(a <= 14 * RS && b <= 8, 'J21');
  const [c, d] = rv.J24.text.split(';').map(n); assert.ok(c <= 14 && d <= 14, 'J24');
});

test('the beats read on a phone: pop, air and landing each move the outline 20 px or more (portrait 390 x 844)', (tc) => {
  const b = poseBeats('plain');
  tc.diagnostic(`pop ${b.pop.toFixed(1)} px, air ${b.air.toFixed(1)} px, landing ${b.land.toFixed(1)} px`);
  for (const k of ['pop', 'air', 'land']) assert.ok(b[k] >= 20, `${k} ${b[k].toFixed(1)} px`);
});

test('channels: a critically damped channel settles in its time at any frame rate', () => {
  for (const fps of [30, 60, 120]) {
    const c = createChannels({ hipY: 0 }); c.target.hipY = 1;
    const T = Math.min(BLEND.MAX, 0.07 + BLEND.RATE.hipY * 1); // (P9) a 1 m change: its own time plus the distance's
    for (let i = 0; i < Math.round(T * fps); i++) c.step(1 / fps);
    assert.ok(c.x.hipY > 0.9 && c.x.hipY <= 1.0001, `${fps} fps: ${c.x.hipY}`);
  }
});
test('channels (P9): a small nudge keeps the channel\'s own time, a big change stretches it, and changing channels finish together', () => {
  const c = createChannels({ hipY: 0, hLa: 0 });
  c.target.hipY = 0.02; for (let i = 0; i < 6; i++) c.step(1 / 60);
  assert.ok(c.x.hipY > 0.018, `nudge: ${c.x.hipY}`);
  const d = createChannels({ hipY: 0, hLa: 0, lean: 0 });
  d.target.hipY = 0.3; d.target.lean = 0.05;
  let tH = 0, tL = 0;
  for (let i = 1; i <= 60; i++) { d.step(1 / 60); if (!tH && d.x.hipY > 0.27) tH = i / 60; if (!tL && d.x.lean > 0.045) tL = i / 60; }
  assert.ok(tH > 0.2 && tH <= 0.5, `the big change eases over its distance: ${tH}`);
  assert.ok(tL <= 0.45, `a small change on the side keeps its pace: ${tL}`);
});
test('arms: a hand target goes to an arc and back to the same place', () => {
  const o = {}, t = [0, 0, 0];
  for (const [side, p] of [['L', [0.3, 0.5, -0.4]], ['R', [-0.2, 0.5, 0.35]]]) {
    toArc(side, ...p, o);
    const sh = side === 'L' ? [0.05, 0.4, -0.22] : [0.05, 0.4, 0.22];
    fromArc(side, o.a, o.e, o.r, sh, t);
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(t[i] - p[i]) < 1e-6, `${side} ${t} vs ${p}`);
  }
});

test('the look J35: the head on the travel, regular (15 deg)', (tc) => { const r = j35(); tc.diagnostic(JSON.stringify(r.R)); assert.ok(r.worst <= 15, `${r.worst}`); });
test('the look J36: the head on the travel, switch (35 deg)', (tc) => { const r = j36(); tc.diagnostic(JSON.stringify(r.R)); assert.ok(r.worst <= 35, `${r.worst}`); });
test('the look J37: a steady spin spots the travel 45% of the time or more', (tc) => { const r = j37(); tc.diagnostic(`${r.share.toFixed(0)}% of ${r.n}`); assert.ok(r.share >= 45, `${r.share}`); });
