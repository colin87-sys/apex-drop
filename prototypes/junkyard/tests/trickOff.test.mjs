// J51 (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN 6.3): with the trick layer off (?tricklayer=0, TRICKLAYER.ON false) every J1 to J25
// number of the rider jank report, with the flow layer on, equals the baseline stored from the code before the trick layer
// (tests/fixtures/jank-baseline-flow.json, tools/rider-baseline.mjs --trick). Hard from T0 on (before the layer exists the
// run is the baseline's own, which proves the fixture is today's).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as CONFIG from '../src/config.js';
import { fullReport, groundReport, baselineOf } from './jank.mjs';
import { POSEANIM as _POSEANIM } from '../src/config.js';
// rider animation overhaul: these rows measure the old clip animator and its layers (still shown by ANIM: OLD and wherever
// the pose animator falls back); the pose animator has its own gates in tests/poseAnim.test.mjs
_POSEANIM.ON = false;

if (CONFIG.TRICKLAYER) CONFIG.TRICKLAYER.ON = false; // (from stage T1: the flag)
const base = JSON.parse(fs.readFileSync(new URL('./fixtures/jank-baseline-flow.json', import.meta.url), 'utf8'));
const now = baselineOf(fullReport(), groundReport());

test('J51: with the trick layer off the rider jank numbers equal the stored baseline', () => {
  const bad = [];
  for (const [k, v] of Object.entries(base)) if (!(k in now) || Math.abs(now[k] - v) > 0.05) bad.push(`${k} ${v} -> ${now[k]}`);
  for (const k of Object.keys(now)) if (!(k in base)) bad.push(`${k} is new`);
  assert.equal(bad.length, 0, `${bad.length} numbers moved: ${bad.slice(0, 12).join('; ')}`);
});

// Stage T1 owns nothing: with the layer ON the numbers are the baseline's too. The later stages move them on purpose (this row goes
// with the stage that first changes a number).
test('J51 (T1): with the trick layer on and owning nothing the numbers equal the baseline as well', { skip: !CONFIG.TRICKLAYER || CONFIG.TRICKLAYER.STAGE > 1 }, () => {
  CONFIG.TRICKLAYER.ON = true;
  try {
    const on = baselineOf(fullReport(), groundReport());
    const bad = [];
    for (const [k, v] of Object.entries(base)) if (!(k in on) || Math.abs(on[k] - v) > 0.05) bad.push(`${k} ${v} -> ${on[k]}`);
    assert.equal(bad.length, 0, `${bad.length} numbers moved: ${bad.slice(0, 12).join('; ')}`);
  } finally { CONFIG.TRICKLAYER.ON = false; }
});
