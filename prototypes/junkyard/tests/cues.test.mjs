// The timing cues (v2-circles2 plan 2.2, 3.2, stage A1): the controller names every outcome once, in order; the
// player plays its voice and buzz (and honours the toggles and MIN_GAP); the voices are ours and in the music's key.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBarController } from '../src/ui/timingBar.js';
import { barLayout, barZone } from '../src/sim/timingBar.js';
import { landWindow } from '../src/sim/rider.js';
import { CUE_VOICES, cueSound, cueHaptic, createCuePlayer, NOTE } from '../src/audio/cues.js';
import { CUES } from '../src/config.js';

const T = 2.5, W = landWindow(T).W, lay = barLayout(T, 1.25, W);
const lv = (t, extra = {}) => ({ T, left: T - t, W, Wd: W, d: 1, touched: false, hit: false, ...extra });
// fly the 2.5 s air at 60 fps; `at(t, ctl)` may act before each frame; returns [cue, t] in order
function fly({ at = () => {}, touchAt = null, after = 0.3 } = {}) {
  const ctl = createBarController(), out = [];
  for (let t = 0; t < T + after; t += 1 / 60) {
    at(t, ctl);
    const air = t < T, o = ctl.frame({ air, key: 'a', t, lv: air ? lv(t, { touched: touchAt !== null && t >= touchAt }) : null, top: 1.25, dt: 1 / 60 });
    for (const c of o.cues) out.push([c, t]);
  }
  return out;
}
const names = (f) => f.map((x) => x[0]);
const once = (fn) => { let done = false; return (t, ctl) => { if (!done && fn(t)) { done = true; return true; } return false; }; };

test('no tap: the window and tick cues in order, each once, and no result', () => {
  assert.deepEqual(names(fly()), ['peak-open', 'tick1', 'tick2', 'tick3', 'land-open']);
});

test('grab results: in the window PERFECT, outside it a plain grab, after the cut-off a miss', () => {
  const mid = (lay.grab[0] + lay.grab[1]) / 2;
  const g = (when, peaked) => { const hit = once((t) => t >= when); return names(fly({ at: (t, ctl) => { if (hit(t)) ctl.grab(peaked); } })); };
  assert.ok(g(mid, true).includes('hit:peak:perfect'));
  const plain = g(lay.grab[0] - 0.1, false);
  assert.ok(plain.includes('hit:peak:good') && !plain.includes('hit:peak:perfect'));
  const j = once((t) => t >= lay.cut + 0.01);
  const m = names(fly({ at: (t, ctl) => { if (j(t)) ctl.jam('GRAB'); } }));
  assert.equal(m.filter((c) => c === 'miss').length, 1);
  assert.ok(!m.some((c) => c.startsWith('hit:')));
});

test('landing results at the tap: gold block PERFECT on that frame, pale block GOOD, a jam a miss', () => {
  const stomp = fly({ touchAt: T - 0.06 });
  const hit = stomp.find((x) => x[0] === 'hit:land:perfect');
  assert.ok(hit && Math.abs(hit[1] - (T - 0.06)) <= 1 / 60 + 1e-9, 'on the frame the touch is seen');
  assert.equal(barZone(lay, T - 0.06), 'land');
  const good = names(fly({ touchAt: T - 1.5 * W }));
  assert.ok(good.includes('hit:land:good') && !good.includes('hit:land:perfect'));
  for (const w of ['EARLY', 'LATE']) {
    const j = once((t) => t >= T - 0.3);
    const f = names(fly({ at: (t, ctl) => { if (j(t)) ctl.jam(w); } }));
    assert.equal(f.filter((c) => c === 'miss').length, 1, w);
  }
});

test('the sim\'s verdict: GOOD played then STOMPED judged upgrades once; STOMPED played then GOOD stays silent', () => {
  const touch = T - 1.5 * W;
  const up = once((t) => t >= touch + 0.05);
  const f = names(fly({ touchAt: touch, at: (t, ctl) => { if (up(t)) ctl.land('STOMPED'); } }));
  assert.deepEqual(f.filter((c) => c.startsWith('hit:land')), ['hit:land:good', 'hit:land:perfect']);
  const dn = once((t) => t >= T - 0.02);
  const g = names(fly({ touchAt: T - 0.06, at: (t, ctl) => { if (dn(t)) ctl.land('GOOD'); } }));
  assert.deepEqual(g.filter((c) => c.startsWith('hit:land')), ['hit:land:perfect']);
  // a late STOMP after the touchdown with no touch seen: the chime then, once
  const late = once((t) => t >= T + 0.03);
  const h = names(fly({ at: (t, ctl) => { if (late(t)) ctl.land('STOMPED'); } }));
  assert.deepEqual(h.filter((c) => c.startsWith('hit:')), ['hit:land:perfect']);
});

test('the player: each cue its voice and buzz; CUES off plays no voice; BUZZ off no buzz; MIN_GAP', () => {
  const played = [], buzzed = [];
  const sfx = { play: (n, o) => played.push([n, o.voice]) }, haptics = { pulse: (p) => buzzed.push(p) };
  const settings = { cues: true, buzz: true };
  const p = createCuePlayer({ sfx, haptics, settings });
  const all = ['peak-open', 'tick1', 'tick2', 'tick3', 'land-open', 'hit:peak:perfect', 'hit:peak:good', 'hit:land:perfect', 'hit:land:good', 'miss'];
  p.play(all, 0);
  assert.deepEqual(played.map((x) => x[1]), ['peaktick', 'landtick1', 'landtick2', 'landtick3', 'peakperfect', 'goodpeak', 'landperfect', 'goodland', 'miss']);
  assert.ok(played.every((x) => x[0] === 'cue'));
  assert.deepEqual(buzzed, [CUES.HAPTIC.open, CUES.HAPTIC.open, CUES.HAPTIC.peakPerfect, CUES.HAPTIC.good, CUES.HAPTIC.good, CUES.HAPTIC.miss]);
  played.length = 0; buzzed.length = 0;
  p.play(['miss'], 0.02);
  assert.equal(played.length, 0, 'not again within MIN_GAP');
  p.play(['miss'], 0.02 + CUES.MIN_GAP);
  assert.equal(played.length, 1);
  settings.cues = false; settings.buzz = false; played.length = 0; buzzed.length = 0;
  p.play(['hit:land:perfect', 'miss'], 5);
  assert.equal(played.length, 0); assert.equal(buzzed.length, 0);
});

test('the voices: ours, in A minor pentatonic, quiet and short; the two perfects clearly apart; GOOD lower; the miss low', () => {
  const pc = (hz) => ((Math.round(12 * Math.log2(hz / 440)) % 12) + 12) % 12; // 0 = A
  const PENTA = new Set([0, 3, 5, 7, 10]); // A C D E G
  for (const [name, v] of Object.entries(CUE_VOICES)) {
    for (const p of v) {
      assert.ok(p.peak <= 0.16, `${name}: level ${p.peak}`);
      assert.ok((p.at || 0) + p.d < 0.45, `${name}: under 0.45 s`);
      if (!p.noise && name !== 'miss') assert.ok(PENTA.has(pc(p.hz)), `${name}: ${p.hz} Hz in the scale`);
    }
  }
  const f0 = (n) => CUE_VOICES[n][0].hz;
  assert.ok(Math.abs(12 * Math.log2(f0('peakperfect') / f0('landperfect'))) >= 3 - 1e-3, 'the perfects at least 3 semitones apart');
  assert.notEqual(f0('peakperfect'), f0('landperfect'), 'no shared fundamental');
  assert.ok(f0('goodpeak') < f0('peakperfect') && f0('goodland') < f0('landperfect'));
  assert.ok(f0('miss') < 200 && CUE_VOICES.miss[0].to < 200);
  assert.equal(f0('landperfect'), NOTE.A6, 'a STOMP lands on A');
  assert.equal(cueSound('land-open'), null);
  assert.equal(cueHaptic('hit:land:perfect'), null, 'the STOMP buzz stays at the touchdown');
});

test('A2 haptics: one helper, BUZZ honoured, nothing where vibrate does not exist, never throws', async () => {
  const { createHaptics } = await import('../src/ui/haptics.js');
  const got = [];
  const h = createHaptics({ nav: { vibrate: (p) => { got.push(p); return true; } } });
  assert.ok(h.available && h.pulse([8, 30, 8]));
  h.on = false; assert.ok(!h.pulse(10));
  assert.deepEqual(got, [[8, 30, 8]]);
  const ios = createHaptics({ nav: {} });
  assert.ok(!ios.available && !ios.pulse(10));
  const bad = createHaptics({ nav: { vibrate: () => { throw new Error('no'); } } });
  assert.equal(bad.pulse(5), false);
});
