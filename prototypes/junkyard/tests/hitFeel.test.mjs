// Stage C7 (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 3): how a hit feels. The hit's voice by material
// and impulse, the events carry what the view needs (where, which way, the material), the rider's squash and roll
// kick by severity, and the knockback's camera push.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HIT_VOICES, KNOCK_VOICE, hitGain, hitVoice } from '../src/audio/cues.js';
import { HITFX, CAMERA } from '../src/config.js';
import { createRider } from '../src/sim/rider.js';
import { GROUND_WALLS, COLLIDERS } from '../src/park/colliders.js';
import { createRiderFrame, snapRider } from '../src/render/riderFrame.js';
import { createChaseCamera } from '../src/render/camera.js';

const DT = 1 / 120;
const SEVS = ['clip', 'bump', 'smack', 'knockback'];

test('C7: the feel tables rise with the severity', () => {
  for (const k of ['SHAKE', 'SPRAY', 'HAPTIC']) for (let i = 1; i < SEVS.length; i++) assert.ok(HITFX[k][SEVS[i]] > HITFX[k][SEVS[i - 1]] || (k === 'HAPTIC' && i === 1), `${k} ${SEVS[i]}`);
  for (let i = 1; i < SEVS.length; i++) assert.ok(HITFX.SQUASH[SEVS[i]] > HITFX.SQUASH[SEVS[i - 1]]);
});

test('C7: the hit voice: one recipe per collider material, scaled by the impulse, a low thud added on a knockback', () => {
  const mats = new Set([...COLLIDERS, ...GROUND_WALLS].map((c) => c.mat).filter(Boolean));
  for (const m of mats) assert.ok(HIT_VOICES[m], `a voice for ${m}`);
  assert.equal(hitGain(0), HITFX.SOUND_K_MIN);
  assert.equal(hitGain(7), 0.5);
  assert.equal(hitGain(40), 1);
  const soft = hitVoice('wood', 3.5), hard = hitVoice('wood', 14);
  assert.equal(soft.length, HIT_VOICES.wood.length);
  for (let i = 0; i < soft.length; i++) assert.ok(Math.abs(soft[i].peak - hard[i].peak * HITFX.SOUND_K_MIN) < 1e-9);
  assert.equal(hitVoice('metal', 20, { knockback: true }).length, HIT_VOICES.metal.length + KNOCK_VOICE.length);
  assert.ok(hitVoice('nothing', 5).length > 0, 'an unknown material still sounds');
});

// a hit on the chalet's uphill face (as groundLaw.test.mjs)
const CHALET = GROUND_WALLS.find((w) => w.id === 'CT-CHALET1');
function hit(v, ang) {
  const x = (CHALET.px0 + CHALET.px1) / 2, z = CHALET.pz0;
  const r = createRider({ spawn: { x: x - Math.sin(ang) * 6, z: z - Math.cos(ang) * 6, heading: ang } });
  const ev = [];
  for (let t = 0; t < 1; t += DT) {
    if (!ev.some((e) => e.type === 'wall') && r.mode === 'RIDE') { r.speed = v; r.heading = ang; }
    r.step(DT, {});
    ev.push(...r.events); r.events.length = 0;
  }
  return ev;
}

test('C7: a hit on the snow says where, which way and what it hit', () => {
  const w = hit(20, Math.PI / 4).find((e) => e.type === 'wall' && e.sev);
  assert.ok(w && Number.isFinite(w.x) && Number.isFinite(w.z) && w.nz < -0.9 && w.mat, JSON.stringify(w));
  const s = hit(20, 0).find((e) => e.type === 'smack');
  assert.ok(s && s.knockback && s.mat && s.I > 10, JSON.stringify(s));
});

test('C7: the rider squashes and rolls away from the object by the severity', () => {
  const r = createRider({ spawn: { x: (CHALET.px0 + CHALET.px1) / 2, z: CHALET.pz0 - 20, heading: 0 } });
  const snap = snapRider(r);
  const run = (e, T) => {
    const rf = createRiderFrame();
    rf.frame({ dt: DT, adt: DT, alpha: 1, prev: null, now: snap, rider: r });
    if (e) rf.event(e);
    let o, sq = 0;
    for (let t = 0; t < T; t += DT) { o = rf.frame({ dt: DT, adt: DT, alpha: 1, prev: null, now: snap, rider: r }); sq = Math.max(sq, o.squash); }
    return { roll: o.roll, sq };
  };
  // heading 0 (travel +z): a positive steer turns toward (1, 0); an object on the left pushes the normal to +x
  const base = run(null, HITFX.ROLL_T / 2), bump = run({ type: 'wall', sev: 'bump', nx: 1, nz: 0 }, HITFX.ROLL_T / 2);
  const kick = (bump.roll - base.roll) * 180 / Math.PI;
  assert.ok(Math.abs(kick - HITFX.ROLL.bump) < 0.5, `roll kick ${kick.toFixed(2)} deg`);
  assert.ok(bump.sq > 0 && base.sq === 0);
  const left = run({ type: 'wall', sev: 'bump', nx: -1, nz: 0 }, HITFX.ROLL_T / 2);
  assert.ok(left.roll < base.roll, 'the other side rolls the other way');
  // over by ROLL_T and the bump's squash time
  const after = run({ type: 'wall', sev: 'bump', nx: 1, nz: 0 }, HITFX.ROLL_T + 0.05), after0 = run(null, HITFX.ROLL_T + 0.05);
  assert.ok(Math.abs(after.roll - after0.roll) < 1e-9);
  // a smack squashes harder than a bump; a clip not at all
  assert.ok(run({ type: 'smack', nx: 1, nz: 0 }, 0.2).sq > bump.sq);
  assert.equal(run({ type: 'wall', sev: 'clip', nx: 1, nz: 0 }, 0.2).sq, 0);
});

test('C7: a knockback pushes the camera away from the object, gone after KICK_T', () => {
  const r = createRider({ spawn: { x: (CHALET.px0 + CHALET.px1) / 2, z: CHALET.pz0 - 20, heading: 0 } });
  r.speedNow = r.speed;
  const pos = (kick, T) => {
    const cam = new THREE.PerspectiveCamera(CAMERA.FOV_LANDSCAPE, 2, CAMERA.NEAR, CAMERA.FAR), ch = createChaseCamera(cam);
    ch.reset(r);
    if (kick) ch.kick(1, 0);
    for (let t = 0; t < T; t += DT) ch.update(r, DT);
    return cam.position.clone();
  };
  const a = pos(false, 0.05), b = pos(true, 0.05);
  assert.ok(b.x - a.x > HITFX.KICK * 0.5 && Math.abs(b.z - a.z) < 1e-6, `pushed ${(b.x - a.x).toFixed(3)} m`);
  const c = pos(false, HITFX.KICK_T + 0.05), d = pos(true, HITFX.KICK_T + 0.05);
  assert.ok(c.distanceTo(d) < 1e-6);
});
