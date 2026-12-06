// J34 (FABLE-FLOW-LAYER-PORT-PLAN 3.3): flag off is today. With the flow layer switched off (?flowlayer=0, FLOWLAYER.ON
// false) every J1 to J25 number of the rider jank report equals the baseline stored from the code before the layer
// (tests/fixtures/jank-baseline.json, tools/rider-baseline.mjs). Hard from stage F0 on.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as CONFIG from '../src/config.js';
import { fullReport, groundReport, baselineOf } from './jank.mjs';
import { POSEANIM as _POSEANIM } from '../src/config.js';
// rider animation overhaul: these rows measure the old clip animator and its layers (still shown by ANIM: OLD and wherever
// the pose animator falls back); the pose animator has its own gates in tests/poseAnim.test.mjs
_POSEANIM.ON = false;

if (CONFIG.FLOWLAYER) CONFIG.FLOWLAYER.ON = false; // (from stage F1: the flag)
const base = JSON.parse(fs.readFileSync(new URL('./fixtures/jank-baseline.json', import.meta.url), 'utf8'));
const now = baselineOf(fullReport(), groundReport());

test('J34: with the flow layer off the rider jank numbers equal the stored baseline', () => {
  const bad = [];
  for (const [k, v] of Object.entries(base)) if (!(k in now) || Math.abs(now[k] - v) > 0.05) bad.push(`${k} ${v} -> ${now[k]}`);
  for (const k of Object.keys(now)) if (!(k in base)) bad.push(`${k} is new`);
  assert.equal(bad.length, 0, `${bad.length} numbers moved: ${bad.slice(0, 12).join('; ')}`);
});
