// Balloons (FEEL.md 5.3): party-balloon bunches swaying on the race clock; every pickup is the
// rider's own; a rival ahead bursts one or two balloons off a bunch on your screen (cosmetic).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLIGHT_BALLOON, balloonU, flightSchedule, flightFor, flightPace, rivalBalloonPasses, flightLine, flightSec } from '../src/sim/flight.js';
import { flyFlight, PILOTS } from './lib/flight-pilots.mjs';
import { MountainTerrain } from '../src/sim/terrain.js';
import { FlightPickups, BUNCH, rivalBurst } from '../src/render/flightPickups.js';

const bunches = (lap) => flightSchedule(lap).filter((p) => p.kind === 'balloon');

test('B1 the sway is on the race clock, 4 m each way, and each bunch is in reach of the last at any phase', () => {
  assert.equal(bunches(1).length, 3, 'lap 2: three bunches');
  for (const lap of [0, 1, 2]) {
    const P = bunches(lap);
    for (const p of P) {
      let lo = 1e9, hi = -1e9;
      for (let t = 0; t < FLIGHT_BALLOON.period; t += 0.05) { const u = balloonU(p, t); lo = Math.min(lo, u); hi = Math.max(hi, u); }
      assert.ok(Math.abs(hi - lo - 2 * FLIGHT_BALLOON.sway) < 0.1, `lap ${lap + 1}: sways ${(hi - lo).toFixed(1)} m`);
      // (the same place for everyone: it depends on the race clock alone)
      assert.equal(balloonU(p, 12.3), balloonU({ ...p }, 12.3));
    }
    for (let k = 1; k < P.length; k++) {
      const a = P[k - 1], b = P[k];
      let tt = 0;
      for (let x = a.x; x < b.x; x += 1) tt += 1 / flightPace(x, lap);
      const allowed = tt <= 0.55 ? (4 * tt) / 0.55 : 4 + ((tt - 0.55) * 2) / 0.2;
      for (let t0 = 0; t0 < FLIGHT_BALLOON.period; t0 += 0.1) {
        const du = Math.abs(balloonU(b, t0 + tt) - balloonU(a, t0));
        const need = Math.max(0, du - 2 * (FLIGHT_BALLOON.r + 0.5) + 2); // (through each, 1 m inside its rim)
        assert.ok(need <= allowed + 1e-6, `lap ${lap + 1} #${k} phase ${t0.toFixed(1)}: ${need.toFixed(1)} m in ${tt.toFixed(2)} s`);
      }
    }
  }
});

test('B2 a rival crossing a bunch changes nothing of yours: got, boost, score', () => {
  const run = (rival) => flyFlight({
    lap: 1, pilot: PILOTS.ACE(5),
    setup: rival ? (g, { rift }) => {
      // one rival flying the first bunch's line, 30 m ahead of you through the dive
      const p = bunches(1)[0];
      const r = g.rivals[0];
      r.s = g.s + 30;
      r.u = balloonU(p, 0);
    } : null,
  });
  const a = run(false), b = run(true);
  const balloonsGot = (r) => r.g.lastFlight && [r.ev.filter((e) => e.type === 'ringPass' && e.kind === 'balloon').map((e) => e.i).join(',')];
  assert.deepEqual(balloonsGot(b), balloonsGot(a));
  assert.equal(b.ev.filter((e) => e.type === 'ringPass' && e.kind === 'balloon').length, 3, 'all three still yours to pop');
  // and the rule itself never touches the game: a pure function of positions
  const sched = flightSchedule(1);
  const p = sched.find((q) => q.kind === 'balloon');
  const prev = new Map([[7, 1000 + p.x - 2]]);
  const h = flightLine(p.x, 1, { h: 0, slope: 0 }).h + p.off * flightSec(p.x, 1);
  const out = rivalBalloonPasses(sched, 1000, 1, [{ id: 7, s: 1000 + p.x + 2, u: balloonU(p, 5), h }], prev, 5, 1000 + p.x - 60);
  assert.equal(out.length, 1, 'a rival 60 m ahead flying through it is seen');
  const far = rivalBalloonPasses(sched, 1000, 1, [{ id: 7, s: 1000 + p.x + 2, u: balloonU(p, 5), h }], new Map([[7, 1000 + p.x - 2]]), 5, 1000 + p.x - 200);
  assert.equal(far.length, 0, 'not from 200 m back');
  const behind = rivalBalloonPasses(sched, 1000, 1, [{ id: 7, s: 1000 + p.x + 2, u: balloonU(p, 5), h }], new Map([[7, 1000 + p.x - 2]]), 5, 1000 + p.x + 10);
  assert.equal(behind.length, 0, 'not behind you');
});

test('B3 a rival pass bursts one or two and leaves at least 4; they grow back', () => {
  for (let seed = 0; seed < 50; seed++) {
    const alive = new Array(7).fill(true);
    for (let k = 0; k < 6; k++) {
      for (const j of rivalBurst(alive, seed * 13 + k)) alive[j] = false;
      assert.ok(alive.filter(Boolean).length >= BUNCH.min, `seed ${seed}`);
    }
  }
  assert.ok(rivalBurst(new Array(7).fill(true), 1).length >= 1);
});

/** A stand-in for balloons.glb (the real file needs a browser to load): its node names and materials. */
function fakeBunch() {
  const g = new THREE.Group();
  for (let k = 0; k < 7; k++) {
    const n = new THREE.Group();
    n.name = `Balloon${k}`;
    const skin = new THREE.MeshStandardMaterial();
    skin.name = 'Skin';
    n.add(new THREE.Mesh(new THREE.SphereGeometry(1), skin));
    g.add(n);
  }
  const st = new THREE.Group();
  st.name = 'Strings';
  st.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 3, 0.1), new THREE.MeshBasicMaterial()));
  g.add(st);
  return g;
}

test('B4 drawn: after a rival crossing the bunch still shows at least 4; after your pop, none', () => {
  const terrain = new MountainTerrain(1337, { flight: true });
  const r = terrain.flightAt(terrain.layout.biomeStart(1, 2) + 10);
  const fp = new FlightPickups(new THREE.Group());
  fp.balloonModel = fakeBunch();
  fp.start(terrain, r, 'k');
  const i = fp.sched.findIndex((p) => p.kind === 'balloon');
  const p = fp.sched[i];
  const x = r.biomeS0 + p.x;
  const h = flightLine(p.x, 1, { h: 0, slope: 0 }).h + p.off * flightSec(p.x, 1);
  const rival = { id: 3, s: x - 3, u: 0, h };
  const game = { s: x - 80, time: 2, rivals: [rival], fl: null };
  fp.update(game, 0.016);
  assert.equal(fp.balloonsShown(i), 7);
  game.time += 0.05;
  rival.s = x + 2;
  rival.u = balloonU(p, game.time);
  fp.update(game, 0.016);
  const shown = fp.balloonsShown(i);
  assert.ok(shown >= BUNCH.min && shown < 7, `after a rival: ${shown}`);
  assert.equal(fp.events.filter((e) => e.type === 'rivalPop').length, 1, 'a quieter pop for main.js');
  // grown back after the refill time
  game.time += BUNCH.refill + 0.1;
  fp.update(game, 0.016);
  assert.equal(fp.balloonsShown(i), 7, 'refilled');
  // your pop: all of them go
  const got = new Uint8Array(fp.sched.length);
  got[i] = 1;
  game.fl = { r, got, pkNext: 0 };
  game.s = x + 1;
  fp.update(game, 0.016);
  assert.equal(fp.balloonsShown(i), 0, 'popped');
});
