// Round 2 N5 (junkyard-proto/v2-natural/FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 6.4): the Shelf as a cliff, its
// crag and buttresses, the trail signs, the split sign's second line and the feature name cards.
//
//   1. The Shelf is 5.5 m with a 2 degree lip, and the courts line still flies it as ridden in the prototype (about
//      1.7 s, landing near pz 327, the Cannon's lip about 3.4 s later).
//   2. The buttresses stand about 4.5 m over the lip's snow and are solid; ridden at three speeds and 1.5 m either
//      side of the line (tests/rideall.mjs), no ride of the Shelf touches them, nor the face, nor a trail sign.
//   3. Sightline (item 8): from the courts line's chase camera at pz 160 to 166, the top 2 m of each buttress is in
//      the frame and the ray to it clears the snow, the Drift's (the Wedge, CTK1) lip included.
//   4. The trail signs stand on the snow off every named line, with a face in the atlas and colliders; WR-SPLIT's
//      right panel reads "via BACKCOUNTRY" under STREET.
//   5. Each feature card shows on the line that passes it (courts, glade, gut, spurRight).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as L from '../src/park/layout.js';
import { COLLIDERS } from '../src/park/colliders.js';
import { buttressStations, buttressTop, faceGrid } from '../src/park/crags.js';
import { snowAt, kickerLipPz } from '../src/park/terrain.js';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createChaseCamera } from '../src/render/camera.js';
import { createZoneLook } from '../src/render/zoneLook.js';
import { atlasRect } from '../src/render/graffiti.js';
import { CAMERA } from '../src/config.js';
import { cases, runCase } from './rideall.mjs';

const DT = 1 / 120;
const SHELF = L.KICKERS.find((k) => k.id === 'CTK2');
const DRIFT = L.KICKERS.find((k) => k.id === 'CTK1');
const BUTTS = L.CRAGS.filter((c) => c.above);

test('N5: the Shelf is 5.5 m, and the courts line flies it as ridden in the prototype', () => {
  assert.equal(SHELF.H, 5.5);
  assert.equal(SHELF.lip, 2);
  const r = createRider(), ap = createAutopilot({ line: 'courts', tricks: false });
  let off = null, land = null, cannon = null;
  for (let t = 0; t < 60 && r.z < 420; t += DT) {
    r.step(DT, ap.input(r));
    for (const e of r.events.splice(0)) {
      if (e.type === 'takeoff' && Math.abs(r.z - 298) < 2) off = { t, z: r.z };
      else if (e.type === 'land' && off && !land) land = { t, z: r.z };
      else if (e.type === 'takeoff' && land && !cannon && r.z > 390) cannon = t;
    }
  }
  assert.ok(off && land && cannon, 'took off the Shelf, landed, took off the Cannon');
  const air = land.t - off.t;
  console.log(`the Shelf: air ${air.toFixed(2)} s, lands pz ${land.z.toFixed(1)}, ${(cannon - land.t).toFixed(2)} s to the Cannon`);
  assert.ok(air >= 1.55 && air <= 1.85, `air ${air.toFixed(2)} s`);
  assert.ok(land.z >= SHELF.land[0] && land.z <= SHELF.land[1], `lands at pz ${land.z.toFixed(1)} in ${SHELF.land}`);
  assert.ok(cannon - land.t <= 4, `${(cannon - land.t).toFixed(2)} s to the Cannon`);
});

test('N5: the crag, the face under the lip and two solid buttresses standing over it, either side of the take-off', () => {
  const face = L.CRAGS.find((c) => c.id === 'SHELF-FACE');
  assert.ok(face && !face.solid, 'the face is drawn, never solid');
  const lipZ = kickerLipPz(SHELF);
  // the face's top row is past the lip (no rock on the ridden surface), its foot below the drop
  const g = faceGrid(face);
  for (const p of g[0]) assert.ok(p[2] > lipZ, `the top row at pz ${p[2].toFixed(2)} is past the lip`);
  assert.equal(BUTTS.length, 2);
  const half = SHELF.W / 2;
  for (const b of BUTTS) {
    assert.ok(b.solid, `${b.id} is solid`);
    // over the lip's snow at the take-off's edge on its side
    const lipY = snowAt(SHELF.c[0] + Math.sign(b.a[0] - SHELF.c[0]) * half, lipZ);
    assert.ok(buttressTop(b) - lipY >= 4.4, // (4.5 m less the snow's noise)
      `${b.id} stands ${(buttressTop(b) - lipY).toFixed(2)} m over the lip`);
    for (const s of buttressStations(b)) assert.ok(Math.abs(s.x - SHELF.c[0]) - (b.thick || 2) / 2 >= half, `${b.id} at px ${s.x.toFixed(1)} clear of the take-off's width`);
    assert.ok(COLLIDERS.filter((c) => c.group === b.id && c.cls === 'solid').length >= 3, `${b.id}: colliders`);
  }
  // the horns are gone (the crag replaces them)
  assert.ok(!L.FEATURE_ROCKS.some((k) => /HORN/.test(k.id)));
});

test('N5: ridden at three speeds and 1.5 m either side, with every pop, the Shelf touches no buttress, face or sign', () => {
  const list = cases().filter((c) => c.id === 'CTK2');
  assert.ok(list.length >= 9, `${list.length} cases`);
  const bad = [];
  for (const c of list) {
    const o = runCase(c);
    assert.ok(o.reached && o.launched, `${c.speed} ${c.off} ${c.pop}: reached and launched`);
    const hit = o.crashes.map((x) => x.solid).filter((id) => /SHELF|TS-/.test(id));
    if (hit.length || o.respawns.length) bad.push(`${c.speed} ${c.off} ${c.pop}: ${[...hit, ...o.respawns].join(', ')}`);
  }
  assert.deepEqual(bad, []);
});

// The plan's item 8 asks for 2 m of each buttress over the Drift's lip line. Measured, the Drift (5 m wide) is in the
// middle of the frame and the buttresses well to its left and right, so the Drift's lip does not stand in front of
// them: the snow between does. The test is the sightline itself: from the camera, the ray to each buttress's top
// 2 m clears the snow (the Drift's lip included) all the way, and that point is in the frame. The lip line's height
// in the frame is printed beside it (a buttress below it is seen against the snow beyond, not the sky).
test('N5 item 8: from the courts line at pz 160 to 166, the top 2 m of each buttress is in sight, over the snow', () => {
  const W = 844, H = 390; // a landscape phone, the narrower vertical view
  const cam = new THREE.PerspectiveCamera(CAMERA.FOV_LANDSCAPE, W / H, CAMERA.NEAR, CAMERA.FAR);
  const chase = createChaseCamera(cam);
  const view = (r) => ({ ...r, heading: r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading });
  const r = createRider(), ap = createAutopilot({ line: 'courts', tricks: false });
  chase.reset(view(r));
  const frames = [];
  for (let t = 0; t < 40 && r.z < 166; t += DT) {
    r.step(DT, ap.input(r));
    for (const e of r.events.splice(0)) if (e.type === 'land') chase.onLand(e.drop || 0);
    chase.update(view(r), DT);
    if (r.z >= 160) { cam.updateMatrixWorld(); frames.push({ z: r.z, cam: cam.clone() }); }
  }
  assert.ok(frames.length > 10, 'frames between pz 160 and 166');
  const lipZ = kickerLipPz(DRIFT);
  const clearRay = (from, to) => {
    for (let i = 1; i < 400; i++) {
      const t = i / 400, x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t, pz = -(from.z + (to.z - from.z) * t);
      if (snowAt(x, pz) > y + 0.05) return false;
    }
    return true;
  };
  for (const [n, { z, cam: c }] of frames.entries()) {
    let lipLine = -Infinity;
    for (let x = DRIFT.c[0] - DRIFT.W / 2; x <= DRIFT.c[0] + DRIFT.W / 2; x += 0.5) lipLine = Math.max(lipLine, new THREE.Vector3(x, snowAt(x, lipZ), -lipZ).project(c).y);
    const note = [];
    for (const b of BUTTS) {
      const s = buttressStations(b).reduce((a, q) => (q.y1 > a.y1 ? q : a));
      const p2 = new THREE.Vector3(s.x, s.y1 - 2, -s.z), ndc = p2.clone().project(c);
      assert.ok(Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1, `pz ${z.toFixed(1)}: ${b.id} in the frame`);
      assert.ok(clearRay(c.position, p2), `pz ${z.toFixed(1)}: the snow hides ${b.id}'s top 2 m`);
      note.push(`${b.id} x ${ndc.x.toFixed(2)} y ${ndc.y.toFixed(2)}`);
    }
    if (n === 0) console.log(`pz ${z.toFixed(1)}: the Drift's lip line at y ${lipLine.toFixed(2)}; the buttresses' top 2 m: ${note.join(', ')}`);
  }
});

test('N5: the trail signs stand off every line, with an atlas face and colliders; the split sign says via BACKCOUNTRY', () => {
  const signs = L.SCENERY_BOXES.filter((b) => b.kind === 'trailsign');
  assert.deepEqual(signs.map((b) => b.id).sort(), ['TS-CLIFF', 'TS-GLADE', 'TS-GUT', 'TS-PASS', 'TS-SPINE']);
  const seg = (x, z, [ax, az], [bx, bz]) => {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  };
  for (const b of signs) {
    assert.doesNotThrow(() => atlasRect(b.face), `${b.id}: face ${b.face}`);
    assert.ok(COLLIDERS.some((c) => c.id === b.id), `${b.id}: board`);
    assert.equal(COLLIDERS.filter((c) => c.id.startsWith(`${b.id}-post`)).length, 2, `${b.id}: two posts`);
    for (const [name, P] of Object.entries(L.LINES)) {
      let d = Infinity;
      for (let i = 0; i + 1 < P.length; i++) d = Math.min(d, seg(b.c[0], b.c[1], P[i], P[i + 1]));
      assert.ok(d - b.sx / 2 >= 2, `${b.id} stands ${(d - b.sx / 2).toFixed(1)} m from line ${name}`);
    }
  }
  const split = L.SCENERY_BOXES.find((b) => b.id === 'WR-SPLIT');
  const right = split.panels.findIndex(([t]) => t === 'STREET');
  assert.equal(split.subs[right], 'SUB BACKCOUNTRY');
  assert.doesNotThrow(() => atlasRect('SUB BACKCOUNTRY'));
});

test('N5 item 4: each feature card shows on the line that passes it, 2 s or more from any other card', () => {
  const want = { courts: ['THE SHELF'], glade: ['THE GLADE'], gut: ['THE GUT', "TRAPPER'S CABIN"], spurRight: ['THE SPINE'] };
  const feature = new Set(L.FEATURE_CARDS.map((f) => f.name));
  for (const [line, names] of Object.entries(want)) {
    const r = createRider(), ap = createAutopilot({ line, railPops: true, tricks: false }), cards = [];
    const look = createZoneLook({ hud: { zone: (n, sub) => cards.push({ n, sub, t: r.time }) } });
    while (r.time < 60 && r.z < 520) { r.step(DT, ap.input(r)); look.update(r, DT); }
    assert.deepEqual(cards.filter((c) => feature.has(c.n)).map((c) => c.n), names, `${line}: ${cards.map((c) => c.n).join(', ')}`);
    for (let i = 1; i < cards.length; i++) assert.ok(cards[i].t - cards[i - 1].t >= 2 - 1e-6, `${line}: ${cards[i].n} over ${cards[i - 1].n}`);
  }
  // the Shelf's card comes before its lip with time to read it
  const r = createRider(), ap = createAutopilot({ line: 'courts', tricks: false });
  let shown = null, lip = null;
  const look = createZoneLook({ hud: { zone: (n) => { if (n === 'THE SHELF') shown = r.time; } } });
  while (r.time < 60 && r.z < 300) { r.step(DT, ap.input(r)); look.update(r, DT); if (lip === null && r.z >= 298) lip = r.time; }
  assert.ok(shown !== null && lip - shown >= 2, `THE SHELF card ${(lip - shown).toFixed(2)} s before the lip`);
});
