// The object collision census ratchet (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 5.1, stage C0): the
// things a rider passes through that are not pass-through by design, pinned. Each collision stage removes its lines
// here when it fixes them; nothing may add one. tools/physics/collide-census.mjs prints the full table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { census } from '../tools/physics/collide-census.mjs';
import { COLLIDERS, GROUND_WALLS } from '../src/park/colliders.js';

const C = census();

// world-object parts flagged solid that no collider carries (the fir gates, the pass firs, the Lone Birch, the pass
// rocks, the cairns): stage C2 makes them solid
const GHOSTS = ['P-WR1#0', 'G-BF0#0', 'G-BF0#1', 'P-BF1L#0', 'P-BF1R#0', 'P-BC1#0', 'G-BC1#0', 'G-BC1#1', 'P-BC3a#0', 'P-BC3b#0', 'G-SP1#0', 'G-SP1#1',
  'G-SP2#0', 'G-SP2#1', 'G-SP3#0', 'G-SP3#1', 'G-BC4#0', 'G-BC4#1', 'G-GL1#0', 'G-GL1#1', 'G-GL2#0', 'G-GL2#1', 'G-GL3#0', 'G-GL3#1'];
// ground walls thinner than one step at the speed cap (38 m/s at 120 Hz): stage C3's swept test
const THIN_WALLS = ['TR-FENCE', 'PL-PANEL'];
const PINNED = {
  thinPostSnow: 26, // sign, billboard and tent posts on the snow: nothing on the snow (stage C4/C5: a POLE clip)
  lowSolid: 19, // scattered rocks under 1 m: ridden through (stage C5: a bump)
  turnWalls: 390, // ground walls the look-ahead turns the rider along (stage C3 removes it for objects)
};

test('census: no world object flagged solid is passable (ratchet)', () => {
  assert.deepEqual(C.ghostSolid, GHOSTS, 'a stage fixed or added a ghost: update GHOSTS');
});

test('census: ground walls thinner than a step at the cap (ratchet)', () => {
  assert.deepEqual(C.thinWalls, THIN_WALLS);
});

test('census: the other pass-through counts are pinned (ratchet)', () => {
  for (const [k, n] of Object.entries(PINNED)) assert.equal(C[k].length, n, `${k}: ${C[k].length}, pinned ${n}`);
});

test('census: every collider and ground wall carries the law class and the material', () => {
  for (const c of [...COLLIDERS, ...GROUND_WALLS]) {
    assert.ok(['pole', 'trunk', 'wall', 'net'].includes(c.thick), `${c.id}: thick ${c.thick}`);
    assert.ok(['wood', 'metal', 'rock', 'net', 'soft'].includes(c.mat), `${c.id}: mat ${c.mat}`);
  }
  const by = (name) => COLLIDERS.find((c) => c.name === name);
  assert.deepEqual([by('Tree').thick, by('Tree').mat], ['trunk', 'wood']);
  assert.deepEqual([by('Power pole').thick, by('Power pole').mat], ['pole', 'metal']);
  assert.deepEqual([by('Dump truck').thick, by('Dump truck').mat], ['wall', 'metal']);
  assert.deepEqual([by('Net fence').thick, by('Net fence').mat], ['net', 'net']);
  assert.deepEqual([by('Rock').thick, by('Rock').mat], ['wall', 'rock']);
});
