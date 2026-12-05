// World objects, stage W2 (FABLE-WORLD-OBJECTS-PLAN.md 6.2): every object the park scores is drawn somewhere (here,
// by the zone prop files, or by trees.js), the wobble slots fit the shader, and the drawn objects stay inside their
// share of the triangle budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OBJECTS, OBJECT_BY_ID } from '../src/park/objects.js';
import { BONK_TARGETS } from '../src/park/zones.js';
import { SCENERY_BOXES, SCENERY_CABLES, SCENERY } from '../src/park/layout.js';
import { snowAt } from '../src/park/terrain.js';
import { PropBuilder, WOBBLE_IDS } from '../src/render/props/builder.js';
import { WOBBLE_SLOTS } from '../src/render/shaderLib.js';
import { buildObjectProps, drawnHere, OBJECT_TREES, OBJECT_WOBBLE_IDS, knockPieces, scrapTokens, goldDotPieces, objectPivot } from '../src/render/props/objects.js';
import { GOLD_DOTS } from '../src/park/objects.js';

const trisOf = (pb) => {
  if (!pb.parts.length) return 0;
  const { geo, ink } = pb.build();
  return geo.getAttribute('position').count / 3 + (ink ? ink.getAttribute('position').count / 3 : 0);
};
const one = (id) => {
  const pb = new PropBuilder();
  for (const w of ['garden', 'mountain']) buildObjectProps(() => pb, w, id);
  return pb;
};

test('every world object is drawn: by props/objects.js, by trees.js, or as the scenery or bonk it names', () => {
  const sceneryIds = new Set([...SCENERY_BOXES.map((b) => b.id), ...SCENERY_CABLES.map((c) => c.id), 'canopy', 'D3']);
  const trees = new Set(OBJECT_TREES.map((t) => t.obj));
  for (const o of OBJECTS) {
    if (o.verb === 'knock') { assert.equal(knockPieces().filter((p) => p.id === o.id).length, o.pieces.length, o.id); continue; }
    if (o.verb === 'scrap') { assert.equal(scrapTokens().filter((t) => t.id === o.id).length, o.pts.length, o.id); continue; }
    if (trees.has(o.id)) continue;
    // stage N2: a GOLD over that is part of another object's prop (a bar's top, the Culvert's crown, the arch's tube)
    if (o.drawnBy) { assert.ok(OBJECT_BY_ID[o.drawnBy] && drawnHere(OBJECT_BY_ID[o.drawnBy]), `${o.id}: drawn by ${o.drawnBy}`); continue; }
    if (drawnHere(o)) { assert.ok(one(o.id).parts.length > 0, `${o.id} draws nothing`); continue; }
    const bonk = BONK_TARGETS.some((b) => b.id === o.existing || Math.hypot(b.x - o.at[0], b.z - o.at[1]) < 0.6);
    // (YDH1b is the bonk of the Plumb's hung block, scenery YDH1)
    const ex = o.existing && o.existing.replace(/^YDH1b$/, 'YDH1');
    assert.ok(bonk || sceneryIds.has(ex) || (ex && SCENERY[ex]), `${o.id}: not drawn and no existing prop (${o.existing})`);
  }
  assert.ok(SCENERY.canopy, 'the pit tent (U-GD1) is the Garden canopy');
});

test('the trees to pass and the tree gates join the instanced trees at their places', () => {
  for (const o of OBJECTS.filter((q) => (q.kind === 'fir' || q.kind === 'birch') && drawnHere(q))) {
    const pts = o.verb === 'gate' ? [o.a, o.b] : [o.at];
    for (const [x, z] of pts) assert.ok(OBJECT_TREES.some((t) => t.obj === o.id && t.px === x && t.pz === z), o.id);
  }
});

test('wobble: every ring, tap and flag gate drawn here has a slot, a pivot, and the slots fit the shader', () => {
  assert.ok(WOBBLE_IDS.length <= WOBBLE_SLOTS, `${WOBBLE_IDS.length} > ${WOBBLE_SLOTS}`);
  for (const o of OBJECTS.filter((q) => q.verb === 'ring')) assert.ok(OBJECT_WOBBLE_IDS.includes(o.id), o.id);
  for (const id of OBJECT_WOBBLE_IDS) {
    assert.ok(WOBBLE_IDS.includes(id));
    const p = objectPivot(id);
    assert.ok(p && Number.isFinite(p.x + p.y + p.z), id);
  }
});

test('a ring keeps its hole: nothing drawn for it reaches inside the sensor disc', () => {
  for (const o of OBJECTS.filter((q) => q.verb === 'ring')) {
    const pos = one(o.id).build().geo.getAttribute('position');
    const [x, z] = o.at, yc = snowAt(x, z) + o.h; // in the ring's plane only
    let inside = 0;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = -pos.getZ(i);
      if (Math.abs(pz - z) < 0.3 && Math.hypot(px - x, py - yc) < o.innerR - 0.05) inside++;
    }
    assert.equal(inside, 0, `${o.id}: ${inside} vertices inside the hole`);
  }
});

test('N2: a portal keeps its opening: nothing drawn for it reaches where the rider\'s centre passes', () => {
  for (const o of OBJECTS.filter((q) => q.verb === 'portal')) {
    const pos = one(o.id).build().geo.getAttribute('position');
    const [x, z] = o.at, y = snowAt(x, z);
    // (the arch's top tube is its GOLD over's soft beam: a plain pop's head may brush it, as the plan has it)
    const gold = OBJECTS.find((q) => q.drawnBy === o.id && q.tier === 'gold'), roof = gold ? gold.h0 - 0.05 : Infinity;
    let inside = 0;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i) - y, pz = -pos.getZ(i);
      if (Math.abs(pz - z) < 0.3 && Math.abs(px - x) < o.w / 2 - 0.05 && py > o.h0 && py < Math.min(o.h1 ?? Infinity, roof)) inside++;
    }
    assert.equal(inside, 0, `${o.id}: ${inside} vertices inside the opening`);
  }
  // a bar is drawn once, by its LIMBO side, and its GOLD top is painted on it
  for (const o of OBJECTS.filter((q) => q.bar)) assert.equal(drawnHere(o), o.verb === 'under', o.id);
});

test('budget: the drawn objects add under 16k triangles to the whole park, 2.6k at one place; the dynamic meshes under 5k', () => {
  let total = 0, worst = 0, worstId = null;
  for (const o of OBJECTS) {
    if (!drawnHere(o)) continue;
    const t = trisOf(one(o.id));
    total += t;
    if (t > worst) { worst = t; worstId = o.id; }
  }
  assert.ok(total < 16000, `objects ${total} triangles`);
  assert.ok(worst < 2600, `${worstId} ${worst} triangles`);
  const dyn = knockPieces().reduce((a, p) => a + p.geo.getAttribute('position').count / 3, 0) + scrapTokens().length * 24 + goldDotPieces().length * 8;
  // (4k before stage N1; N1's eight GOLD arcs and their dots add 1,008: the plan's +1,000 for N1, in 150 m chunks)
  assert.ok(dyn <= 5000, `knock, scrap and gold dots ${dyn} triangles`);
});

test('N1: only GOLD arcs are drawn gold, and each has its six gold dots on the PERFECT POP flight', () => {
  const tok = scrapTokens();
  for (const o of OBJECTS.filter((q) => q.verb === 'scrap')) {
    const mine = tok.filter((t) => t.id === o.id);
    assert.ok(mine.every((t) => t.gold === (o.tier === 'gold')), o.id);
    const dots = goldDotPieces().filter((d) => d.id === `${o.id}:dot`);
    assert.equal(dots.length, o.tier === 'gold' ? GOLD_DOTS : 0, o.id);
    for (const d of dots) assert.ok(Number.isFinite(d.x + d.y + d.z) && d.y > snowAt(d.x, d.z), `${o.id}: a dot under the snow`);
  }
  // the dots are never a token: no scrap event id matches them
  assert.ok(goldDotPieces().every((d) => !OBJECTS.some((o) => o.id === d.id)));
});
