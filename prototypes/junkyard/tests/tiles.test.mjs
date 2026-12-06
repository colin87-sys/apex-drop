// Park v2, step 3 (docs-plan/PLAN-v2.md section 7, "Snow: a three-level tile tree"): the tile builders are
// cheap enough to stream, every piece has its skirt, and the levels stay on the snow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTile, buildCoarse, runToEnd, LEVELS, FAR_BLOCK, YIELD_SAMPLES } from '../src/render/tilebuild.js';
import { snowAt } from '../src/park/terrain.js';
import { KICKERS } from '../src/park/layout.js';

// level-0 tiles on open mountain: the Big Face, beside the Kings, Blocktown's level, the out-run
// (step 4 put King One and the Last Send's ramp on two of step 3's tiles, so those moved to FEATURE)
// (step 6 put The Trough's exit rollers and rail field on [-128, 1152] and Blocktown's left kicker BTK3 on [-64, 640]:
// both moved to FEATURE, and [64, 832] and [128, 448] are open)
// (the dense park put fields on [0, 192], [64, 832], [128, 448] and [0, 2176]: all four moved to FEATURE, which
// checks the same 9,000 triangles and 5 cm on the 1 m grid; [64, 704], on the right spur, is the open tile left)
const OPEN = [[64, 704]];
// tiles among dense features: the Scrap Garden, the Luge and Flume gullies
const DENSE = [[-64, 1664], [0, 1664], [-128, 1344], [-128, 320]];
// the biggest shapes (corrections, step 3 check): King One and its landing, the Last Send's 20 m ramp and deck,
// its 33 degree landing
const FEATURE = [[0, 192], [64, 832], [128, 448], [0, 2176], [-128, 1152], [-64, 640], [-64, 1152], [0, 1152], [-64, 2048], [0, 2048], [0, 2112]];

function run(gen) {
  let r = gen.next(), yields = 0;
  while (!r.done) { yields++; r = gen.next(); }
  return { a: r.value, yields };
}

test('a level-0 tile: at most 12,000 height samples, a yield every 400 samples or sooner; at most 9,000 triangles on open mountain', () => {
  for (const [x, z] of OPEN) {
    const { a, yields } = run(buildTile(x, z));
    assert.ok(a.samples <= 12000, `tile ${x},${z}: ${a.samples} samples`);
    assert.ok(a.triangles <= 9000, `tile ${x},${z}: ${a.triangles} triangles`);
    assert.ok(yields >= Math.floor(a.samples / YIELD_SAMPLES), `tile ${x},${z}: ${yields} yields for ${a.samples} samples`);
  }
  for (const [x, z] of DENSE) {
    const { a, yields } = run(buildTile(x, z));
    assert.ok(a.samples <= 12000, `tile ${x},${z}: ${a.samples} samples`);
    assert.ok(yields >= Math.floor(a.samples / YIELD_SAMPLES), `tile ${x},${z}: ${yields} yields for ${a.samples} samples`);
    console.log(`# dense tile ${x},${z}: ${a.samples} samples, ${a.triangles} triangles`);
  }
  for (const [x, z] of FEATURE) {
    const { a, yields } = run(buildTile(x, z));
    assert.ok(a.samples <= 12000, `tile ${x},${z}: ${a.samples} samples`);
    assert.ok(a.triangles <= 9000, `tile ${x},${z}: ${a.triangles} triangles`);
    assert.ok(yields >= Math.floor(a.samples / YIELD_SAMPLES), `tile ${x},${z}: ${yields} yields for ${a.samples} samples`);
  }
});

// Level 1's 4 m grid points are on the snow, or within 12 cm where a merged 8 m cell moved them onto its edge.
// (Its 2 m split points follow today's crack-free rule and lie on a 4 m edge where the cell across is not split.)
test('every piece sits on the snow: open level-0 tiles within 5 cm, level-1 grid points within 12 cm, level 2 exactly', () => {
  const worst = (a, grid = 0, skip = null) => {
    let w = 0;
    for (let v = 0; v < a.vertices; v++) {
      const x = a.position[v * 3], y = a.position[v * 3 + 1], pz = -a.position[v * 3 + 2];
      if (grid && (x % grid !== 0 || pz % grid !== 0)) continue;
      if (skip && skip(x, pz)) continue;
      const d = snowAt(x, pz) - y;
      if (d > 1) continue; // a skirt vertex (1.5 m and more below)
      w = Math.max(w, Math.abs(d));
    }
    return w;
  };
  for (const [x, z] of OPEN) { const w = worst(runToEnd(buildTile(x, z))); assert.ok(w <= 0.05, `tile ${x},${z}: ${w.toFixed(3)} m`); }
  // on the big shapes, the 1 m grid points too (the 0.5 m split points there follow the same crack-free rule as
  // level 1's), except in the metre after a table's lip, where the deck starts a knuckle lower (PLAN-v2 section
  // 2, `deck`): a step no grid can follow
  const knuckle = (x, pz) => KICKERS.some((k) => k.deck && Math.abs(x - k.c[0]) <= k.W / 2 + 1.5 && pz > k.c[1] && pz < k.c[1] + 1);
  for (const [x, z] of FEATURE) { const w = worst(runToEnd(buildTile(x, z)), 1, knuckle); assert.ok(w <= 0.05, `tile ${x},${z}: ${w.toFixed(3)} m`); }
  for (const [x, z] of [[0, 1152], [-128, 0], [0, 1664]]) { const w = worst(runToEnd(buildCoarse(1, x, z)), LEVELS[1].step); assert.ok(w <= 0.12, `level 1 at ${x},${z}: ${w.toFixed(3)} m`); }
  // (positions are 32-bit floats: at 400 m down that is a few hundredths of a millimetre)
  for (const [a, label] of [[runToEnd(buildCoarse(2, 0, 1024)), 'level 2'], [runToEnd(buildCoarse(2, -512, 1024, FAR_BLOCK)), 'far block']]) {
    const w = worst(a);
    assert.ok(w < 1e-3, `${label}: ${w} m`);
  }
});

test('every piece has a skirt along its whole border, below the snow', () => {
  for (const [lvl, x, z] of [[0, 0, 192], [1, 0, 1152], [2, 0, 1024]]) {
    const a = lvl === 0 ? runToEnd(buildTile(x, z)) : runToEnd(buildCoarse(lvl, x, z));
    const size = LEVELS[lvl].size, step = lvl === 0 ? 1 : LEVELS[lvl].step;
    const drop = lvl === 0 ? 1.5 : LEVELS[lvl].skirt;
    let found = 0, want = 0;
    for (let s = 0; s < size; s += step) {
      for (const [px, pz] of [[x + s, z], [x + size, z + s], [x + size - s, z + size], [x, z + size - s]]) {
        want++;
        for (let v = 0; v < a.vertices; v++) {
          if (Math.abs(a.position[v * 3] - px) < 1e-6 && Math.abs(-a.position[v * 3 + 2] - pz) < 1e-6 && snowAt(px, pz) - a.position[v * 3 + 1] > drop - 0.2) { found++; break; }
        }
      }
    }
    assert.equal(found, want, `level ${lvl}: ${found} of ${want} border points have a skirt`);
  }
});
