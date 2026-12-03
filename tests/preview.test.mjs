// Level previewer: the racing line, markers and the scrubbable course window (no browser needed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { MountainTerrain } from '../src/sim/terrain.js';
import { CourseGenerator } from '../src/sim/course.js';
import { LAP_LENGTH } from '../src/sim/planner.js';
import { MODE_AIR, buildRacingLine, flyJump, sAtTime, sampleLine } from '../src/preview/racingLine.js';
import { collectMarkers, registerMarkerSource } from '../src/preview/markers.js';
import { PreviewCourse } from '../src/preview/previewCourse.js';
import { plansIn } from '../src/preview/racingLine.js';

const RACE = 3 * LAP_LENGTH;

test('racing line stays on or above the surface and flies every designed jump', () => {
  for (const seed of [1337, 229, 77]) {
    const terrain = new MountainTerrain(seed);
    const line = buildRacingLine(terrain, 0, RACE);
    for (let i = 0; i < line.n; i += 3) {
      const s = line.s0 + i * line.step;
      assert.ok(line.y[i] >= terrain.groundY(s, line.u[i]) - 0.05, `seed ${seed}: line under the snow at ${s}`);
    }
    assert.ok(line.flights.length >= 9, `seed ${seed}: expected jumps on 3 laps, got ${line.flights.length}`);
    for (const { jump: j, design } of line.flights) {
      // the design rider is the sim's speed-solved launch: it must land in the sweet zone
      assert.equal(design.grade, 'sweet', `seed ${seed}: ${j.size} jump at ${j.lipS.toFixed(0)} lands ${design.grade}`);
      const mid = Math.round((j.lipS + design.touchS) / 2);
      assert.equal(line.mode[mid - line.s0], MODE_AIR, `seed ${seed}: line should be airborne mid-flight at ${mid}`);
    }
  }
});

test('riders too slow or too fast for a jump case it or overshoot it', () => {
  const terrain = new MountainTerrain(1337);
  const line = buildRacingLine(terrain, 0, LAP_LENGTH);
  const j = line.flights[0].jump;
  const slow = flyJump(terrain, j, j.band[0] - 8);
  // plans/course-pacing: the landing runs on past the sweet zone for 8 m/s over the band (was + 8)
  const fast = flyJump(terrain, j, j.band[1] + 12);
  assert.ok(slow.touchS < j.sweet0, 'slow rider should land short of the sweet spot');
  assert.ok(fast.touchS > j.sweet1, 'fast rider should overshoot the sweet spot');
});

test('timeline time and distance round-trip', () => {
  const terrain = new MountainTerrain(1337);
  const line = buildRacingLine(terrain, 0, RACE);
  for (const s of [0, 500, 1700, 3359, 7000, RACE - 1]) {
    const t = sampleLine(line, s).t;
    assert.ok(Math.abs(sAtTime(line, t) - s) < 0.05, `round trip at ${s}`);
  }
  // a lap at pace speed takes a bit over a minute (plans/course-pacing Phase B: was 45-70 s)
  const lapT = sampleLine(line, LAP_LENGTH).t;
  assert.ok(lapT > 60 && lapT < 90, `lap time ${lapT}`);
});

test('markers: built-in sources, boss jumps data, custom sources, broken sources', () => {
  const terrain = new MountainTerrain(1337);
  const plans = plansIn(terrain, 0, RACE);
  const bossJumps = { jumps: [{ n: 1, id: 'x', name: 'TEST', lipS: 797, runoutEndS: 1029, windupStartS: 699, border: 'alpine>canyon', kind: 'kicker', over: 'a test', finale: false }] };
  registerMarkerSource({ id: 'test-extra', label: 'Test', color: '#fff', collect: () => [{ s: 1234, label: 'EXTRA' }] });
  registerMarkerSource({ id: 'test-broken', label: 'Broken', collect: () => { throw new Error('boom'); } });
  const warn = console.warn;
  console.warn = () => {};
  const m = collectMarkers({ terrain, s0: 0, s1: RACE, plans, data: { bossJumps } });
  console.warn = warn;
  assert.equal(m.filter((x) => x.kind === 'biome').length, 12);
  assert.equal(m.filter((x) => x.kind === 'jump').length, plans.reduce((a, p) => a + p.jumps.length, 0));
  assert.equal(m.filter((x) => x.kind === 'rift').length, 3);
  assert.equal(m.filter((x) => x.source === 'boss').length, 1);
  assert.ok(m.some((x) => x.source === 'test-extra' && x.label === 'EXTRA' && x.id));
  for (let i = 1; i < m.length; i++) assert.ok(m[i].s >= m[i - 1].s, 'sorted by s');
});

test('the scrubbable window loads what the game would have streamed at that point', () => {
  const terrain = new MountainTerrain(1337);
  const gen = new CourseGenerator(new MountainTerrain(1337), 1337);
  const win = new PreviewCourse(terrain);
  for (const s of [0, 650, 1500, 2100, 3300, 3500]) {
    for (let x = gen._lastS ?? 0; x <= s; x += 5) gen.update(x);
    gen._lastS = s;
    gen.update(s);
    win.update(s);
    for (const k of ['features', 'miniKickers', 'pads', 'skyEvents', 'chasmLaunchers', 'speedChecks']) {
      const a = gen[k].map((x) => x.id).sort();
      const b = win[k].map((x) => x.id).sort();
      assert.deepEqual(b, a, `${k} at ${s}`);
    }
  }
  // jump records (rampS, no s) stream into the preview window too
  win.update(600);
  assert.ok(win.jumps.some((j) => j.lipS > 600 && j.lipS < 700));
});

test('preview boss flight: LEGEND rides the perch deck and lands on the built landing', async () => {
  const { bossPerchDeck, bossPerch } = await import('../src/sim/boss.js');
  const terrain = new MountainTerrain(1337, { boss: true });
  const line = buildRacingLine(terrain, 0, LAP_LENGTH * 3, { bossTier: 'LEGEND' }); // (boss laps run longer than LAP_LENGTH)
  let perched = 0;
  for (const f of line.bossFlights) {
    const d = bossPerchDeck(f.boss, terrain);
    if (!d) {
      assert.equal(f.perch, null);
      continue;
    }
    perched++;
    assert.ok(bossPerch(f.boss.n));
    // on the deck the line sits on its sloped top, in the air
    for (let x = Math.ceil(d.x0) + 1; x < d.x1; x += 3) {
      const yy = sampleLine(line, f.boss.lipS + x);
      const top = d.y0 + ((d.y1 - d.y0) * (x - d.x0)) / (d.x1 - d.x0);
      assert.ok(Math.abs(yy.y - top) < 0.6, `#${f.boss.n} on the deck at x ${x}: ${yy.y.toFixed(1)} vs ${top.toFixed(1)}`);
      assert.equal(yy.mode, MODE_AIR);
    }
    const x1 = f.s1 - f.boss.lipS;
    assert.ok(x1 > d.x1 && x1 <= f.boss.landEndX, `#${f.boss.n} touchdown x ${x1.toFixed(0)} past the deck, on the landing (ends ${f.boss.landEndX})`);
  }
  assert.ok(perched >= 1, 'TORII RUN has a perch');
});

test('perch camera floor: the camera stays over a steep slide deck, and is free off it', async () => {
  const { perchCamFloor } = await import('../src/render/camera.js');
  // THE GIANT'S BOARD-like slide: nose 51 m up, tail 8 m up over 75 m
  const d = { x0: 100, x1: 175, y0: 51, y1: 8 };
  assert.equal(perchCamFloor(d, 80), -Infinity);
  assert.equal(perchCamFloor(d, 200), -Infinity);
  assert.equal(perchCamFloor(null, 120), -Infinity);
  for (let x = 96; x <= 176; x += 4) {
    const k = Math.max(0, Math.min(1, (x - d.x0) / (d.x1 - d.x0)));
    assert.ok(perchCamFloor(d, x) >= d.y0 + (d.y1 - d.y0) * k + 2, `over the deck at x ${x}`);
  }
});
