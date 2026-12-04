// Pipe plan P4 (v2-pipe2/FABLE-PIPE-CONTROLS-PLAN.md 2.6, 2.7 and the acceptance rows A10, A11, A12): the push-off,
// the wall hop and the handplant, through the game's own input path (tests/pipethumb.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createControl } from '../src/input/control.js';
import { PIPE } from '../src/config.js';
import { run, wallVisit, outcome, G, GESTURES, WALL_GEOM, wallLocal } from './pipethumb.mjs';

/** A flick away from the wall: on the right wall (TRQR) a flick left, on the left one a flick right (22 deg off). */
const AWAY = { TRQR: () => G.stroke({ deg: 190 }), TRQL: () => G.stroke({ deg: -12 }) };

/** Height share up wall `id` of the point (x, z) (the face is a quarter circle of radius R, full height mid-pipe). */
function shareAt(id, x, z) {
  const g = WALL_GEOM[id], [d] = wallLocal(g, x, z), dd = Math.max(0, Math.min(g.xr, d));
  return (g.R - Math.sqrt(g.R * g.R - dd * dd)) / g.H;
}

/** Play `gesture` `tau` s after the foot of the first wall of the line (v m/s, heading h deg). */
function tryAt(o, vis, gesture, tau) {
  let fired = false;
  const tEnd = vis.upEnd + 2.5;
  return run({ ...o, maxT: tEnd + 0.5, plan: (r, t, api) => { if (!fired && t >= vis.t0 + tau - 1e-6) { fired = true; api.play(gesture()); } } });
}

test('pipe P4 (A10): a flick away from the wall, foot to lip, on a wall climbed past 60%: a push-off, air 0.85 to 1.1 s, back on that wall at 45 to 80%', () => {
  let cells = 0, tries = 0;
  const shares = [], airs = [];
  for (const side of ['TRQR', 'TRQL']) {
    for (const v of [12, 14, 16, 18, 20]) {
      for (const a of [25, 35, 45, 54, 65]) {
        const o = { v, h: side === 'TRQR' ? a : -a, x: side === 'TRQR' ? -88 : -82, z: 1000, hold: true };
        const base = run({ ...o, maxT: 8 });
        const vis = wallVisit(base, 0);
        if (!vis || vis.id !== side) continue;
        const top = base.frames.filter((f) => f.wall === side && f.t <= vis.upEnd + 1e-9).reduce((m, f) => Math.max(m, shareAt(side, f.x, f.z)), 0);
        if (top < 0.6) continue;
        cells++;
        // (the flick is read 0.11 s after the thumb goes down: started from the foot to that much before the lip or
        // the carve's top; a read up to LATE_POP after a lip slash or a carve's top still pushes)
        for (let tau = 0; tau <= vis.upEnd - vis.t0 - 0.11 + 1e-9; tau += 0.1) {
          const r = tryAt(o, vis, AWAY[side], tau);
          tries++;
          const tag = `${side} ${(v * 3.6).toFixed(0)} km/h ${a} deg, at ${tau.toFixed(2)} s`;
          const tk = r.log.find((e) => e.type === 'takeoff' && e.from === side && e.t >= vis.t0);
          assert.ok(tk && tk.kind === 'push', `${tag}: ${tk ? tk.kind : 'no take-off'} (${r.inputs.map((i) => i.sig).join(',')})`);
          const land = r.log.find((e) => e.type === 'land' && e.t > tk.t);
          assert.ok(land, `${tag}: landed`);
          const air = land.t - tk.t;
          assert.ok(air >= 0.85 && air <= 1.1, `${tag}: air ${air.toFixed(2)} s`);
          const f = r.frames.find((q) => q.t >= land.t - 1e-9);
          assert.equal(f.wall, side, `${tag}: back on ${f.wall}`);
          const sh = shareAt(side, f.x, f.z);
          assert.ok(sh >= 0.45 && sh <= 0.8, `${tag}: landed at ${(sh * 100).toFixed(0)}%`); shares.push(sh); airs.push(air);
          assert.equal(r.r.stats.respawns, 0, `${tag}: respawn`);
        }
      }
    }
  }
  assert.ok(cells >= 30 && tries >= 300, `${cells} cells, ${tries} tries`);
  console.log(`# A10: ${cells} cells, ${tries} tries; landed ${(Math.min(...shares) * 100).toFixed(0)} to ${(Math.max(...shares) * 100).toFixed(0)}%, air ${Math.min(...airs).toFixed(2)} to ${Math.max(...airs).toFixed(2)} s`);
});

test('pipe P4 (A11): a tap on a carve that tops out past 60% is a WALL HOP, every time', () => {
  let tries = 0;
  for (const [v, a] of [[11, 45], [12, 45], [12, 30], [16, 15], [18, 15]]) {
    const o = { v, h: a, x: -88, z: 1000, hold: true };
    const base = run({ ...o, maxT: 8 });
    const vis = wallVisit(base, 0);
    const b = outcome(base, vis, vis.upEnd + 2.5);
    if (b.kind !== 'carve') continue;
    const top = base.frames.filter((f) => f.wall === vis.id && f.t <= vis.upEnd + 1e-9).reduce((m, f) => Math.max(m, shareAt(vis.id, f.x, f.z)), 0);
    if (top < 0.6) continue;
    for (let tau = 0; tau <= vis.upEnd - vis.t0 - 0.08; tau += 0.1) {
      const r = tryAt(o, vis, GESTURES.tap, tau);
      tries++;
      const hop = r.log.find((e) => e.type === 'wall-trick' && e.name === 'WALL HOP');
      assert.ok(hop, `${(v * 3.6).toFixed(0)} km/h ${a} deg, tap at ${tau.toFixed(2)} s: ${r.log.filter((e) => e.type === 'wall' || e.type === 'takeoff').map((e) => e.kind).join(',')}`);
      assert.equal(r.r.stats.respawns, 0);
    }
  }
  assert.ok(tries >= 20, `${tries} tries`);
});

test('pipe P4 (A12): the duck kept through the lip is a HANDPLANT of up to 1.0 s, back down at 3 m/s or more, speed within 5% of a lip slash', () => {
  const o = { v: 16, h: 45, x: -88, z: 1000, hold: true };
  const base = run({ ...o, maxT: 8 });
  const vis = wallVisit(base, 0);
  const speedOff = (r, from) => { const f = r.frames.find((q) => q.t > from && !q.wall); return f ? f.speed : NaN; };
  const lip = base.log.find((e) => e.type === 'wall' && e.kind === 'lip');
  assert.ok(lip, 'the plain line is a lip slash');
  const slashSpeed = speedOff(base, lip.t);
  for (const keep of [400, 800, 2000]) {
    // a drag down of 45 px kept `keep` ms past the lip (the thumb goes down 0.6 s before the lip)
    const lead = 0.6;
    const r = tryAt(o, vis, () => G.stroke({ deg: 90, len: 45, ms: 300, prof: G.minjerk, keep: lead * 1000 - 314 + keep }), vis.upEnd - vis.t0 - lead + 0.05);
    const st = r.log.find((e) => e.type === 'wall-plant' && e.phase === 'start'), end = r.log.find((e) => e.type === 'wall-plant' && e.phase === 'end');
    assert.ok(st && st.name === 'HANDPLANT' && end, `kept ${keep} ms: ${st ? st.name : 'no plant'}`);
    assert.ok(end.time <= PIPE.PLANT_T + 1e-6 && Math.abs(end.time - Math.min(PIPE.PLANT_T, keep / 1000)) <= 0.12, `kept ${keep} ms: planted ${end.time.toFixed(2)} s`);
    const tr = r.log.find((e) => e.type === 'wall-trick' && e.kind === 'plant');
    assert.equal(tr.points, Math.round(PIPE.HANDPLANT + PIPE.HANDPLANT_PER_S * end.time));
    const after = r.frames.find((f) => f.t > end.t);
    assert.ok(after.ws <= -PIPE.PLANT_OUT + 1e-6, `back down at ${(-after.ws).toFixed(2)} m/s`);
    const sp = speedOff(r, end.t);
    assert.ok(Math.abs(sp - slashSpeed) <= 0.05 * slashSpeed, `kept ${keep} ms: off the wall at ${sp.toFixed(2)} m/s, a lip slash ${slashSpeed.toFixed(2)}`);
    assert.equal(r.r.stats.respawns, 0);
  }
});

test('pipe P4: control.js on a wall: a flick away from it or down is push; toward it a carve; up a pop', () => {
  const q = [];
  const c = createControl({ drain: () => q.splice(0), steer: () => 0, holding: () => false });
  const left = { mode: 'RIDE', time: 0, wallRide: { ws: 3, g: { side: -1 } } }, right = { mode: 'RIDE', time: 0, wallRide: { ws: 3, g: { side: 1 } } };
  const flick = (r, dir) => { q.push({ type: 'flick', dir, t: 0 }); return c.input(r); };
  assert.equal(flick(left, 'right').push, 'right');
  assert.equal(flick(left, 'down-right').push, 'down-right');
  assert.equal(flick(right, 'left').push, 'left');
  assert.equal(flick(right, 'down').push, 'down');
  assert.ok(!flick(right, 'down').slash, 'a flick down on the way up is a cutback, not a SLASH');
  const tw = flick(left, 'left');
  assert.ok(!tw.push && tw.preFlick === 'left', 'toward the wall: no push (a carve, as before)');
  const up = flick(left, 'up-right');
  assert.ok(up.pop && up.popDir === 'up-right' && !up.push, 'up-right is the swiped pop');
  const down = { mode: 'RIDE', time: 0, wallRide: { ws: -3, g: { side: 1 } } };
  assert.ok(!flick(down, 'left').push, 'on the way down: no push');
});
