// The object collision census (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 1 and 5.1, stage C0): every
// collider and every world-object part, what the rider meets on the snow and in the air today, read from the data
// the sim reads (park/colliders.js COLLIDERS and GROUND_WALLS, park/objects.js collidersOf). Static: no ride, so no
// probe noise. tests/collideCensus.test.mjs pins the pass-through lists (a ratchet: each collision stage removes its
// lines, nothing may add one).
//
// `node tools/physics/collide-census.mjs` prints the table and the lists; `census()` returns them.
import { COLLIDERS, GROUND_WALLS } from '../../src/park/colliders.js';
import { OBJECTS, collidersOf } from '../../src/park/objects.js';
import { SOLIDS } from '../../src/park/solids.js';
import { groundAt } from '../../src/park/terrain.js';
import { RIDE, DEFLECT } from '../../src/config.js';
import { hyp } from '../../src/sim/hyp.js';
import { TOUCH_PARTS } from '../../src/sim/touches.js';

const WALL_FOOT = 0.6; // as park/colliders.js: a foot this close to the snow stands on it
const STEP_MAX = 38 / 120; // m: the longest ground step (the speed cap at the 120 Hz fixed step)
const groupOf = (name) => name.replace(/\s*[0-9]+[a-z]?\b/g, '').replace(/C#|#/g, '').trim();

/** Does a collider stand on the snow (its lowest point within WALL_FOOT of the ground under it)? */
function standing(c) {
  if (c.shape === 'box') { const b = c.box; return b.y0 <= groundAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) + WALL_FOOT; }
  const lo = c.a[1] < c.b[1] ? c.a : c.b;
  return lo[1] - (hyp(c.a[0] - c.b[0], c.a[2] - c.b[2]) < 1e-6 ? 0 : c.r) <= groundAt(lo[0], lo[2]) + WALL_FOOT;
}
const upright = (c) => c.shape === 'capsule' && hyp(c.a[0] - c.b[0], c.a[2] - c.b[2]) < 1e-6;

export function census() {
  const wallIds = new Set(GROUND_WALLS.map((w) => w.id));
  const wallOf = new Map(GROUND_WALLS.map((w) => [w.id, w]));
  const bumps = new Set(TOUCH_PARTS.filter((p) => p.kind === 'rock-bump').map((p) => p.id));
  const rows = new Map();
  const ghostSolid = [], thinPostSnow = [], lowSolid = [], turnWalls = [], thinWalls = [];
  const row = (key, init) => { if (!rows.has(key)) rows.set(key, { key, n: 0, ...init }); const r = rows.get(key); r.n++; return r; };
  for (const c of COLLIDERS) {
    const onSnow = standing(c), w = wallOf.get(c.group || c.id) || wallOf.get(c.id);
    let snow;
    if (c.cls === 'overhead') snow = 'ridden under';
    else if (c.cls === 'soft') snow = 'nothing (by design)';
    else if (c.cls === 'thin') snow = onSnow ? 'nothing' : 'out of reach';
    else if (!onSnow) snow = 'out of reach';
    else if (!wallIds.has(c.group || c.id) && !wallIds.has(c.id)) snow = bumps.has(c.id) ? 'bump (C5)' : 'ridden through';
    else {
      const gy = c.shape === 'box' ? groundAt((c.box.x0 + c.box.x1) / 2, (c.box.z0 + c.box.z1) / 2) : groundAt(c.a[0], c.a[2]);
      snow = w && w.y1 - gy <= RIDE.BOX_HOP_MAX ? 'auto hop' : DEFLECT.LAW ? `the law (${c.thick})` : 'look-ahead turn x0.85';
    }
    const air = { solid: 'SMACK', overhead: 'ceiling rules', thin: 'WIRE TAP', soft: 'brush' }[c.cls];
    row(`${c.cls} | ${groupOf(c.name)} | ${snow}`, { cls: c.cls, thick: c.thick, mat: c.mat, snow, air, src: c.obj ? 'object' : 'scenery' });
    if (c.cls === 'thin' && onSnow && upright(c) && !wallIds.has(c.id)) thinPostSnow.push(c.id);
    if (c.cls === 'solid' && onSnow && snow === 'ridden through') lowSolid.push(c.id);
  }
  for (const w of GROUND_WALLS) {
    const gy = w.kind === 'box' ? groundAt((w.px0 + w.px1) / 2, (w.pz0 + w.pz1) / 2) : Math.min(groundAt(...w.a), groundAt(...w.b));
    if (w.y1 - gy > RIDE.BOX_HOP_MAX && !DEFLECT.LAW) turnWalls.push(w.id);
    const thin = w.kind === 'box' ? Math.min(w.px1 - w.px0, w.pz1 - w.pz0) : 2 * w.half;
    if (thin < STEP_MAX && !DEFLECT.LAW) thinWalls.push(w.id); // stage C3: the step is swept, so none can be skipped
  }
  // world objects: each part, and whether the park's colliders carry it
  const existing = new Set([...COLLIDERS.map((c) => c.id), ...SOLIDS.map((s) => s.id)].map((id) => id.toUpperCase()));
  const objParts = new Set(COLLIDERS.filter((c) => c.obj).map((c) => `${c.obj}#${c.part}`));
  for (const o of OBJECTS) {
    collidersOf(o).forEach((p, k) => {
      const carried = objParts.has(`${o.id}#${k}`) || (o.existing && existing.has(o.existing.toUpperCase()));
      let snow;
      if (!p.solid) snow = 'sensor (by design)';
      else if (carried) snow = 'collider';
      else { snow = 'GHOST: flagged solid, passable'; ghostSolid.push(`${o.id}#${k}`); }
      row(`object | ${o.verb} ${o.kind || ''} | ${snow}`, { cls: p.solid ? 'solid' : 'soft', thick: '', mat: '', snow, air: p.solid && carried ? 'SMACK' : 'sensor', src: 'object' });
    });
  }
  return { rows: [...rows.values()].sort((a, b) => a.key.localeCompare(b.key)), ghostSolid, thinPostSnow, lowSolid, turnWalls, thinWalls };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const c = census();
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`${pad('n', 4)}${pad('group', 52)}${pad('thick', 7)}${pad('mat', 7)}${pad('on the snow', 34)}in the air`);
  for (const r of c.rows) console.log(`${pad(r.n, 4)}${pad(r.key.split(' | ').slice(0, 2).join(' | '), 52)}${pad(r.thick, 7)}${pad(r.mat, 7)}${pad(r.snow, 34)}${r.air}`);
  console.log(`\npass-through, not by design:`);
  console.log(`  world-object parts flagged solid with no collider: ${c.ghostSolid.length}  ${c.ghostSolid.join(' ')}`);
  console.log(`  thin posts on the snow, no ground response:        ${c.thinPostSnow.length}`);
  console.log(`  solids on the snow too low for a wall (ridden):     ${c.lowSolid.length}`);
  console.log(`  ground walls served by the look-ahead turn:         ${c.turnWalls.length}`);
  console.log(`  ground walls thinner than a step at the cap:        ${c.thinWalls.length}  ${c.thinWalls.join(' ')}`);
}
