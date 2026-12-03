// FEEL 4.3: RUSH, the one number every flight speed effect reads, and the ground bands.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChaseCamera } from '../src/render/camera.js';
import { ApexGame } from '../src/sim/game.js';
import { TICK } from '../src/sim/constants.js';
import { flightFor, flightPace, flightSchedule, groundBandPhase, groundBandSpacing } from '../src/sim/flight.js';
import { rushFov, rushStreak, rushVignette } from '../src/render/rush.js';
import { flyFlight, PILOTS, DEFAULT_FLAGS } from './lib/flight-pilots.mjs';

/** Fly a lap's flight and keep rush, hits and position every tick. */
function rushRun(lap, pilot) {
  const rows = [];
  let hitT = -9, prevMom = 0;
  flyFlight({
    lap, pilot: (g, f) => {
      const fl = g.fl;
      if (fl && typeof fl.rush === 'number') {
        // a hit, scrape or rock strike: any one-tick loss of momentum
        if ((fl.hitT != null && fl.hitT < 0.05) || (fl.mom || 0) < prevMom - 0.03) hitT = g.time;
        prevMom = fl.mom || 0;
        rows.push({ t: g.time, s: g.s, x: g.s - fl.b0, rush: fl.rush, phase: fl.phase, mom: fl.mom || 0, scraped: (fl.scrapes || 0), hitAgo: g.time - hitT, threadX: fl.threadS - fl.b0 });
      }
      return pilot(g, f);
    },
  });
  return rows;
}

test('FEEL 4.3 rush builds: hands off it never falls (bar hits and scrapes) and rises 0.45 or more', () => {
  for (const lap of [0, 1, 2]) {
    const rows = rushRun(lap, PILOTS.HANDS_OFF());
    const wing = rows.filter((r) => r.phase === 'wing' && r.x <= r.threadX);
    assert.ok(wing.length > 600, `lap ${lap}: flew (${wing.length})`);
    let peak = wing[0].rush;
    let scr = wing[0].scraped;
    for (const r of wing) {
      // (a hit or scrape costs momentum by design: the drop after one is the point)
      if (r.hitAgo < 6 || r.scraped !== scr) { peak = r.rush; scr = r.scraped; continue; }
      assert.ok(r.rush >= peak - 0.03, `lap ${lap}: rush fell ${(peak - r.rush).toFixed(3)} at ${r.x.toFixed(0)}`);
      peak = Math.max(peak, r.rush);
    }
    const end = wing[wing.length - 1].rush;
    assert.ok(end - wing[0].rush >= 0.45, `lap ${lap}: rush rose ${(end - wing[0].rush).toFixed(2)} (to ${end.toFixed(2)})`);
  }
});

test('FEEL 4.3 earned speed shows: at the last slipstream ring ACE and HANDS_OFF differ in view, streaks and vignette', () => {
  for (const lap of [0, 1, 2]) {
    const bull = flightSchedule(lap).find((p) => p.kind === 'bull');
    // (the last slipstream ring, or on a lap without rings the last pickup before the thread)
    const last = flightSchedule(lap).filter((p) => p.x < bull.x && !['shard', 'land', 'race'].includes(p.kind)).pop();
    const at = (rows) => rows.find((r) => r.x >= last.x).rush;
    const lazy = at(rushRun(lap, PILOTS.HANDS_OFF()));
    const ace = at(rushRun(lap, PILOTS.ACE()));
    assert.ok(rushFov(ace) - rushFov(lazy) >= 8, `lap ${lap}: view ${rushFov(lazy).toFixed(1)} vs ${rushFov(ace).toFixed(1)}`);
    assert.ok(rushStreak(ace) - rushStreak(lazy) >= 0.25, `lap ${lap}: streaks ${rushStreak(lazy).toFixed(2)} vs ${rushStreak(ace).toFixed(2)}`);
    assert.ok(rushVignette(ace) - rushVignette(lazy) >= 0.05, `lap ${lap}: vignette ${rushVignette(lazy).toFixed(2)} vs ${rushVignette(ace).toFixed(2)}`);
  }
});

test('FEEL 4.3 a dive shows: from level flight a 0.3 s full dive widens the real camera 1.5 degrees or more', () => {
  const g = new ApexGame({ seed: 1337, flight: true, massDrop: true, packSize: 6, ...DEFAULT_FLAGS });
  const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(0, 2) + 10);
  g.s = rift.s0 - 60; g.speed = 50;
  for (const r of g.rivals) r.s = g.s - 300;
  const cam = new THREE.PerspectiveCamera(64, 390 / 844, 0.3, 2200);
  const cc = new ChaseCamera(cam);
  const rider = new THREE.Vector3();
  const at = () => { const w = g.terrain.toDeckWorld(g.s, g.u, g.h); return rider.set(w.x, w.y, w.z); };
  cc.snap(g, at());
  const F = flightFor(0);
  // level flight on the slipstream, well clear of its start
  const x0 = F.sSlip + 120;
  let fov0 = null, f = 0;
  for (; f < 60 / TICK; f++) {
    g.shields = 3;
    const x = g.fl ? g.s - g.fl.b0 : -1;
    const dive = fov0 !== null;
    g.step(TICK, dive ? { pitch: -1 } : {});
    g.consumeEvents();
    cc.update(g, at(), TICK, 'play');
    // (and clear of the stream's surge, whose view kick fades out over its own couple of seconds)
    if (!dive && x >= x0 && !(g.fl && g.fl.streamK)) { fov0 = cam.fov; f = 0; }
    if (dive && f >= Math.round(0.3 / TICK)) break;
  }
  assert.ok(fov0 !== null);
  assert.ok(cam.fov - fov0 >= 1.5, `view widened ${(cam.fov - fov0).toFixed(2)} degrees in a 0.3 s dive`);
});

test('FEEL 4.3 no effect reads forward pace: in the dive (forward pace 24) streaks are 0.3 or more', () => {
  const rows = rushRun(0, PILOTS.HANDS_OFF());
  const F = flightFor(0);
  // the end of the dive, before the join: forward pace is still the float's
  const r = rows.filter((q) => q.phase === 'wing' && q.x < F.sJoin && flightPace(q.x, 0) < 30).pop();
  assert.ok(flightPace(r.x, 0) < 40, `forward pace ${flightPace(r.x, 0).toFixed(0)}`);
  assert.ok(rushStreak(r.rush) >= 0.3, `streaks ${rushStreak(r.rush).toFixed(2)} at ${r.x.toFixed(0)}`);
});

test('FEEL 4.3 bands: crossed per second never falls along the slipstream, 2+ at its start, 6+ at its end', () => {
  for (const lap of [0, 1, 2]) {
    const F = flightFor(lap);
    const bull = flightSchedule(lap).find((p) => p.kind === 'bull');
    let prev = 0;
    for (let x = F.sSlip; x <= bull.x; x += 5) {
      const rate = flightPace(x, lap) / groundBandSpacing(lap, x);
      assert.ok(rate >= prev - 1e-6, `lap ${lap}: bands per second fell at ${x.toFixed(0)}`);
      prev = rate;
      if (x === F.sSlip) assert.ok(rate >= 2, `lap ${lap}: ${rate.toFixed(2)} a second at the slipstream's start`);
    }
    assert.ok(prev >= 6, `lap ${lap}: ${prev.toFixed(2)} a second at the thread`);
    // the phase the terrain is painted with matches the spacing
    const d = groundBandPhase(lap, bull.x) - groundBandPhase(lap, bull.x - 16);
    assert.ok(Math.abs(d - 1) < 0.05, `lap ${lap}: one band in the last 16 m (${d.toFixed(2)})`);
  }
});
