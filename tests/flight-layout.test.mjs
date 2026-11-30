// Flight biome layout and terrain (plans/flight-paths/PLAN.md T2, T15, T19 node part).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MountainTerrain } from '../src/sim/terrain.js';
import { CoursePlanner } from '../src/sim/planner.js';
import { courseLayout } from '../src/sim/layout.js';
import { BIOMES } from '../src/sim/constants.js';
import { FLIGHT_DESIGN, buildFlight, flightFor, flightLapIx } from '../src/sim/flight.js';
import { buildRacingLine, plansIn } from '../src/preview/racingLine.js';
import { collectMarkers } from '../src/preview/markers.js';
import { analyze, timeline } from '../tools/course/pacing.mjs';

const CH = BIOMES.findIndex((b) => b.id === 'chasm');
const SEEDS = [1337, 229, 4242, 7, 90210, 31337, 555, 12, 808, 2026, 99, 64, 1, 2, 3, 4, 5, 6, 8, 9];

test('T2 layout: flight biome length, other biomes unchanged, ground follows the script', () => {
  const on = courseLayout(true, true);
  const off = courseLayout(true, false);
  for (const lap of [0, 1, 2, 3, 7]) {
    const F = buildFlight(flightLapIx(lap)); // slice 1: lap 1 content on every lap
    for (let b = 0; b < BIOMES.length; b++) {
      if (b === CH) assert.equal(on.biomeLen(lap, b), Math.ceil(F.len), `lap ${lap} flight biome length`);
      else assert.equal(on.biomeLen(lap, b), off.biomeLen(lap, b), `lap ${lap} biome ${b} unchanged`);
    }
  }
  for (const seed of SEEDS) {
    const t = new MountainTerrain(seed, { flight: true });
    for (const lap of [0, 1, 2, 3, 7]) {
      const p = t.planner.plan(lap);
      for (const m of p.minDrops) {
        assert.ok(m.reachable, `seed ${seed} lap ${lap} ${m.id} reachable`);
        if (m.id === 'chasm') assert.equal(m.act, 'flight', `seed ${seed} lap ${lap}: the flight act, not a fallback`);
      }
      if (seed !== SEEDS[0] && lap === 7) continue;
      const F = flightFor(lap);
      const b0 = t.layout.biomeStart(lap, CH);
      const y0 = t.baseY(b0);
      // solved ridge grade
      const gr = t.baseYSlope(b0 + 120);
      assert.ok(gr <= -0.1 && gr >= -0.2, `seed ${seed} lap ${lap}: ridge grade ${gr}`);
      assert.ok(Math.abs(t.baseYSlope(b0) - FLIGHT_DESIGN.boundaryGrade) < 1e-9, 'start boundary grade');
      assert.ok(Math.abs(t.baseYSlope(b0 + F.biomeLen) - FLIGHT_DESIGN.boundaryGrade) < 1e-9, 'end boundary grade');
      let prevG = t.baseYSlope(b0);
      for (let x = 0; x <= F.biomeLen; x += 0.5) {
        const s = b0 + x;
        const gy = t.baseY(s);
        assert.ok(Number.isFinite(gy), 'finite');
        if (x >= F.lip && x <= F.sec.out[1]) assert.ok(Math.abs(gy - y0 - F.ground(Math.min(x, F.len)).y) < 0.5, `seed ${seed} lap ${lap}: ground at ${x}`);
        const g = t.baseYSlope(s);
        assert.ok(Math.abs(g - prevG) <= 0.07 + 1e-9, `seed ${seed} lap ${lap}: grade steps ${(g - prevG).toFixed(3)} at local ${x}`);
        prevG = g;
        if (x >= F.sec.runIn[0]) assert.equal(t.centerXSlope(s), 0, `seed ${seed} lap ${lap}: bend at local ${x}`);
      }
    }
  }
});

test('T2 terrain answers the Rift questions with flight values', () => {
  const t = new MountainTerrain(1337, { flight: true });
  for (const lap of [0, 1, 2]) {
    const F = flightFor(lap);
    const b0 = t.layout.biomeStart(lap, CH);
    const ci = t.getChasmInfo(b0 + F.lip + 100);
    assert.equal(ci.inChasm, true);
    assert.equal(ci.flight, true);
    assert.equal(ci.depth, 0);
    assert.equal(ci.halfWidth, 30);
    assert.equal(t.getChasmInfo(b0 + F.lip - 50).upcomingDist, 50);
    assert.equal(t.getChasmInfo(b0 + F.sTouch + 5).inChasm, false);
    for (let x = F.lip + 1; x < F.sTouch; x += 3) {
      const s = b0 + x;
      assert.equal(t.voidDepth(s, 0), 0);
      assert.equal(t.isVoid(s, 10), false);
      assert.equal(t.riftAt(s), null);
      assert.equal(t.halfWidthAt(s), 30);
      assert.equal(t.riftWidthAt(s, 3), 30);
      const l = t.riftLine(s);
      assert.ok(l && l.h >= (x < F.sOut ? 4.9 - 1e-6 : 0) && Number.isFinite(l.slope), `line at ${x}`);
      for (const u of [-40, -30, -12, 0, 17, 30, 40]) assert.ok(Math.abs(t.crossOffset(s, u)) < 1e-9, `flat across the lane at ${x}, ${u}`);
      assert.equal(t.getZoneInfo(s).zone.id, 'wing_corridor');
    }
    assert.notEqual(t.getZoneInfo(b0 + 200).zone.id, 'wing_corridor', 'the ridge is freeride');
  }
});

test('T15 determinism: fresh planners are deep-equal, no Math.random in the flight modules', () => {
  for (const seed of [1337, 229, 4242, 7, 90210]) {
    for (const lap of [0, 1, 2]) {
      const a = new CoursePlanner(seed, { flight: true }).plan(lap);
      const b = new CoursePlanner(seed, { flight: true }).plan(lap);
      const strip = (p) => JSON.stringify({ ...p, profile: [...p.profile.ks, ...p.profile.kg], centre: null });
      assert.equal(strip(a), strip(b), `seed ${seed} lap ${lap}`);
    }
  }
  for (const f of ['src/sim/flight.js', 'src/render/flightCam.js', 'src/render/flightScenery.js']) {
    if (!fs.existsSync(f)) continue;
    assert.ok(!/Math\.random/.test(fs.readFileSync(f, 'utf8')), `${f} uses Math.random`);
  }
});

test('T19 previewer builds laps 0 to 2 with flight on', () => {
  const t = new MountainTerrain(1337, { flight: true });
  const total = t.layout.lapStart(3);
  const line = buildRacingLine(t, 0, total);
  assert.ok(line.n > 100);
  const markers = collectMarkers({ terrain: t, s0: 0, s1: total, plans: plansIn(t, 0, total), data: {} });
  assert.ok(markers.some((m) => m.label === 'THE EDGE'));
  const r = analyze(1337, 3, { boss: true, flight: true });
  assert.ok(r);
  timeline(t, total);
});
