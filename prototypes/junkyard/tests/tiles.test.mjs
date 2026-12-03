// Park v2, step 3 (docs-plan/PLAN-v2.md section 7, "Snow: a three-level tile tree"): the tile builders are
// cheap enough to stream, every piece has its skirt, and the levels stay on the snow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTile, buildCoarse, runToEnd, LEVELS, FAR_BLOCK, YIELD_SAMPLES } from '../src/render/tilebuild.js';
import { snowAt } from '../src/park/terrain.js';

// level-0 tiles on open mountain: the Big Face, the Kings, Blocktown, below the Plunge
const OPEN = [[0, 192], [-64, 1152], [0, 640], [0, 2048]];
// tiles among dense features: the Scrap Garden, the Luge and Flume gullies
const DENSE = [[-64, 1664], [0, 1664], [-128, 1344], [-128, 320]];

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
});

// Level 1's 4 m grid points are on the snow, or within 12 cm where a merged 8 m cell moved them onto its edge.
// (Its 2 m split points follow today's crack-free rule and lie on a 4 m edge where the cell across is not split.)
test('every piece sits on the snow: open level-0 tiles within 5 cm, level-1 grid points within 12 cm, level 2 exactly', () => {
  const worst = (a, grid = 0) => {
    let w = 0;
    for (let v = 0; v < a.vertices; v++) {
      const x = a.position[v * 3], y = a.position[v * 3 + 1], pz = -a.position[v * 3 + 2];
      if (grid && (x % grid !== 0 || pz % grid !== 0)) continue;
      const d = snowAt(x, pz) - y;
      if (d > 1) continue; // a skirt vertex (1.5 m and more below)
      w = Math.max(w, Math.abs(d));
    }
    return w;
  };
  for (const [x, z] of OPEN) { const w = worst(runToEnd(buildTile(x, z))); assert.ok(w <= 0.05, `tile ${x},${z}: ${w.toFixed(3)} m`); }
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
