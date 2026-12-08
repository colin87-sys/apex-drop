// Stage C8 (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 3): what a hit looks like. The knockback's own
// clip and the sketchy stand-up at its exit, the lighter hits' poses, the paint scuff along the face.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRiderAnim, LF2_CLIP_DEFS, USED_CLIPS } from '../src/render/riderAnim.js';
import { createPaintRules, STAMP } from '../src/render/paintRules.js';
import { HITFX } from '../src/config.js';

test('C8: the knockback clip is keyed and in the animator\'s set, and ends in the low ride the stand-up starts from', () => {
  const c = LF2_CLIP_DEFS.board_knockback;
  assert.ok(c && c.keys.length >= 3 && USED_CLIPS.includes('board_knockback'));
  assert.equal(c.keys[c.keys.length - 1][0], c.dur);
  // impact: the torso back, the knees straighter than the slide's crouch
  const imp = c.keys[0][1], slide = c.keys[c.keys.length - 2][1];
  assert.ok(imp.lean < 0 && imp.kneeFlex < slide.kneeFlex);
});

test('C8: a knockback plays its clip, the knock\'s exit the sketchy stand-up; a bump a light sketchy landing', () => {
  const a = createRiderAnim();
  a.event({ type: 'smack', knockback: true });
  assert.ok(a.clips().includes('board_knockback'));
  a.event({ type: 'knock-exit' });
  assert.ok(a.clips().includes('board_rideout_sketchy'));
  const b = createRiderAnim();
  b.event({ type: 'wall', sev: 'bump' });
  assert.ok(b.clips().includes('board_land_sketchy'));
  const c = createRiderAnim();
  c.event({ type: 'wall', sev: 'clip' });
  assert.ok(!c.clips().includes('board_land_sketchy'), 'a clip is a flinch only');
  // a hard hit's wall event leaves the pose to its smack
  const d = createRiderAnim();
  d.event({ type: 'wall', sev: 'smack', smack: true });
  assert.ok(!d.clips().includes('board_land_sketchy'));
});

test('C8: a hit on the snow smears SCUFF m of paint along the face at the contact; a clip none', () => {
  const recs = [];
  const rules = createPaintRules({ sink: (kind, z0, x0, z1, x1, hw, a, b, slot) => recs.push({ kind, z0, x0, z1, x1, hw, slot }) });
  const s = { px: 10, pz: 20, heading: 0, lean: 0, steer: 0, speed: 10, onSnow: true, ny: 1, heat: 0, line: false, press: null };
  rules.event({ type: 'wall', sev: 'clip', x: 10, z: 20, nx: 0, nz: -1 }, s);
  assert.equal(recs.length, 0);
  rules.event({ type: 'wall', sev: 'bump', x: 10, z: 20, nx: 0, nz: -1 }, s);
  rules.event({ type: 'smack', ground: true, sev: 'bump', x: 10, z: 20, nx: 0, nz: -1 }, s);
  assert.equal(recs.length, 1, 'one smear a hit');
  const r = recs[0];
  assert.equal(r.kind, STAMP.SEG);
  // along the face (the face runs along x when its normal is -z), centred on the contact
  assert.ok(Math.abs(r.z0 - 20) < 1e-9 && Math.abs(r.z1 - 20) < 1e-9);
  assert.ok(Math.abs(Math.abs(r.x1 - r.x0) - HITFX.SCUFF) < 1e-9 && Math.abs((r.x0 + r.x1) / 2 - 10) < 1e-9);
  assert.equal(r.slot, rules.slot);
});
